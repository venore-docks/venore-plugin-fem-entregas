import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { SaveDeliveryInput } from "../../contracts/types";
import { requireAccess } from "../../shared/access";
import { isId } from "../../shared/codes";
import { ENTREGAS_PERMISSIONS } from "../../shared/permissions";
import { failure } from "../../shared/results";
import { removeDelivery, saveDelivery } from "./service";

export async function saveDeliveryHandler(input: SaveDeliveryInput): Promise<OperationResult<{ id: string }>> {
  const access = await requireAccess(ENTREGAS_PERMISSIONS.manage);
  if (!access.success) return access;
  if (input.id !== undefined && !isId(input.id)) return failure("VALIDATION", "Entrega inválida.");
  return saveDelivery(input);
}

export async function removeDeliveryHandler(input: { id?: unknown }): Promise<OperationResult<{ id: string }>> {
  const access = await requireAccess(ENTREGAS_PERMISSIONS.manage);
  if (!access.success) return access;
  if (!isId(input.id)) return failure("VALIDATION", "Entrega inválida.");
  return removeDelivery(input.id);
}
