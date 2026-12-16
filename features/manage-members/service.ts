import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import { findUserByEmail } from "@venore/plugin-sdk/auth";
import type { MemberRole, MemberView, Viewer } from "../../contracts/types";
import { isMemberRole } from "../../shared/permissions";
import { failure, ok } from "../../shared/results";
import { normalizeEmail } from "../../shared/rules/text";
import { deleteMember, findMember, listMembers, upsertMember } from "../../shared/store";

export async function listMembersData(): Promise<OperationResult<MemberView[]>> {
  const rows = await listMembers();
  return ok(rows.map((row) => ({ email: row.email, name: row.name, role: isMemberRole(row.role) ? row.role : "viewer", addedAt: row.createdAt.toISOString() })));
}

/** Inclui (ou muda o papel de) uma pessoa. Só entra conta que existe no portal: é com ela que a pessoa entra. */
export async function saveMember(actor: Viewer, rawEmail: string, role: MemberRole): Promise<OperationResult<{ name: string }>> {
  const email = normalizeEmail(rawEmail);
  if (!email.includes("@")) return failure("VALIDATION", "Escolha uma pessoa da lista.");
  const user = await findUserByEmail({ email });
  if (!user.success || !user.data) return failure("NOT_FOUND", "Não há conta no portal com esse e-mail.");
  const name = user.data.name?.trim() || email;
  await upsertMember({ email, name, role, addedBy: actor });
  return ok({ name });
}

/** Tira a pessoa da lista: ela deixa de abrir /entregas na hora. As respostas de pesquisa dela continuam. */
export async function removeMember(rawEmail: string): Promise<OperationResult<{ email: string }>> {
  const email = normalizeEmail(rawEmail);
  if (!(await findMember(email))) return failure("NOT_FOUND", "Essa pessoa não está na lista.");
  await deleteMember(email);
  return ok({ email });
}
