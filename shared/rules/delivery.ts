import type { OperationResult } from "@venore/plugin-sdk";
import type { DeliveryStatus, DeliveryView, PanelFilter, PanelSummary, Quality, Timing } from "../../contracts/types";
import { daysBetween, isIsoDay } from "../dates";
import { failure, ok } from "../results";
import { cleanLongText, cleanText, plural } from "./text";

// Regras das entregas: situação, prazo, atraso e resumo. Puro (sem sessão nem banco), para valer igual no servidor e
// nos testes.

export const STATUSES: readonly DeliveryStatus[] = ["delivered", "in_progress", "not_delivered", "unconfirmed", "not_applicable"];

export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  delivered: "Entregue",
  in_progress: "Em andamento",
  not_delivered: "Não entregue",
  unconfirmed: "A confirmar",
  not_applicable: "Não se aplica",
};

export function isStatus(value: unknown): value is DeliveryStatus {
  return typeof value === "string" && (STATUSES as readonly string[]).includes(value);
}

/**
 * A entrega em relação ao prazo. Entregue: compara o dia da entrega com o prazo (sem um dos dois, não há o que dizer).
 * Ainda não entregue (em andamento, não entregue ou a confirmar): compara hoje com o prazo.
 */
export function timingOf(delivery: { status: DeliveryStatus; dueDate: string | null; deliveredOn: string | null }, today: string): Timing {
  if (delivery.status === "not_applicable") return { kind: "none" };
  if (delivery.status === "delivered") {
    if (!delivery.dueDate || !delivery.deliveredOn) return { kind: "none" };
    const late = daysBetween(delivery.dueDate, delivery.deliveredOn);
    return late > 0 ? { kind: "delivered_late", days: late } : { kind: "delivered_on_time" };
  }
  if (!delivery.dueDate) return { kind: "no_deadline" };
  const left = daysBetween(today, delivery.dueDate);
  return left < 0 ? { kind: "overdue", days: -left } : { kind: "on_time", daysLeft: left };
}

/** Frase curta do prazo para a lista; null quando não há o que dizer. */
export function timingText(timing: Timing): string | null {
  switch (timing.kind) {
    case "overdue":
      return `Atrasada há ${plural(timing.days, "dia", "dias")}`;
    case "delivered_late":
      return `Entregue com ${plural(timing.days, "dia", "dias")} de atraso`;
    case "delivered_on_time":
      return "Entregue no prazo";
    case "on_time":
      return timing.daysLeft === 0 ? "Vence hoje" : `Faltam ${plural(timing.daysLeft, "dia", "dias")}`;
    case "no_deadline":
      return "Sem prazo definido";
    default:
      return null;
  }
}

/** Só o atraso de quem ainda não entregou pede ação; atraso de entrega já feita é histórico. */
export function needsAttention(timing: Timing): boolean {
  return timing.kind === "overdue";
}

/** A palavra da média (escala de 1 a 10). */
export function qualityWord(average: number): "Boa" | "Regular" | "Ruim" {
  if (average >= 8) return "Boa";
  return average >= 6 ? "Regular" : "Ruim";
}

/** Média com uma casa; null sem notas. */
export function qualityFrom(scores: readonly number[]): Quality {
  if (scores.length === 0) return null;
  const sum = scores.reduce((total, score) => total + score, 0);
  return { average: Math.round((sum / scores.length) * 10) / 10, responses: scores.length };
}

export function summarize(deliveries: readonly DeliveryView[]): PanelSummary {
  const summary: PanelSummary = { total: deliveries.length, applicable: 0, delivered: 0, inProgress: 0, pending: 0, overdue: 0, deliveredLate: 0, inContract: 0, rated: 0, average: null };
  let scoreSum = 0;
  for (const delivery of deliveries) {
    if (delivery.status === "not_applicable") continue;
    summary.applicable += 1;
    if (delivery.inContract) summary.inContract += 1;
    if (delivery.status === "delivered") {
      summary.delivered += 1;
      if (delivery.quality) {
        summary.rated += 1;
        scoreSum += delivery.quality.average;
      }
    } else if (delivery.status === "in_progress") summary.inProgress += 1;
    else summary.pending += 1;
    if (delivery.timing.kind === "overdue") summary.overdue += 1;
    if (delivery.timing.kind === "delivered_late") summary.deliveredLate += 1;
  }
  if (summary.rated > 0) summary.average = Math.round((scoreSum / summary.rated) * 10) / 10;
  return summary;
}

const FILTERS: readonly PanelFilter[] = ["all", "delivered", "in_progress", "pending", "overdue", "unrated"];

export function parseFilter(value: string | undefined): PanelFilter {
  return (FILTERS as readonly string[]).includes(value ?? "") ? (value as PanelFilter) : "all";
}

