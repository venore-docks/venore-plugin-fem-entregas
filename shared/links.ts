import type { PanelFilter, PanelScope } from "../contracts/types";
import { scopeParam } from "./rules/delivery";

// Endereços das telas. Puro: servidor e navegador.

export const HOME = "/entregas";
export const SURVEYS = "/entregas/pesquisas";

export function panelHref(filter: PanelFilter, scope: PanelScope = "all"): string {
  const params = new URLSearchParams();
  if (filter !== "all") params.set("filtro", filter);
  const escopo = scopeParam(scope);
  if (escopo) params.set("escopo", escopo);
  const query = params.toString();
  return query ? `${HOME}?${query}` : HOME;
}

/** O link que vai para quem responde. */
export function surveyHref(token: string): string {
  return `${HOME}/pesquisa/${token}`;
}

export function resultsHref(token: string): string {
  return `${HOME}/pesquisa/${token}/resultado`;
}
