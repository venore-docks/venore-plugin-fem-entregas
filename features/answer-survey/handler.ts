import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { SurveyForm } from "../../contracts/types";
import { getAccess } from "../../shared/access";
import { isSurveyToken } from "../../shared/codes";
import { failure } from "../../shared/results";
import { answerSurvey, getSurveyForm } from "./service";

// Responder não pede permissão: basta estar logado e ter o link.
const NOT_FOUND = failure("NOT_FOUND", "Pesquisa não encontrada. Confira o link.");

export async function getSurveyFormHandler(token: unknown): Promise<OperationResult<SurveyForm>> {
  const access = await getAccess();
  if (!access.success) return access;
  if (!isSurveyToken(token)) return NOT_FOUND;
  return getSurveyForm(access.data.viewer, token);
}

export async function answerSurveyHandler(input: { token?: unknown; answers?: unknown }): Promise<OperationResult<{ saved: number }>> {
  const access = await getAccess();
  if (!access.success) return access;
  if (!isSurveyToken(input.token)) return NOT_FOUND;
  return answerSurvey(access.data.viewer, input.token, input.answers);
}
