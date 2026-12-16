import type { OperationResult } from "@venore/plugin-sdk";
import type { AlternativeCode, Availability, DeliveryStatus, Fit, ReasonCode, ResourceAnswer, TicketAnswer, Usage } from "../../contracts/types";
import { failure, ok } from "../results";
import { cleanLongText, cleanText } from "./text";

// Regras da pesquisa de recursos. Puro: servidor e navegador (o formulário usa o mesmo fluxo para mostrar as perguntas).

/**
 * Entra numa pesquisa por área qualquer recurso que esteja no escopo, confirmado ou não: a área também avalia o que
 * ainda não chegou ou chegou com problema. Só "Não se aplica" fica de fora.
 */
export function canJoinSurvey(status: DeliveryStatus | string): boolean {
  return status !== "not_applicable";
}

export const SCORE_MAX = 10;
export const SCORES: readonly number[] = Array.from({ length: SCORE_MAX }, (_, index) => index + 1);

/** A palavra de cada nota, de 1 a 10. */
export function scoreLabel(score: number): string {
  if (score <= 2) return "Péssima";
  if (score <= 4) return "Ruim";
  if (score <= 6) return "Regular";
  return score <= 8 ? "Boa" : "Ótima";
}

export function isScore(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= SCORE_MAX;
}

// ---- opções das perguntas (códigos gravados no banco; o texto fica aqui)

export const AVAILABILITY: readonly Availability[] = ["yes", "no", "unsure"];
export const AVAILABILITY_LABEL: Record<Availability, string> = { yes: "Sim", no: "Não", unsure: "Não sei" };
export const FITS: readonly Fit[] = ["yes", "partial", "no"];
export const FIT_LABEL: Record<Fit, string> = { yes: "Sim", partial: "Em parte", no: "Não" };
export const USAGES: readonly Usage[] = ["yes", "planned", "no"];
export const USAGE_LABEL: Record<Usage, string> = { yes: "Sim, uso", planned: "Ainda não, mas pretendo", no: "Não uso e não pretendo" };
/** O mesmo, em frase curta para o resultado. */
export const USAGE_SHORT: Record<Usage, string> = { yes: "Usa", planned: "Pretende usar", no: "Não pretende" };
export const TICKET_ANSWERS: readonly TicketAnswer[] = ["yes", "no", "unsure"];
export const TICKET_ANSWER_LABEL: Record<TicketAnswer, string> = { yes: "Sim", no: "Não", unsure: "Não sei" };

/** Motivos do recurso: o problema é do que foi entregue (cabe cobrança do fornecedor). */
export const RESOURCE_REASONS: readonly ReasonCode[] = ["broken", "incomplete", "slow", "unfit"];
/** Motivos da implantação: o problema é de divulgação, treinamento ou rotina da instituição. */
export const ROLLOUT_REASONS: readonly ReasonCode[] = ["unaware", "no_training", "not_my_job", "prefer_other"];
export const REASON_LABEL: Record<ReasonCode, string> = {
  broken: "Não funciona ou dá erro",
  incomplete: "Está incompleto",
  slow: "É lento",
  unfit: "Não atende ao que preciso",
  unaware: "Não sabia que existia",
  no_training: "Falta treinamento",
  not_my_job: "Não faz parte do meu trabalho",
  prefer_other: "Prefiro outro jeito",
};
export const ALTERNATIVES: readonly AlternativeCode[] = ["sheet", "other_system", "ask_someone", "dont_do"];
export const ALTERNATIVE_LABEL: Record<AlternativeCode, string> = { sheet: "Planilha ou papel", other_system: "Outro sistema", ask_someone: "Peço a outra pessoa", dont_do: "Não faço" };

export function isResourceReason(code: ReasonCode): boolean {
  return RESOURCE_REASONS.includes(code);
}

// ---- o fluxo

export function emptyAnswer(): ResourceAnswer {
  return { skipped: false, available: null, fits: null, usage: null, reasons: [], reasonOther: "", alternatives: [], alternativeOther: "", ticketOpened: null, ticketNumbers: [], score: null, comment: "" };
}

