import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { SurveyForm, Viewer } from "../../contracts/types";
import { failure, ok } from "../../shared/results";
import { cleanAnswers } from "../../shared/rules/survey";
import { findSurveyByToken, listAnswersBy, listSurveyDeliveries, saveAnswers } from "../../shared/store";

const NOT_FOUND = failure("NOT_FOUND", "Pesquisa não encontrada. Confira o link.");

/** O formulário de quem abriu o link, já com o que a pessoa respondeu antes. */
export async function getSurveyForm(viewer: Viewer, token: string): Promise<OperationResult<SurveyForm>> {
  const survey = await findSurveyByToken(token);
  if (!survey) return NOT_FOUND;
  const [deliveries, mine] = await Promise.all([listSurveyDeliveries(survey.id), listAnswersBy(survey.id, viewer.email)]);
  const byDelivery = new Map(mine.map((answer) => [answer.deliveryId, answer]));
  return ok({
    token: survey.token,
    title: survey.title,
    open: survey.open,
    published: survey.publishedAt !== null,
    answered: mine.length > 0,
    items: deliveries.map((delivery) => ({
      deliveryId: delivery.id,
      title: delivery.title,
      groupName: delivery.groupName,
      score: byDelivery.get(delivery.id)?.score ?? null,
      comment: byDelivery.get(delivery.id)?.comment ?? "",
    })),
  });
}

/** Grava as respostas da pessoa. Uma resposta por pessoa e entrega: responder de novo substitui. */
export async function answerSurvey(viewer: Viewer, token: string, input: unknown): Promise<OperationResult<{ saved: number }>> {
  const survey = await findSurveyByToken(token);
  if (!survey) return NOT_FOUND;
  if (!survey.open) return failure("CLOSED", "Esta pesquisa foi encerrada e não aceita mais respostas.");
  const deliveries = await listSurveyDeliveries(survey.id);
  const cleaned = cleanAnswers(
    input,
    deliveries.map((delivery) => delivery.id),
  );
  if (!cleaned.success) return cleaned;
  await saveAnswers({ surveyId: survey.id, respondent: viewer, rated: cleaned.data.rated, cleared: cleaned.data.cleared });
  return ok({ saved: cleaned.data.rated.length });
}
