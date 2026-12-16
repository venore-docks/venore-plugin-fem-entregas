import type { OperationResult } from "@venore/plugin-sdk";
import type { AnswerInput } from "../../contracts/types";
import { failure, ok } from "../results";
import { cleanLongText } from "./text";

// Regras da pesquisa de qualidade. Puro.

export const SCORE_LABEL: Record<number, string> = { 1: "Péssima", 2: "Ruim", 3: "Regular", 4: "Boa", 5: "Ótima" };
export const SCORES: readonly number[] = [1, 2, 3, 4, 5];

export function isScore(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
}

export type CleanAnswers = {
  /** Itens com nota: gravados (ou regravados). */
  rated: { deliveryId: string; score: number; comment: string | null }[];
  /** Itens sem nota ("não uso / não sei avaliar"): a resposta anterior, se houver, sai. */
  cleared: string[];
};

/** Confere as respostas contra as entregas da pesquisa. Item fora da pesquisa ou repetido derruba o envio inteiro. */
export function cleanAnswers(input: unknown, allowedIds: readonly string[]): OperationResult<CleanAnswers> {
  if (!Array.isArray(input)) return failure("VALIDATION", "Respostas inválidas.");
  const allowed = new Set(allowedIds);
  const seen = new Set<string>();
  const result: CleanAnswers = { rated: [], cleared: [] };
  for (const entry of input as AnswerInput[]) {
    const deliveryId = typeof entry?.deliveryId === "string" ? entry.deliveryId : "";
    if (!allowed.has(deliveryId) || seen.has(deliveryId)) return failure("VALIDATION", "Uma das respostas não pertence a esta pesquisa.");
    seen.add(deliveryId);
    if (entry.score === null || entry.score === undefined) {
      result.cleared.push(deliveryId);
      continue;
    }
    if (!isScore(entry.score)) return failure("VALIDATION", "A nota vai de 1 a 5.");
    result.rated.push({ deliveryId, score: entry.score, comment: cleanLongText(entry.comment, 1000) || null });
  }
  if (result.rated.length === 0) return failure("VALIDATION", "Dê nota a pelo menos uma entrega.");
  return ok(result);
}
