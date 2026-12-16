import { asPluginPage, type PluginRouteTable } from "@venore/plugin-sdk";
import EntregasAdminPage from "./admin/page";
import { HomePage } from "./public/pages";
import { SurveyPage, SurveyResultsPage, SurveysPage } from "./public/survey-pages";

// Tudo dentro da casca do portal, com login. `/admin/entregas` escolhe quem acessa (permissão entregas.configurar).
// `/entregas` e `/entregas/pesquisas` abrem só para quem está nessa lista (ou superadmin).
// `/entregas/pesquisa/:token` é o link que vai para quem responde: abre para qualquer pessoa logada.
// `/entregas/pesquisa/:token/resultado` abre para quem tem permissão ou, depois de publicado, para quem tem o link.
export const entregasRouteTable: PluginRouteTable = {
  admin: [{ pattern: "", Component: asPluginPage(EntregasAdminPage) }],
  public: [
    { pattern: "entregas", Component: asPluginPage(HomePage) },
    { pattern: "entregas/pesquisas", Component: asPluginPage(SurveysPage) },
    { pattern: "entregas/pesquisa/:token", Component: asPluginPage(SurveyPage) },
    { pattern: "entregas/pesquisa/:token/resultado", Component: asPluginPage(SurveyResultsPage) },
  ],
};
