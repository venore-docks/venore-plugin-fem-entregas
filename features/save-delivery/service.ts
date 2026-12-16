import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { SaveDeliveryInput } from "../../contracts/types";
import { failure, ok } from "../../shared/results";
import { cleanDelivery } from "../../shared/rules/delivery";
import { deleteDelivery, findDelivery, insertDelivery, updateDelivery } from "../../shared/store";

const NOT_FOUND = failure("NOT_FOUND", "Entrega não encontrada.");

/** Cria (sem id) ou atualiza uma entrega. */
export async function saveDelivery(input: SaveDeliveryInput): Promise<OperationResult<{ id: string }>> {
  const cleaned = cleanDelivery({ ...input });
  if (!cleaned.success) return cleaned;
  if (!input.id) {
    const row = await insertDelivery(cleaned.data);
    return ok({ id: row.id });
  }
  if (!(await findDelivery(input.id))) return NOT_FOUND;
  await updateDelivery(input.id, cleaned.data);
  return ok({ id: input.id });
}

/** Apaga a entrega e as notas que ela recebeu. Não tem volta: a tela pede um segundo clique. */
export async function removeDelivery(id: string): Promise<OperationResult<{ id: string }>> {
  if (!(await findDelivery(id))) return NOT_FOUND;
  await deleteDelivery(id);
  return ok({ id });
}
