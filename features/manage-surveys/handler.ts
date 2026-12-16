import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { SurveysData } from "../../contracts/types";
import { requireAccess } from "../../shared/access";
import { isId } from "../../shared/codes";
import { ENTREGAS_PERMISSIONS, PANEL_PERMISSIONS } from "../../shared/permissions";
import { failure } from "../../shared/results";
import { createSurvey, listSurveysData, removeSurvey, setSurveyOpen, setSurveyPublished } from "./service";

const INVALID = failure("VALIDATION", "Pesquisa inválida.");

export async function listSurveysHandler(): Promise<OperationResult<SurveysData>> {
  const access = await requireAccess(PANEL_PERMISSIONS);
  if (!access.success) return access;
  return listSurveysData();
}

export async function createSurveyHandler(input: { title?: unknown; deliveryIds?: unknown }): Promise<OperationResult<{ token: string }>> {
  const access = await requireAccess(ENTREGAS_PERMISSIONS.manage);
  if (!access.success) return access;
  if (!Array.isArray(input.deliveryIds) || !input.deliveryIds.every(isId)) return failure("VALIDATION", "Escolha as entregas da pesquisa.");
  return createSurvey(access.data.viewer, { title: input.title, deliveryIds: input.deliveryIds });
}

export async function setSurveyOpenHandler(input: { id?: unknown; open?: unknown }): Promise<OperationResult<{ open: boolean }>> {
  const access = await requireAccess(ENTREGAS_PERMISSIONS.manage);
  if (!access.success) return access;
  if (!isId(input.id) || typeof input.open !== "boolean") return INVALID;
  return setSurveyOpen(input.id, input.open);
}

export async function setSurveyPublishedHandler(input: { id?: unknown; published?: unknown }): Promise<OperationResult<{ published: boolean }>> {
  const access = await requireAccess(ENTREGAS_PERMISSIONS.manage);
  if (!access.success) return access;
  if (!isId(input.id) || typeof input.published !== "boolean") return INVALID;
  return setSurveyPublished(input.id, input.published);
}

export async function removeSurveyHandler(input: { id?: unknown }): Promise<OperationResult<{ id: string }>> {
  const access = await requireAccess(ENTREGAS_PERMISSIONS.manage);
  if (!access.success) return access;
  if (!isId(input.id)) return INVALID;
  return removeSurvey(input.id);
}
