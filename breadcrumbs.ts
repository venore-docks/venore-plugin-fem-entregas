import type { BreadcrumbSegmentDefinition } from "@venore/plugin-sdk";
import { dynamicBreadcrumbSegment, staticBreadcrumbSegment } from "@venore/plugin-sdk";

// Trilha das telas do plugin.
export const entregasBreadcrumbSegments: BreadcrumbSegmentDefinition[] = [
  staticBreadcrumbSegment({ key: "entregas.admin", segments: ["admin", "entregas"], label: "Entregas" }),
  staticBreadcrumbSegment({ key: "entregas.home", segments: ["entregas"], label: "Entregas" }),
  staticBreadcrumbSegment({ key: "entregas.surveys", segments: ["entregas", "pesquisas"], label: "Pesquisas" }),
  staticBreadcrumbSegment({ key: "entregas.survey.base", segments: ["entregas", "pesquisa"], label: "Pesquisa" }),
  dynamicBreadcrumbSegment({ key: "entregas.survey", segments: ["entregas", "pesquisa", ":token"], paramName: "token", resolveLabel: () => "Responder" }),
  staticBreadcrumbSegment({ key: "entregas.survey.results", segments: ["entregas", "pesquisa", ":token", "resultado"], label: "Resultado" }),
];
