import type { Capabilities, MemberRole } from "../contracts/types";

// Puro: servidor e navegador. A única permissão do RBAC é a de /admin/entregas (escolher quem acessa). O acesso ao
// painel vem da lista de acesso do plugin, não do RBAC: só quem está nela (ou é superadmin) vê /entregas.
export const ENTREGAS_PERMISSIONS = {
  configure: "entregas.configurar",
} as const;

export type EntregasPermission = (typeof ENTREGAS_PERMISSIONS)[keyof typeof ENTREGAS_PERMISSIONS];

export const MEMBER_ROLES: readonly MemberRole[] = ["viewer", "manager"];

export const ROLE_LABEL: Record<MemberRole, string> = {
  viewer: "Consulta",
  manager: "Gerencia",
};

export const ROLE_HINT: Record<MemberRole, string> = {
  viewer: "Vê o painel e os resultados das pesquisas.",
  manager: "Também cadastra e atualiza entregas, cria pesquisas e publica resultados.",
};

export function isMemberRole(value: unknown): value is MemberRole {
  return typeof value === "string" && (MEMBER_ROLES as readonly string[]).includes(value);
}

/** O que a pessoa faz no painel: superadmin tudo; quem está na lista, conforme o papel; o resto, nada. */
export function capabilitiesFor(role: MemberRole | null, superadmin: boolean): Capabilities {
  if (superadmin) return { view: true, manage: true };
  return { view: role !== null, manage: role === "manager" };
}
