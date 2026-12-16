import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { CheckStatus, DeliveryStatus, DeliveryView, PanelData, SurveyTally, Ticket, TicketView } from "../../contracts/types";
import { todayIso } from "../../shared/dates";
import { ok } from "../../shared/results";
import { isCheck, isDivergent, isStatus, summarize, timingOf } from "../../shared/rules/delivery";
import { tallyAnswers } from "../../shared/rules/tally";
import { isTicketStatus, toTicketViews } from "../../shared/rules/ticket";
import { readSettings } from "../../shared/settings";
import { listDeliveries, listOwnSurveys, listTallyRows, listTickets, type DeliveryRow } from "../../shared/store";

export function toView(row: DeliveryRow, today: string, tally: SurveyTally | null, tickets: TicketView[], ownSurvey: DeliveryView["ownSurvey"] = null): DeliveryView {
  const status: DeliveryStatus = isStatus(row.status) ? row.status : "not_reported";
  const check: CheckStatus = isCheck(row.checkStatus) ? row.checkStatus : "unvalidated";
  return {
    id: row.id,
    groupName: row.groupName,
    title: row.title,
    description: row.description,
    inContract: row.inContract,
    contractRef: row.contractRef,
    status,
    deliveredOn: row.deliveredOn,
    check,
    checkedOn: row.checkedOn,
    checkedBy: row.checkedByName,
    checkNote: row.checkNote,
    dueDate: row.dueDate,
    notes: row.notes,
    timing: timingOf({ status, check, dueDate: row.dueDate, deliveredOn: row.deliveredOn, checkedOn: row.checkedOn }, today),
    divergent: isDivergent({ status, check }),
    tickets,
    quality: tally && tally.average !== null ? { average: tally.average, responses: tally.scores } : null,
    tally,
    ownSurvey,
  };
}

/** O painel: todas as entregas por grupo (na ordem em que cada grupo aparece), com prazo, protocolos e o totalizador da pesquisa. */
export async function getPanel(): Promise<OperationResult<PanelData>> {
  const [rows, tallyRows, ticketRows, settings, own] = await Promise.all([listDeliveries(), listTallyRows(), listTickets(), readSettings(), listOwnSurveys()]);
  const ownByDelivery = new Map(own.map((survey) => [survey.deliveryId, { token: survey.token, open: survey.open }]));
  const tallies = tallyAnswers(tallyRows);
  const ticketsByDelivery = new Map<string, Ticket[]>();
  for (const ticket of ticketRows) {
    const list = ticketsByDelivery.get(ticket.deliveryId) ?? [];
    list.push({ number: ticket.number, status: isTicketStatus(ticket.status) ? ticket.status : "open" });
    ticketsByDelivery.set(ticket.deliveryId, list);
  }
  const today = todayIso();
  const views = rows.map((row) => toView(row, today, tallies.get(row.id) ?? null, toTicketViews(ticketsByDelivery.get(row.id) ?? [], settings.ticketUrl), ownByDelivery.get(row.id) ?? null));

  const groups: PanelData["groups"] = [];
  for (const view of views) {
    const group = groups.find((entry) => entry.name === view.groupName);
    if (group) group.deliveries.push(view);
    else groups.push({ name: view.groupName, deliveries: [view] });
  }
  return ok({ labels: { vendor: settings.vendor, client: settings.client, ticket: settings.ticket }, summary: summarize(views), groups, groupNames: groups.map((group) => group.name) });
}
