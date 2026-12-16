import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import { requireCapability } from "../../shared/access";
import { writeEditMode } from "../../shared/edit-mode";
import { failure, ok } from "../../shared/results";

/** Liga ou desliga o modo de edição. Só quem gerencia tem o que ligar. */
export async function setEditModeHandler(input: { on?: unknown }): Promise<OperationResult<{ on: boolean }>> {
  const access = await requireCapability("manage");
  if (!access.success) return access;
  if (typeof input.on !== "boolean") return failure("VALIDATION", "Modo inválido.");
  await writeEditMode(input.on);
  return ok({ on: input.on });
}
