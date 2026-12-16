import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { PanelSettings } from "../../contracts/types";
import { ok } from "../../shared/results";
import { cleanSettings } from "../../shared/rules/ticket";
import { writeSettings } from "../../shared/settings";

/** Grava os nomes das colunas, o nome de um protocolo e o endereço dos protocolos. */
export async function saveSettingsData(input: Record<string, unknown>): Promise<OperationResult<PanelSettings>> {
  const cleaned = cleanSettings(input);
  if (!cleaned.success) return cleaned;
  await writeSettings(cleaned.data);
  return ok(cleaned.data);
}
