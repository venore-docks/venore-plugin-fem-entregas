import { asPluginPage, type PluginRouteTable } from "@venore/plugin-sdk";
import { HomePage, SurveyPage, SurveyResultsPage, SurveysPage } from "./public/pages";

// Tudo dentro da casca do portal, com login. `/entregas` e `/entregas/pesquisas` pedem permissão do plugin.
// `/entregas/pesquisa/:token` é o link que vai para quem responde: abre para qualquer pessoa logada.
// `/entregas/pesquisa/:token/resultado` abre para quem tem permissão ou, depois de publicado, para quem tem o link.
export const entregasRouteTable: PluginRouteTable = {
  public: [
    { pattern: "entregas", Component: asPluginPage(HomePage) },
    { pattern: "entregas/pesquisas", Component: asPluginPage(SurveysPage) },
    { pattern: "entregas/pesquisa/:token", Component: asPluginPage(SurveyPage) },
    { pattern: "entregas/pesquisa/:token/resultado", Component: asPluginPage(SurveyResultsPage) },
  ],
};
