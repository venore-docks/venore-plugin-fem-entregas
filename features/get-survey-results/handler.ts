import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { SurveyResults } from "../../contracts/types";
import { getAccess } from "../../shared/access";
import { isSurveyToken } from "../../shared/codes";
import { failure } from "../../shared/results";
import { getSurveyResults } from "./service";

/** Quem tem permissão vê sempre; quem só tem o link vê depois de publicado (o service decide). */
export async function getSurveyResultsHandler(token: unknown): Promise<OperationResult<SurveyResults>> {
  const access = await getAccess();
  if (!access.success) return access;
  if (!isSurveyToken(token)) return failure("NOT_FOUND", "Pesquisa não encontrada. Confira o link.");
  return getSurveyResults(token, access.data.capabilities.view);
}
