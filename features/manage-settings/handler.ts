import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { PanelSettings } from "../../contracts/types";
import { requireConfigure } from "../../shared/access";
import { failure, ok } from "../../shared/results";
import { readSettings } from "../../shared/settings";
import { saveSettingsData } from "./service";

// Ajustes de /admin/entregas: exige a permissão entregas.configurar (ou superadmin).

export async function getSettingsHandler(): Promise<OperationResult<PanelSettings>> {
  const access = await requireConfigure();
  if (!access.success) return access;
  return ok(await readSettings());
}

export async function saveSettingsHandler(input: unknown): Promise<OperationResult<PanelSettings>> {
  const access = await requireConfigure();
  if (!access.success) return access;
  if (typeof input !== "object" || input === null) return failure("VALIDATION", "Ajustes inválidos.");
  return saveSettingsData(input as Record<string, unknown>);
}
