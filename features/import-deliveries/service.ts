import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { Viewer } from "../../contracts/types";
import { ok } from "../../shared/results";
import { parseImport } from "../../shared/rules/delivery";
import { insertDeliveries } from "../../shared/store";

/**
 * Acrescenta uma lista de entregas ao painel, com os protocolos de cada uma (não apaga nem atualiza as que já
 * existem). Um item inválido derruba tudo. Quem importa fica como quem validou o que já vier validado.
 */
export async function importDeliveries(viewer: Viewer, json: string): Promise<OperationResult<{ imported: number }>> {
  const parsed = parseImport(json);
  if (!parsed.success) return parsed;
  const records = parsed.data.map((entry) => ({ ...entry, checkedByName: entry.checkStatus === "unvalidated" ? null : viewer.name }));
  return ok({ imported: await insertDeliveries(records) });
}
