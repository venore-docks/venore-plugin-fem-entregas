import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { SurveyCandidate, SurveysData, Viewer } from "../../contracts/types";
import { newSurveyToken } from "../../shared/codes";
import { isIsoDay, todayIso } from "../../shared/dates";
import { failure, ok } from "../../shared/results";
import { isCheck, isStatus } from "../../shared/rules/delivery";
import { canJoinSurvey } from "../../shared/rules/survey";
import { cleanLongText, cleanText } from "../../shared/rules/text";
import { readSettings } from "../../shared/settings";
import { deleteSurvey, findSurvey, insertSurvey, listDeliveries, listSurveyItems, listSurveys, updateSurvey } from "../../shared/store";

const NOT_FOUND = failure("NOT_FOUND", "Pesquisa não encontrada.");

/** As pesquisas (com os nomes dos recursos de cada uma) e os recursos que podem entrar numa nova. */
export async function listSurveysData(): Promise<OperationResult<SurveysData>> {
  const [rows, deliveries, items, settings] = await Promise.all([listSurveys(), listDeliveries(), listSurveyItems(), readSettings()]);
  const titlesBySurvey = new Map<string, string[]>();
  const areaCount = new Map<string, number>();
  for (const item of items) {
    titlesBySurvey.set(item.surveyId, [...(titlesBySurvey.get(item.surveyId) ?? []), item.title]);
    if (item.area) areaCount.set(item.deliveryId, (areaCount.get(item.deliveryId) ?? 0) + 1);
  }
  const candidates: SurveysData["candidates"] = [];
  for (const delivery of deliveries) {
    if (!canJoinSurvey(delivery.status)) continue;
    const entry: SurveyCandidate = {
      id: delivery.id,
      title: delivery.title,
      description: delivery.description,
      status: isStatus(delivery.status) ? delivery.status : "not_reported",
      check: isCheck(delivery.checkStatus) ? delivery.checkStatus : "unvalidated",
      surveyCount: areaCount.get(delivery.id) ?? 0,
    };
    const group = candidates.find((candidate) => candidate.name === delivery.groupName);
    if (group) group.deliveries.push(entry);
    else candidates.push({ name: delivery.groupName, deliveries: [entry] });
  }
  return ok({
    surveys: rows.map((row) => ({
      id: row.id,
      token: row.token,
      title: row.title,
      open: row.open,
      published: row.publishedAt !== null,
      itemCount: row.itemCount,
      respondents: row.respondents,
      createdAt: row.createdAt.toISOString(),
      own: row.deliveryId !== null,
      audience: row.audience,
      dueDate: row.dueDate,
      itemTitles: titlesBySurvey.get(row.id) ?? [],
    })),
    labels: { vendor: settings.vendor, client: settings.client, ticket: settings.ticket },
    candidates,
  });
}

/** Cria a pesquisa com os recursos escolhidos e devolve o código do link. Fica de fora só o que não se aplica. */
export async function createSurvey(
  viewer: Viewer,
  input: { title: unknown; audience: unknown; message: unknown; dueDate: unknown; deliveryIds: readonly string[] },
): Promise<OperationResult<{ token: string }>> {
  const title = cleanText(input.title, 120);
  if (!title) return failure("VALIDATION", "Dê um nome à pesquisa (por exemplo, a área que vai responder).");
  const dueDate = input.dueDate === null || input.dueDate === undefined || input.dueDate === "" ? null : input.dueDate;
  if (dueDate !== null && !isIsoDay(dueDate)) return failure("VALIDATION", "Prazo inválido. Use uma data do calendário.");
  if (dueDate !== null && dueDate < todayIso()) return failure("VALIDATION", "O prazo para responder já passou. Escolha hoje ou um dia depois.");
  const wanted = new Set(input.deliveryIds);
  if (wanted.size === 0) return failure("VALIDATION", "Escolha ao menos um recurso.");
  const allowed = new Set((await listDeliveries()).filter((delivery) => canJoinSurvey(delivery.status)).map((delivery) => delivery.id));
  if ([...wanted].some((id) => !allowed.has(id))) return failure("VALIDATION", "Um dos recursos escolhidos não existe mais ou ficou como “Não se aplica”. Atualize a página.");
  const row = await insertSurvey({
    token: newSurveyToken(),
    title,
    createdBy: viewer,
    deliveryIds: [...wanted],
    audience: cleanText(input.audience, 160) || null,
    message: cleanLongText(input.message, 1000) || null,
    dueDate,
  });
  return ok({ token: row.token });
}

export async function setSurveyOpen(id: string, open: boolean): Promise<OperationResult<{ open: boolean }>> {
  if (!(await findSurvey(id))) return NOT_FOUND;
  await updateSurvey(id, { open });
  return ok({ open });
}

/** Publicar = quem tem o link passa a ver o resultado. Pode despublicar. */
export async function setSurveyPublished(id: string, published: boolean): Promise<OperationResult<{ published: boolean }>> {
  const survey = await findSurvey(id);
  if (!survey) return NOT_FOUND;
  if (published === (survey.publishedAt !== null)) return ok({ published });
  await updateSurvey(id, { publishedAt: published ? new Date() : null });
  return ok({ published });
}

/** Apaga a pesquisa e as respostas dela (as notas saem do painel). Não tem volta. */
export async function removeSurvey(id: string): Promise<OperationResult<{ id: string }>> {
  const survey = await findSurvey(id);
  if (!survey) return NOT_FOUND;
  // A pesquisa própria de uma entrega some só com a entrega; para parar de receber respostas, encerre.
  if (survey.deliveryId) return failure("VALIDATION", "Esta é a pesquisa própria de um recurso e não pode ser apagada. Encerre-a para parar de receber respostas.");
  await deleteSurvey(id);
  return ok({ id });
}
