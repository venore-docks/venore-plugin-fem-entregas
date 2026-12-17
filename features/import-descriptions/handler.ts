import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import { requireCapability } from "../../shared/access";
import { failure } from "../../shared/results";
import { importDescriptions } from "./service";

/** Tamanho máximo do texto colado (a lista inteira). */
const MAX_LENGTH = 400_000;

export async function importDescriptionsHandler(input: { json?: unknown }): Promise<OperationResult<{ updated: number; notFound: string[] }>> {
  const access = await requireCapability("manage");
  if (!access.success) return access;
  if (typeof input.json !== "string" || !input.json.trim()) return failure("VALIDATION", "Cole a lista de descrições em JSON.");
  if (input.json.length > MAX_LENGTH) return failure("VALIDATION", "O texto é grande demais.");
  return importDescriptions(input.json);
}
