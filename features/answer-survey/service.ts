import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { AlternativeCode, ReasonCode, ResourceAnswer, SurveyForm, Viewer } from "../../contracts/types";
import { formatDay, todayIso } from "../../shared/dates";
import { failure, ok } from "../../shared/results";
import { AVAILABILITY, FITS, TICKET_ANSWERS, USAGES, cleanAnswers, withinDeadline } from "../../shared/rules/survey";
import { readSettings } from "../../shared/settings";
import { findSurveyByToken, listAnswersBy, listSurveyDeliveries, saveAnswers, type AnswerRow, type SurveyRow } from "../../shared/store";

const NOT_FOUND = failure("NOT_FOUND", "Pesquisa não encontrada. Confira o link.");

function oneOf<T extends string>(value: string | null, options: readonly T[]): T | null {
  return value !== null && (options as readonly string[]).includes(value) ? (value as T) : null;
}

/** A resposta gravada no formato do formulário. Resposta antiga (só nota e texto) volta com a pergunta 1 vazia. */
function toAnswer(row: AnswerRow): ResourceAnswer {
  return {
    skipped: row.skipped,
    available: oneOf(row.available, AVAILABILITY),
    fits: oneOf(row.fits, FITS),
    usage: oneOf(row.usage, USAGES),
    reasons: row.reasons as ReasonCode[],
    reasonOther: row.reasonOther ?? "",
    alternatives: row.alternatives as AlternativeCode[],
    alternativeOther: row.alternativeOther ?? "",
    ticketOpened: oneOf(row.ticketOpened, TICKET_ANSWERS),
    ticketNumbers: row.ticketNumbers,
    score: row.score,
    comment: row.comment ?? "",
  };
}

/** Por que a pesquisa não aceita respostas; null = aceita. */
function closedReason(survey: SurveyRow): string | null {
  if (!survey.open) return "Esta pesquisa foi encerrada e não aceita mais respostas.";
  if (!withinDeadline(survey.dueDate, todayIso())) return `O prazo desta pesquisa terminou em ${formatDay(survey.dueDate)}. Ela não aceita mais respostas.`;
  return null;
}

/** O formulário de quem abriu o link, já com o que a pessoa respondeu antes. */
export async function getSurveyForm(viewer: Viewer, token: string): Promise<OperationResult<SurveyForm>> {
  const survey = await findSurveyByToken(token);
  if (!survey) return NOT_FOUND;
  const [deliveries, mine, settings] = await Promise.all([listSurveyDeliveries(survey.id), listAnswersBy(survey.id, viewer.email), readSettings()]);
  const byDelivery = new Map(mine.map((answer) => [answer.deliveryId, answer]));
  const reason = closedReason(survey);
  return ok({
    token: survey.token,
    title: survey.title,
    audience: survey.audience,
    message: survey.message,
    dueDate: survey.dueDate,
    open: reason === null,
    closedReason: reason,
    published: survey.publishedAt !== null,
    labels: { vendor: settings.vendor, client: settings.client, ticket: settings.ticket },
    answered: mine.length > 0,
    items: deliveries.map((delivery) => {
      const row = byDelivery.get(delivery.id);
      return { deliveryId: delivery.id, title: delivery.title, groupName: delivery.groupName, description: delivery.description, answer: row ? toAnswer(row) : null };
    }),
  });
}

/**
 * Grava as respostas da pessoa (o formulário manda um recurso por vez, ao avançar). Uma resposta por pessoa e
 * recurso: responder de novo substitui. Números de protocolo citados entram nos protocolos do recurso.
 */
export async function answerSurvey(viewer: Viewer, token: string, input: unknown): Promise<OperationResult<{ saved: number }>> {
  const survey = await findSurveyByToken(token);
  if (!survey) return NOT_FOUND;
  const reason = closedReason(survey);
  if (reason) return failure("CLOSED", reason);
  const deliveries = await listSurveyDeliveries(survey.id);
  const cleaned = cleanAnswers(
    input,
    deliveries.map((delivery) => delivery.id),
  );
  if (!cleaned.success) return cleaned;
  await saveAnswers({ surveyId: survey.id, respondent: viewer, saved: cleaned.data.saved, cleared: cleaned.data.cleared });
  return ok({ saved: cleaned.data.saved.length });
}
