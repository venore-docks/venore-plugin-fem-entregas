import type { Capabilities } from "../contracts/types";

// Permissões do plugin (declaradas no manifest.ts). Puro: servidor e navegador. Responder a uma pesquisa não pede
// permissão: basta estar logado e ter o link.
export const ENTREGAS_PERMISSIONS = {
  view: "entregas.ver",
  manage: "entregas.gerenciar",
} as const;

export type EntregasPermission = (typeof ENTREGAS_PERMISSIONS)[keyof typeof ENTREGAS_PERMISSIONS];

/** Quem abre o painel: quem vê ou quem gerencia. */
export const PANEL_PERMISSIONS: readonly EntregasPermission[] = [ENTREGAS_PERMISSIONS.view, ENTREGAS_PERMISSIONS.manage];

export function capabilitiesFrom(can: (permission: EntregasPermission) => boolean): Capabilities {
  const manage = can(ENTREGAS_PERMISSIONS.manage);
  return { view: manage || can(ENTREGAS_PERMISSIONS.view), manage };
}
