"use server";

import { isPluginActive, type OperationResult } from "@venore/plugin-sdk";
import type { AnswerInput, MemberRole, NewSurveyInput, PanelSettings, SaveDeliveryInput } from "../contracts/types";
import { answerSurveyHandler } from "../features/answer-survey/handler";
import { importDeliveriesHandler } from "../features/import-deliveries/handler";
import { importDescriptionsHandler } from "../features/import-descriptions/handler";
import { removeMemberHandler, saveMemberHandler } from "../features/manage-members/handler";
import { saveSettingsHandler } from "../features/manage-settings/handler";
import { createSurveyHandler, removeSurveyHandler, setSurveyOpenHandler, setSurveyPublishedHandler } from "../features/manage-surveys/handler";
import { removeDeliveryHandler, saveDeliveryHandler } from "../features/save-delivery/handler";
import { searchPeopleHandler } from "../features/search-people/handler";
import { setEditModeHandler } from "../features/set-edit-mode/handler";

// Ações do servidor. Cada uma só confere se o plugin está ativo e chama um handler: quem valida e autoriza é ele.

export type EntregasActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(work: () => Promise<OperationResult<T>>): Promise<EntregasActionResult<T>> {
  if (!(await isPluginActive("entregas"))) return { ok: false, error: "O painel de entregas está desativado." };
  const result = await work();
  return result.success ? { ok: true, data: result.data } : { ok: false, error: result.error.message };
}

export async function saveDeliveryAction(input: SaveDeliveryInput) {
  return run(() => saveDeliveryHandler(input));
}

export async function removeDeliveryAction(input: { id: string }) {
  return run(() => removeDeliveryHandler(input));
}

export async function importDeliveriesAction(input: { json: string }) {
  return run(() => importDeliveriesHandler(input));
}

export async function importDescriptionsAction(input: { json: string }) {
  return run(() => importDescriptionsHandler(input));
}

export async function createSurveyAction(input: NewSurveyInput) {
  return run(() => createSurveyHandler(input));
}

export async function setSurveyOpenAction(input: { id: string; open: boolean }) {
  return run(() => setSurveyOpenHandler(input));
}

export async function setSurveyPublishedAction(input: { id: string; published: boolean }) {
  return run(() => setSurveyPublishedHandler(input));
}

export async function removeSurveyAction(input: { id: string }) {
  return run(() => removeSurveyHandler(input));
}

export async function answerSurveyAction(input: { token: string; answers: AnswerInput[] }) {
  return run(() => answerSurveyHandler(input));
}

export async function searchPeopleAction(input: { query: string }) {
  return run(() => searchPeopleHandler(input));
}

export async function saveMemberAction(input: { email: string; role: MemberRole }) {
  return run(() => saveMemberHandler(input));
}

export async function removeMemberAction(input: { email: string }) {
  return run(() => removeMemberHandler(input));
}

export async function saveSettingsAction(input: PanelSettings) {
  return run(() => saveSettingsHandler(input));
}

export async function setEditModeAction(input: { on: boolean }) {
  return run(() => setEditModeHandler(input));
}