export function matchesFilter(delivery: DeliveryView, filter: PanelFilter): boolean {
  switch (filter) {
    case "delivered":
      return delivery.status === "delivered";
    case "in_progress":
      return delivery.status === "in_progress";
    case "pending":
      return delivery.status === "not_delivered" || delivery.status === "unconfirmed";
    case "overdue":
      return delivery.timing.kind === "overdue";
    case "unrated":
      return delivery.status === "delivered" && delivery.quality === null;
    default:
      return true;
  }
}

export type DeliveryValues = {
  groupName: string;
  title: string;
  inContract: boolean;
  contractRef: string | null;
  status: DeliveryStatus;
  dueDate: string | null;
  deliveredOn: string | null;
  notes: string | null;
};

function optionalDay(value: unknown, label: string): OperationResult<string | null> {
  if (value === null || value === undefined || value === "") return ok(null);
  return isIsoDay(value) ? ok(value) : failure("VALIDATION", `${label} inválido. Use uma data do calendário.`);
}

/** Confere e limpa o que veio do formulário (ou de uma linha da importação). */
export function cleanDelivery(input: Record<string, unknown>): OperationResult<DeliveryValues> {
  const title = cleanText(input.title, 200);
  if (!title) return failure("VALIDATION", "Dê um nome à entrega.");
  const groupName = cleanText(input.groupName, 80) || "Outros";
  if (!isStatus(input.status)) return failure("VALIDATION", "Situação inválida.");
  const dueDate = optionalDay(input.dueDate, "Prazo");
  if (!dueDate.success) return dueDate;
  const deliveredOn = optionalDay(input.deliveredOn, "Dia da entrega");
  if (!deliveredOn.success) return deliveredOn;
  const inContract = input.inContract !== false;
  return ok({
    groupName,
    title,
    inContract,
    contractRef: inContract ? cleanText(input.contractRef, 200) || null : null,
    status: input.status,
    dueDate: dueDate.data,
    // O dia da entrega só existe para o que foi entregue.
    deliveredOn: input.status === "delivered" ? deliveredOn.data : null,
    notes: cleanLongText(input.notes, 2000) || null,
  });
}

// Importação: uma lista JSON de entregas. Aceita os nomes de campo em português (os da planilha de acompanhamento) e
// os deste plugin. A situação aceita o rótulo em português ou a chave.
const STATUS_ALIASES: Record<string, DeliveryStatus> = {
  entregue: "delivered",
  delivered: "delivered",
  andamento: "in_progress",
  "em andamento": "in_progress",
  in_progress: "in_progress",
  nao_entregue: "not_delivered",
  "não entregue": "not_delivered",
  "nao entregue": "not_delivered",
  not_delivered: "not_delivered",
  confirmar: "unconfirmed",
  "a confirmar": "unconfirmed",
  unconfirmed: "unconfirmed",
  nao_aplica: "not_applicable",
  "não se aplica": "not_applicable",
  "nao se aplica": "not_applicable",
  not_applicable: "not_applicable",
};

export const IMPORT_LIMIT = 500;

function pick(row: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) if (row[key] !== undefined && row[key] !== null) return row[key];
  return undefined;
}

export function parseImport(text: string): OperationResult<DeliveryValues[]> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return failure("VALIDATION", "O texto não é um JSON válido.");
  }
  if (!Array.isArray(parsed) || parsed.length === 0) return failure("VALIDATION", "O JSON precisa ser uma lista de entregas.");
  if (parsed.length > IMPORT_LIMIT) return failure("VALIDATION", `A lista passa de ${IMPORT_LIMIT} entregas.`);

  const values: DeliveryValues[] = [];
  for (const [index, entry] of parsed.entries()) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return failure("VALIDATION", `Item ${index + 1}: não é um objeto.`);
    const row = entry as Record<string, unknown>;
    const rawStatus = pick(row, "status", "situacao");
    const status = typeof rawStatus === "string" ? STATUS_ALIASES[rawStatus.trim().toLowerCase()] : undefined;
    const inContract = pick(row, "inContract", "previstoEmContrato", "contrato");
    const cleaned = cleanDelivery({
      title: pick(row, "title", "nome"),
      groupName: pick(row, "groupName", "grupo"),
      status: status ?? "unconfirmed",
      inContract: inContract === undefined ? true : inContract === true || inContract === "sim",
      contractRef: pick(row, "contractRef", "modulo", "referencia"),
      dueDate: pick(row, "dueDate", "prazo"),
      deliveredOn: pick(row, "deliveredOn", "entregueEm"),
      notes: pick(row, "notes", "obs"),
    });
    if (!cleaned.success) return failure("VALIDATION", `Item ${index + 1}: ${cleaned.error.message}`);
    values.push(cleaned.data);
  }
  return ok(values);
}