type FlowAnswer = Pick<ResourceAnswer, "skipped" | "available" | "fits" | "usage" | "reasons" | "ticketOpened">;

/**
 * A pessoa apontou problema no próprio recurso (não na implantação): não está disponível, atende só em parte ou não
 * atende, ou ela não usa por um motivo do recurso. É quando faz sentido perguntar pelo protocolo no sistema do fornecedor.
 */
export function hasResourceProblem(answer: FlowAnswer): boolean {
  if (answer.skipped) return false;
  if (answer.available === "no") return true;
  if (answer.available !== "yes") return false;
  if (answer.fits === "partial" || answer.fits === "no") return true;
  return answer.usage !== null && answer.usage !== "yes" && answer.reasons.some(isResourceReason);
}

export type VisibleQuestions = { fits: boolean; usage: boolean; reasons: boolean; score: boolean; alternatives: boolean; ticket: boolean; ticketNumbers: boolean; comment: boolean };

/**
 * Quais perguntas aparecem, a partir das respostas anteriores:
 * 1 disponível (sempre) → se sim: 2 atende e 3 usa → se usa: 4 nota; se não usa: 3.1 por quê e 5 como faz sem.
 * Não disponível vai direto ao 5. 6 (protocolo) só com problema no recurso. 7 (comentário) depois de responder a 1.
 */
export function visibleQuestions(answer: FlowAnswer): VisibleQuestions {
  if (answer.skipped) return { fits: false, usage: false, reasons: false, score: false, alternatives: false, ticket: false, ticketNumbers: false, comment: false };
  const available = answer.available === "yes";
  const notUsing = available && answer.usage !== null && answer.usage !== "yes";
  const ticket = hasResourceProblem(answer);
  return {
    fits: available,
    usage: available,
    reasons: notUsing,
    score: available && answer.usage === "yes",
    alternatives: answer.available === "no" || notUsing,
    ticket,
    ticketNumbers: ticket && answer.ticketOpened === "yes",
    comment: answer.available !== null,
  };
}

/** Respondeu o mínimo: a pergunta 1, ou marcou que não conhece. */
export function isAnswered(answer: Pick<ResourceAnswer, "skipped" | "available">): boolean {
  return answer.skipped || answer.available !== null;
}

// ---- limpeza do que chega do navegador

const TICKET_NUMBERS_MAX = 10;

/** Números de protocolo: só os dígitos, sem repetir, até 10 (o "#" e os espaços somem). */
export function cleanTicketNumbers(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const numbers: string[] = [];
  for (const raw of value) {
    const digits = (typeof raw === "string" || typeof raw === "number" ? String(raw) : "").replace(/\D/g, "").slice(0, 20);
    if (digits && !numbers.includes(digits)) numbers.push(digits);
    if (numbers.length === TICKET_NUMBERS_MAX) break;
  }
  return numbers;
}

function pick<T extends string>(value: unknown, options: readonly T[]): T | null {
  return typeof value === "string" && (options as readonly string[]).includes(value) ? (value as T) : null;
}

function pickMany<T extends string>(value: unknown, options: readonly T[]): T[] {
  if (!Array.isArray(value)) return [];
  return options.filter((option) => value.includes(option));
}

/**
 * Uma resposta limpa: só fica o que o fluxo mostra para as respostas dadas (quem trocou "não uso" por "uso" não leva
 * os motivos de antes). null = nada respondido (nem a pergunta 1, nem "não conheço"): a resposta anterior sai.
 */
