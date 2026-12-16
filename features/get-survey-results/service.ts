import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { SurveyResults } from "../../contracts/types";
import { failure, ok } from "../../shared/results";
import { isCheck, isStatus } from "../../shared/rules/delivery";
import { alertsFor, collectEvidence } from "../../shared/rules/tally";
import { readSettings } from "../../shared/settings";
import { findSurveyByToken, listSurveyDeliveries, listSurveyTallyRows } from "../../shared/store";

/**
 * O resultado de uma pesquisa, recurso por recurso: o que as pessoas disseram (disponível, atende, uso, motivos,
 * alternativas, protocolos, nota) e os textos SEM o nome de quem escreveu (a pessoa responde com mais franqueza).
 * `canView` = tem permissão no painel; sem ela, só depois de publicado.
 */
export async function getSurveyResults(token: string, canView: boolean): Promise<OperationResult<SurveyResults>> {
  const survey = await findSurveyByToken(token);
  if (!survey) return failure("NOT_FOUND", "Pesquisa não encontrada. Confira o link.");
  const published = survey.publishedAt !== null;
  if (!published && !canView) return failure("NOT_PUBLISHED", "O resultado desta pesquisa ainda não foi publicado.");

  const [deliveries, rows, settings] = await Promise.all([listSurveyDeliveries(survey.id), listSurveyTallyRows(survey.id), readSettings()]);
  return ok({
    id: survey.id,
    token: survey.token,
    title: survey.title,
    audience: survey.audience,
    dueDate: survey.dueDate,
    open: survey.open,
    published,
    own: survey.deliveryId !== null,
    labels: { vendor: settings.vendor, client: settings.client, ticket: settings.ticket },
    respondents: new Set(rows.map((row) => row.respondentEmail)).size,
    items: deliveries.map((delivery) => {
      const status = isStatus(delivery.status) ? delivery.status : "not_reported";
      const evidence = collectEvidence(rows.filter((row) => row.deliveryId === delivery.id));
      return {
        deliveryId: delivery.id,
        title: delivery.title,
        groupName: delivery.groupName,
        description: delivery.description,
        status,
        check: isCheck(delivery.checkStatus) ? delivery.checkStatus : "unvalidated",
        evidence,
        alerts: alertsFor(evidence, status),
      };
    }),
  });
}
