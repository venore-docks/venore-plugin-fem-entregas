import "server-only";
import { cache } from "react";
import type { OperationResult } from "@venore/plugin-sdk";
import { getCurrentUser } from "@venore/plugin-sdk/auth";
import { authorizeActor, getUserContext } from "@venore/plugin-sdk/rbac";
import type { Capabilities, Viewer } from "../contracts/types";
import { capabilitiesFrom, type EntregasPermission } from "./permissions";
import { failure, ok } from "./results";
import { normalizeEmail } from "./rules/text";

// Quem está usando e o que pode fazer. A separação vale AQUI, no servidor: cada handler exige a permissão do seu caso
// de uso (requireAccess). A tela usa `capabilities` só para esconder o que não é da pessoa. Quem responde a uma
// pesquisa não tem permissão nenhuma: é só alguém logado, com o link (getAccess basta).

export type Access = {
  viewer: Viewer;
  can: (permission: EntregasPermission) => boolean;
  capabilities: Capabilities;
};

/** A pessoa logada no portal e as permissões dela. Uma leitura por requisição. */
export const getAccess = cache(async (): Promise<OperationResult<Access>> => {
  const user = await getCurrentUser();
  if (!user.success || !user.data) return failure("UNAUTHENTICATED", "Entre na sua conta para continuar.");
  const email = normalizeEmail(user.data.email);
  if (!email) return failure("NO_EMAIL", "Sua conta não tem e-mail. As respostas são identificadas pelo e-mail.");
  const context = await getUserContext({ userId: user.data.id });
  if (!context.success) return context;

  const granted = new Set<string>(context.data.permissions);
  const superadmin = context.data.isSuperadmin;
  const can = (permission: EntregasPermission) => superadmin || granted.has(permission);
  return ok({ viewer: { id: user.data.id, email, name: user.data.name?.trim() || email }, can, capabilities: capabilitiesFrom(can) });
});

/** Exige UMA das permissões (authorizeActor do core) e devolve o acesso. */
export async function requireAccess(permission: EntregasPermission | readonly EntregasPermission[]): Promise<OperationResult<Access>> {
  const access = await getAccess();
  if (!access.success) return access;
  const wanted = typeof permission === "string" ? [permission] : permission;
  const held = wanted.find((key) => access.data.can(key)) ?? wanted[0];
  const authz = await authorizeActor(held);
  if (!authz.authorized) return { success: false, error: authz.error };
  return access;
}