export function cleanAnswer(input: Partial<Record<keyof ResourceAnswer, unknown>>): OperationResult<ResourceAnswer | null> {
  const answer = emptyAnswer();
  if (input.skipped === true) return ok({ ...answer, skipped: true });
  answer.available = pick(input.available, AVAILABILITY);
  if (answer.available === null) return ok(null);
  answer.fits = pick(input.fits, FITS);
  answer.usage = pick(input.usage, USAGES);
  answer.reasons = pickMany(input.reasons, [...RESOURCE_REASONS, ...ROLLOUT_REASONS]);
  answer.ticketOpened = pick(input.ticketOpened, TICKET_ANSWERS);
  const score = input.score ?? null;
  if (score !== null && !isScore(score)) return failure("VALIDATION", `A nota vai de 1 a ${SCORE_MAX}.`);

  const visible = visibleQuestions(answer);
  if (!visible.fits) answer.fits = null;
  if (!visible.usage) answer.usage = null;
  if (!visible.reasons) answer.reasons = [];
  // A pergunta 6 depende dos motivos; recalcula depois de limpar.
  const after = visibleQuestions(answer);
  return ok({
    ...answer,
    reasonOther: after.reasons ? cleanText(input.reasonOther, 200) : "",
    alternatives: after.alternatives ? pickMany(input.alternatives, ALTERNATIVES) : [],
    alternativeOther: after.alternatives ? cleanText(input.alternativeOther, 200) : "",
    ticketOpened: after.ticket ? answer.ticketOpened : null,
    ticketNumbers: after.ticketNumbers ? cleanTicketNumbers(input.ticketNumbers) : [],
    score: after.score ? score : null,
    comment: cleanLongText(input.comment),
  });
}

export type CleanAnswers = {
  /** Recursos respondidos: gravados (ou regravados). */
  saved: { deliveryId: string; answer: ResourceAnswer }[];
  /** Recursos sem resposta: a anterior, se houver, sai. */
  cleared: string[];
};

/** Confere as respostas contra os recursos da pesquisa. Recurso fora da pesquisa ou repetido derruba o envio inteiro. */
export function cleanAnswers(input: unknown, allowedIds: readonly string[]): OperationResult<CleanAnswers> {
  if (!Array.isArray(input) || input.length === 0) return failure("VALIDATION", "Respostas inválidas.");
  const allowed = new Set(allowedIds);
  const seen = new Set<string>();
  const result: CleanAnswers = { saved: [], cleared: [] };
  for (const entry of input as Record<string, unknown>[]) {
    const deliveryId = typeof entry?.deliveryId === "string" ? entry.deliveryId : "";
    if (!allowed.has(deliveryId) || seen.has(deliveryId)) return failure("VALIDATION", "Uma das respostas não pertence a esta pesquisa.");
    seen.add(deliveryId);
    const cleaned = cleanAnswer(entry);
    if (!cleaned.success) return cleaned;
    if (cleaned.data) result.saved.push({ deliveryId, answer: cleaned.data });
    else result.cleared.push(deliveryId);
  }
  return ok(result);
}

/** Dentro do prazo? Sem prazo, sempre. O prazo vale até o fim do dia. */
export function withinDeadline(dueDate: string | null, today: string): boolean {
  return dueDate === null || today <= dueDate;
}

/** O que fazer com a pesquisa própria de uma entrega depois que ela é gravada. */
export type OwnSurveyPlan = { kind: "create" } | { kind: "update"; open?: boolean; title?: string } | { kind: "none" };

/**
 * A pesquisa própria acompanha a situação da instituição: nasce (aberta) quando a entrega está confirmada, com ou sem
 * ressalvas, e ainda não tem pesquisa; fecha se a confirmação for desfeita e reabre se ela voltar. Só a MUDANÇA da
 * confirmação mexe na abertura: quem encerrou a pesquisa à mão não a vê reaberta só porque a entrega foi gravada de
 * novo. O nome segue o nome da entrega. Nada é apagado por aqui: as respostas ficam.
 */
export function planOwnSurvey(existing: { open: boolean; title: string } | null, change: { was: boolean; now: boolean }, title: string): OwnSurveyPlan {
  if (!existing) return change.now ? { kind: "create" } : { kind: "none" };
  const patch: { open?: boolean; title?: string } = {};
  if (change.was !== change.now && existing.open !== change.now) patch.open = change.now;
  if (existing.title !== title) patch.title = title;
  return Object.keys(patch).length > 0 ? { kind: "update", ...patch } : { kind: "none" };
}
