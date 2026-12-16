import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import { ok } from "../../shared/results";
import { parseImport } from "../../shared/rules/delivery";
import { insertDeliveries } from "../../shared/store";

/** Acrescenta uma lista de entregas ao painel (não apaga nem atualiza as que já existem). Um item inválido derruba tudo. */
export async function importDeliveries(json: string): Promise<OperationResult<{ imported: number }>> {
  const parsed = parseImport(json);
  if (!parsed.success) return parsed;
  return ok({ imported: await insertDeliveries(parsed.data) });
}
