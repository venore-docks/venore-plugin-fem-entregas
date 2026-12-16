import "server-only";
import type { OperationResult } from "@venore/plugin-sdk";
import type { DeliveryStatus, DeliveryView, PanelData } from "../../contracts/types";
import { todayIso } from "../../shared/dates";
import { ok } from "../../shared/results";
import { isStatus, summarize, timingOf } from "../../shared/rules/delivery";
import { listDeliveries, listQuality, type DeliveryRow } from "../../shared/store";

export function toView(row: DeliveryRow, today: string, quality: DeliveryView["quality"]): DeliveryView {
  const status: DeliveryStatus = isStatus(row.status) ? row.status : "unconfirmed";
  return {
    id: row.id,
    groupName: row.groupName,
    title: row.title,
    inContract: row.inContract,
    contractRef: row.contractRef,
    status,
    dueDate: row.dueDate,
    deliveredOn: row.deliveredOn,
    notes: row.notes,
    timing: timingOf({ status, dueDate: row.dueDate, deliveredOn: row.deliveredOn }, today),
    // A nota só vale para o que foi entregue.
    quality: status === "delivered" ? quality : null,
  };
}

/** O painel: todas as entregas por grupo (na ordem em que cada grupo aparece), com prazo e nota calculados. */
export async function getPanel(): Promise<OperationResult<PanelData>> {
  const [rows, quality] = await Promise.all([listDeliveries(), listQuality()]);
  const byDelivery = new Map(quality.map((entry) => [entry.deliveryId, { average: Math.round(entry.average * 10) / 10, responses: entry.responses }]));
  const today = todayIso();
  const views = rows.map((row) => toView(row, today, byDelivery.get(row.id) ?? null));

  const groups: PanelData["groups"] = [];
  for (const view of views) {
    const group = groups.find((entry) => entry.name === view.groupName);
    if (group) group.deliveries.push(view);
    else groups.push({ name: view.groupName, deliveries: [view] });
  }
  return ok({ summary: summarize(views), groups, groupNames: groups.map((group) => group.name) });
}
