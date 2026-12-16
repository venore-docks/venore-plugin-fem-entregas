import type { PanelFilter } from "../contracts/types";

// Endereços das telas. Puro: servidor e navegador.

export const HOME = "/entregas";
export const SURVEYS = "/entregas/pesquisas";

export function panelHref(filter: PanelFilter): string {
  return filter === "all" ? HOME : `${HOME}?filtro=${filter}`;
}

/** O link que vai para quem responde. */
export function surveyHref(token: string): string {
  return `${HOME}/pesquisa/${token}`;
}

export function resultsHref(token: string): string {
  return `${HOME}/pesquisa/${token}/resultado`;
}
