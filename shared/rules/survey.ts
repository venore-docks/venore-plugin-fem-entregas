import type { OperationResult } from "@venore/plugin-sdk";
import type { AnswerInput } from "../../contracts/types";
import { failure, ok } from "../results";
import { cleanLongText } from "./text";

// Regras da pesquisa de qualidade. Puro.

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

export type CleanAnswers = {
  /** Itens com nota, com texto ou com os dois: gravados (ou regravados). */
  saved: { deliveryId: string; score: number | null; comment: string | null }[];
  /** Itens sem nota e sem texto ("não uso"): a resposta anterior, se houver, sai. */
  cleared: string[];
};

/**
 * Confere as respostas contra as entregas da pesquisa. O texto livre não tem limite de tamanho e vale sozinho, sem
 * nota. Item fora da pesquisa ou repetido derruba o envio inteiro.
 */
export function cleanAnswers(input: unknown, allowedIds: readonly string[]): OperationResult<CleanAnswers> {
  if (!Array.isArray(input)) return failure("VALIDATION", "Respostas inválidas.");
  const allowed = new Set(allowedIds);
  const seen = new Set<string>();
  const result: CleanAnswers = { saved: [], cleared: [] };
  for (const entry of input as AnswerInput[]) {
    const deliveryId = typeof entry?.deliveryId === "string" ? entry.deliveryId : "";
    if (!allowed.has(deliveryId) || seen.has(deliveryId)) return failure("VALIDATION", "Uma das respostas não pertence a esta pesquisa.");
    seen.add(deliveryId);
    const score = entry.score ?? null;
    if (score !== null && !isScore(score)) return failure("VALIDATION", `A nota vai de 1 a ${SCORE_MAX}.`);
    const comment = cleanLongText(entry.comment) || null;
    if (score === null && comment === null) result.cleared.push(deliveryId);
    else result.saved.push({ deliveryId, score, comment });
  }
  if (result.saved.length === 0) return failure("VALIDATION", "Dê uma nota ou escreva sobre pelo menos uma entrega.");
  return ok(result);
}
