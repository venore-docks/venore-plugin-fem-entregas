import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { SurveyResults } from "../../contracts/types";
import { failure, ok } from "../../shared/results";
import { qualityFrom } from "../../shared/rules/delivery";
import { findSurveyByToken, listAnswers, listSurveyDeliveries } from "../../shared/store";

/**
 * O resultado de uma pesquisa: média e número de respostas por entrega, e os comentários SEM o nome de quem escreveu
 * (a pessoa responde com mais franqueza). `canView` = tem permissão no painel; sem ela, só depois de publicado.
 */
export async function getSurveyResults(token: string, canView: boolean): Promise<OperationResult<SurveyResults>> {
  const survey = await findSurveyByToken(token);
  if (!survey) return failure("NOT_FOUND", "Pesquisa não encontrada. Confira o link.");
  const published = survey.publishedAt !== null;
  if (!published && !canView) return failure("NOT_PUBLISHED", "O resultado desta pesquisa ainda não foi publicado.");

  const [deliveries, answers] = await Promise.all([listSurveyDeliveries(survey.id), listAnswers(survey.id)]);
  return ok({
    id: survey.id,
    token: survey.token,
    title: survey.title,
    open: survey.open,
    published,
    own: survey.deliveryId !== null,
    respondents: new Set(answers.map((answer) => answer.respondentEmail)).size,
    items: deliveries.map((delivery) => {
      const own = answers.filter((answer) => answer.deliveryId === delivery.id);
      // Resposta só com texto entra nos comentários, não na média.
      const quality = qualityFrom(own.flatMap((answer) => (answer.score === null ? [] : [answer.score])));
      return {
        deliveryId: delivery.id,
        title: delivery.title,
        groupName: delivery.groupName,
        average: quality?.average ?? null,
        responses: quality?.responses ?? 0,
        comments: own.flatMap((answer) => (answer.comment ? [answer.comment] : [])),
      };
    }),
  });
}
