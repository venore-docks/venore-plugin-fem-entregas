import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { MemberView } from "../../contracts/types";
import { requireConfigure } from "../../shared/access";
import { isMemberRole } from "../../shared/permissions";
import { failure } from "../../shared/results";
import { listMembersData, removeMember, saveMember } from "./service";

// Tudo aqui é de /admin/entregas: exige a permissão entregas.configurar (ou superadmin).

export async function listMembersHandler(): Promise<OperationResult<MemberView[]>> {
  const access = await requireConfigure();
  if (!access.success) return access;
  return listMembersData();
}

export async function saveMemberHandler(input: { email?: unknown; role?: unknown }): Promise<OperationResult<{ name: string }>> {
  const access = await requireConfigure();
  if (!access.success) return access;
  if (typeof input.email !== "string" || !isMemberRole(input.role)) return failure("VALIDATION", "Escolha a pessoa e o papel.");
  return saveMember(access.data.viewer, input.email, input.role);
}

export async function removeMemberHandler(input: { email?: unknown }): Promise<OperationResult<{ email: string }>> {
  const access = await requireConfigure();
  if (!access.success) return access;
  if (typeof input.email !== "string") return failure("VALIDATION", "Pessoa inválida.");
  return removeMember(input.email);
}
