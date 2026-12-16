import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { SaveDeliveryInput, Viewer } from "../../contracts/types";
import { todayIso } from "../../shared/dates";
import { syncOwnSurvey } from "../../shared/own-survey";
import { failure, ok } from "../../shared/results";
import { cleanDelivery, type DeliveryValues } from "../../shared/rules/delivery";
import { cleanTickets } from "../../shared/rules/ticket";
import { deleteDelivery, findDelivery, insertDelivery, updateDelivery, type DeliveryRecord } from "../../shared/store";

const NOT_FOUND = failure("NOT_FOUND", "Entrega não encontrada.");

/**
 * Quem validou: quando a situação da instituição muda, fica o nome de quem mudou (e o dia, se ninguém informou). Sem
 * mudança, fica o que estava. "Sem validação" não tem nome nem dia.
 */
export function withChecker(values: DeliveryValues, previous: { checkStatus: string; checkedByName: string | null } | null, viewer: Viewer, today: string): DeliveryRecord {
  if (values.checkStatus === "unvalidated") return { ...values, checkedOn: null, checkedByName: null };
  const changed = !previous || previous.checkStatus !== values.checkStatus;
  return { ...values, checkedOn: values.checkedOn ?? (changed ? today : null), checkedByName: changed ? viewer.name : previous.checkedByName };
}

/** Cria (sem id) ou atualiza uma entrega, com a lista completa de protocolos. */
export async function saveDelivery(viewer: Viewer, input: SaveDeliveryInput): Promise<OperationResult<{ id: string }>> {
  const cleaned = cleanDelivery({ ...input });
  if (!cleaned.success) return cleaned;
  const tickets = cleanTickets(input.tickets);
  if (!tickets.success) return tickets;
  const today = todayIso();
  // Depois de gravar, a pesquisa própria acompanha a situação da instituição (nasce ao confirmar).
  if (!input.id) {
    const row = await insertDelivery(withChecker(cleaned.data, null, viewer, today), tickets.data);
    await syncOwnSurvey(row, null, viewer);
    return ok({ id: row.id });
  }
  const previous = await findDelivery(input.id);
  if (!previous) return NOT_FOUND;
  await updateDelivery(input.id, withChecker(cleaned.data, previous, viewer, today), input.tickets === undefined ? undefined : tickets.data);
  await syncOwnSurvey({ id: input.id, title: cleaned.data.title, checkStatus: cleaned.data.checkStatus }, previous.checkStatus, viewer);
  return ok({ id: input.id });
}

/** Apaga a entrega, os protocolos e as notas que ela recebeu. Não tem volta: a tela pede um segundo clique. */
export async function removeDelivery(id: string): Promise<OperationResult<{ id: string }>> {
  if (!(await findDelivery(id))) return NOT_FOUND;
  await deleteDelivery(id);
  return ok({ id });
}
