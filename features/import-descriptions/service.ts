import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import { ok } from "../../shared/results";
import { matchDescriptions, parseDescriptions } from "../../shared/rules/delivery";
import { listDeliveryNames, updateDescriptions } from "../../shared/store";

/**
 * Preenche o "Para que serve" de recursos que já existem, achando cada um pelo nome. Não cria nem apaga recurso e não
 * mexe em mais nada dele; os nomes que não acha voltam na resposta.
 */
export async function importDescriptions(json: string): Promise<OperationResult<{ updated: number; notFound: string[] }>> {
  const parsed = parseDescriptions(json);
  if (!parsed.success) return parsed;
  const { updates, notFound } = matchDescriptions(await listDeliveryNames(), parsed.data);
  await updateDescriptions(updates);
  return ok({ updated: updates.length, notFound });
}
