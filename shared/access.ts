import "server-only";
import { cache } from "react";
import type { OperationResult } from "@venore/plugin-sdk";
import { getCurrentUser } from "@venore/plugin-sdk/auth";
import { authorizeActor, getUserContext } from "@venore/plugin-sdk/rbac";
import type { Capabilities, MemberRole, Viewer } from "../contracts/types";
import { ENTREGAS_PERMISSIONS, capabilitiesFor, isMemberRole } from "./permissions";
import { failure, ok } from "./results";
import { normalizeEmail } from "./rules/text";
import { findMember } from "./store";

// Quem está usando e o que pode fazer. A trava vale AQUI, no servidor, em toda página e todo handler: o painel abre
// para quem está na lista de acesso (escolhida em /admin/entregas) ou é superadmin. Esconder o menu não protege nada;
// a tela só usa `capabilities` para esconder o que não é da pessoa. Quem responde a uma pesquisa não precisa estar
// na lista: é só alguém logado, com o link (getAccess basta).

export type Access = {
  viewer: Viewer;
  superadmin: boolean;
  /** Papel na lista de acesso; null = fora dela. */
  role: MemberRole | null;
  capabilities: Capabilities;
};

/** A pessoa logada, se está na lista e com que papel. Uma leitura por requisição. */
export const getAccess = cache(async (): Promise<OperationResult<Access>> => {
  const user = await getCurrentUser();
  if (!user.success || !user.data) return failure("UNAUTHENTICATED", "Entre na sua conta para continuar.");
  const email = normalizeEmail(user.data.email);
  if (!email) return failure("NO_EMAIL", "Sua conta não tem e-mail. O acesso é pela conta do portal, identificada pelo e-mail.");
  const [context, member] = await Promise.all([getUserContext({ userId: user.data.id }), findMember(email)]);
  if (!context.success) return context;

  const superadmin = context.data.isSuperadmin;
  const role = member && isMemberRole(member.role) ? member.role : null;
  return ok({ viewer: { id: user.data.id, email, name: user.data.name?.trim() || email }, superadmin, role, capabilities: capabilitiesFor(role, superadmin) });
});

const DENIED: Record<keyof Capabilities, string> = {
  view: "Você não está na lista de quem acessa o painel de entregas.",
  manage: "Só quem gerencia o painel de entregas pode fazer isso.",
};

/** Exige ver (estar na lista) ou gerenciar (estar como "Gerencia"). */
export async function requireCapability(capability: keyof Capabilities): Promise<OperationResult<Access>> {
  const access = await getAccess();
  if (!access.success) return access;
  if (!access.data.capabilities[capability]) return failure("FORBIDDEN", DENIED[capability]);
  return access;
}

/** Exige a permissão de /admin/entregas (RBAC do core): escolher quem acessa. */
export async function requireConfigure(): Promise<OperationResult<Access>> {
  const access = await getAccess();
  if (!access.success) return access;
  const authz = await authorizeActor(ENTREGAS_PERMISSIONS.configure);
  if (!authz.authorized) return { success: false, error: authz.error };
  return access;
}
