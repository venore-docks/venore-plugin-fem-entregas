import "server-only";
import { randomBytes } from "node:crypto";

/** Código do link de uma pesquisa: aleatório, impossível de adivinhar (quem tem o link responde). */
export function newSurveyToken(): string {
  return randomBytes(16).toString("base64url");
}

/** Formato de um código de pesquisa (para recusar lixo antes de ir ao banco). */
export function isSurveyToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{16,40}$/.test(value);
}

export function isId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value);
}
