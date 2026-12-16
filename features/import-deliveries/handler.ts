import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import { requireCapability } from "../../shared/access";
import { failure } from "../../shared/results";
import { importDeliveries } from "./service";

/** Tamanho máximo do texto colado (a lista inteira). */
const MAX_LENGTH = 400_000;

export async function importDeliveriesHandler(input: { json?: unknown }): Promise<OperationResult<{ imported: number }>> {
  const access = await requireCapability("manage");
  if (!access.success) return access;
  if (typeof input.json !== "string" || !input.json.trim()) return failure("VALIDATION", "Cole a lista de entregas em JSON.");
  if (input.json.length > MAX_LENGTH) return failure("VALIDATION", "O texto é grande demais.");
  return importDeliveries(access.data.viewer, input.json);
}
