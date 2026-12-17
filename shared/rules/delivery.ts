import type { OperationResult } from "@venore/plugin-sdk";
import type { CheckStatus, DeliveryStatus, DeliveryView, PanelFilter, PanelScope, PanelSummary, Quality, Ticket, Timing } from "../../contracts/types";
import { daysBetween, isIsoDay } from "../dates";
import { failure, ok } from "../results";
import { cleanLongText, cleanText, plural } from "./text";
import { cleanTickets } from "./ticket";

// Regras das entregas: as duas situações (fornecedor e instituição), prazo, atraso, divergência e resumo. Puro (sem
// sessão nem banco), para valer igual no servidor e nos testes.

// ---- situação do fornecedor: o que ele diz

export const STATUSES: readonly DeliveryStatus[] = ["delivered", "in_progress", "not_started", "not_reported", "not_applicable"];

export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  delivered: "Entregue",
  in_progress: "Em andamento",
  not_started: "Não iniciado",
  not_reported: "Não informado",
  not_applicable: "Não se aplica",
};

export function isStatus(value: unknown): value is DeliveryStatus {
  return typeof value === "string" && (STATUSES as readonly string[]).includes(value);
}

// ---- situação da instituição: o que ela confirmou no uso

export const CHECKS: readonly CheckStatus[] = ["confirmed", "with_issues", "not_delivered", "not_found", "waiting", "unvalidated"];

export const CHECK_LABEL: Record<CheckStatus, string> = {
  confirmed: "Confirmada",
  with_issues: "Com ressalvas",
  not_delivered: "Não entregue",
  not_found: "Não encontrada",
  waiting: "Aguardando",
  unvalidated: "Sem validação",
};

export function isCheck(value: unknown): value is CheckStatus {
  return typeof value === "string" && (CHECKS as readonly string[]).includes(value);
}

/** A instituição deu a entrega como feita (com ou sem ressalvas): o atraso para e a entrega pode ir para pesquisa. */
export function isAccepted(check: CheckStatus): boolean {
  return check === "confirmed" || check === "with_issues";
}

/** Divergência: o fornecedor diz que entregou e a instituição contesta (não entregue ou não encontrada). */
export function isDivergent(delivery: { status: DeliveryStatus; check: CheckStatus }): boolean {
  return delivery.status === "delivered" && (delivery.check === "not_delivered" || delivery.check === "not_found");
}

/** O fornecedor diz que entregou e a instituição ainda não olhou (ou está aguardando algo). */
export function isToValidate(delivery: { status: DeliveryStatus; check: CheckStatus }): boolean {
  return delivery.status === "delivered" && (delivery.check === "unvalidated" || delivery.check === "waiting");
}

// ---- prazo

type TimingInput = { status: DeliveryStatus; check: CheckStatus; dueDate: string | null; deliveredOn: string | null; checkedOn: string | null };

/**
 * A entrega em relação ao prazo. O atraso só para quando a INSTITUIÇÃO confirma, não quando o fornecedor diz que
 * entregou. Confirmada: compara o dia da confirmação (ou, sem ele, o dia que o fornecedor informou) com o prazo.
 * Ainda não confirmada: compara hoje com o prazo.
 */
export function timingOf(delivery: TimingInput, today: string): Timing {
  if (delivery.status === "not_applicable") return { kind: "none" };
  if (isAccepted(delivery.check)) {
    const doneOn = delivery.checkedOn ?? delivery.deliveredOn;
    if (!delivery.dueDate || !doneOn) return { kind: "none" };
    const late = daysBetween(delivery.dueDate, doneOn);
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
      return `Confirmada com ${plural(timing.days, "dia", "dias")} de atraso`;
    case "delivered_on_time":
      return "Confirmada no prazo";
    case "on_time":
      return timing.daysLeft === 0 ? "Vence hoje" : `Faltam ${plural(timing.daysLeft, "dia", "dias")}`;
    case "no_deadline":
      return "Sem prazo definido";
    default:
      return null;
  }
}

/** Só o atraso do que ainda não foi confirmado pede ação; atraso de entrega já confirmada é histórico. */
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
  const summary: PanelSummary = { total: deliveries.length, applicable: 0, claimed: 0, accepted: 0, toValidate: 0, divergent: 0, overdue: 0, deliveredLate: 0, inContract: 0, rated: 0, average: null };
  let scoreSum = 0;
  for (const delivery of deliveries) {
    if (delivery.status === "not_applicable") continue;
    summary.applicable += 1;
    if (delivery.inContract) summary.inContract += 1;
    if (delivery.status === "delivered") summary.claimed += 1;
    if (isToValidate(delivery)) summary.toValidate += 1;
    if (delivery.divergent) summary.divergent += 1;
    if (isAccepted(delivery.check)) summary.accepted += 1;
    // A nota conta mesmo sem confirmação: a pesquisa por área também avalia o que ainda não foi entregue.
    if (delivery.quality) {
      summary.rated += 1;
      scoreSum += delivery.quality.average;
    }
    if (delivery.timing.kind === "overdue") summary.overdue += 1;
    if (delivery.timing.kind === "delivered_late") summary.deliveredLate += 1;
  }
  if (summary.rated > 0) summary.average = Math.round((scoreSum / summary.rated) * 10) / 10;
  return summary;
}

export const FILTERS: readonly PanelFilter[] = ["all", "divergent", "to_validate", "accepted", "in_progress", "overdue", "unrated"];

export function parseFilter(value: string | undefined): PanelFilter {
  return (FILTERS as readonly string[]).includes(value ?? "") ? (value as PanelFilter) : "all";
}

export function matchesFilter(delivery: DeliveryView, filter: PanelFilter): boolean {
  switch (filter) {
    case "divergent":
      return delivery.divergent;
    case "to_validate":
      return isToValidate(delivery);
    case "accepted":
      return isAccepted(delivery.check);
    case "in_progress":
      return delivery.status === "in_progress";
    case "overdue":
      return delivery.timing.kind === "overdue";
    case "unrated":
      return isAccepted(delivery.check) && delivery.quality === null;
    default:
      return true;
  }
}

export const SCOPES: readonly PanelScope[] = ["all", "contract", "extra"];

/** O recorte pelo contrato no endereço: `?escopo=contrato` ou `?escopo=fora`; o resto é tudo. */
export function parseScope(value: string | undefined): PanelScope {
  if (value === "contrato") return "contract";
  if (value === "fora") return "extra";
  return "all";
}

export function scopeParam(scope: PanelScope): string | null {
  if (scope === "contract") return "contrato";
  if (scope === "extra") return "fora";
  return null;
}

export function matchesScope(delivery: { inContract: boolean }, scope: PanelScope): boolean {
  if (scope === "contract") return delivery.inContract;
  if (scope === "extra") return !delivery.inContract;
  return true;
}

/** O que se grava de uma entrega (quem mudou a situação da instituição o service acrescenta). */
export type DeliveryValues = {
  groupName: string;
  title: string;
  description: string | null;
  inContract: boolean;
  contractRef: string | null;
  status: DeliveryStatus;
  deliveredOn: string | null;
  checkStatus: CheckStatus;
  checkedOn: string | null;
  checkNote: string | null;
  dueDate: string | null;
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
  if (!isStatus(input.status)) return failure("VALIDATION", "Situação do fornecedor inválida.");
  const check = input.check ?? "unvalidated";
  if (!isCheck(check)) return failure("VALIDATION", "Situação da instituição inválida.");
  const checkedOn = optionalDay(input.checkedOn, "Dia da validação");
  if (!checkedOn.success) return checkedOn;
  const dueDate = optionalDay(input.dueDate, "Prazo");
  if (!dueDate.success) return dueDate;
  const deliveredOn = optionalDay(input.deliveredOn, "Dia da entrega");
  if (!deliveredOn.success) return deliveredOn;
  const inContract = input.inContract !== false;
  return ok({
    groupName,
    title,
    description: cleanLongText(input.description, 1000) || null,
    inContract,
    contractRef: inContract ? cleanText(input.contractRef, 200) || null : null,
    status: input.status,
    // O dia que o fornecedor informa só existe para o que ele diz ter entregue.
    deliveredOn: input.status === "delivered" ? deliveredOn.data : null,
    checkStatus: check,
    // Sem validação não tem dia nem observação.
    checkedOn: check === "unvalidated" ? null : checkedOn.data,
    checkNote: check === "unvalidated" ? null : cleanText(input.checkNote, 300) || null,
    dueDate: dueDate.data,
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
  "não iniciado": "not_started",
  "nao iniciado": "not_started",
  nao_iniciado: "not_started",
  not_started: "not_started",
  // nomes antigos (antes das duas situações)
  nao_entregue: "not_started",
  "não entregue": "not_started",
  "nao entregue": "not_started",
  not_delivered: "not_started",
  "não informado": "not_reported",
  "nao informado": "not_reported",
  nao_informado: "not_reported",
  not_reported: "not_reported",
  confirmar: "not_reported",
  "a confirmar": "not_reported",
  unconfirmed: "not_reported",
  nao_aplica: "not_applicable",
  "não se aplica": "not_applicable",
  "nao se aplica": "not_applicable",
  not_applicable: "not_applicable",
};

const CHECK_ALIASES: Record<string, CheckStatus> = {
  ...Object.fromEntries(CHECKS.map((check) => [check, check])),
  ...Object.fromEntries(CHECKS.map((check) => [CHECK_LABEL[check].toLowerCase(), check])),
  "nao entregue": "not_delivered",
  "nao encontrada": "not_found",
  "sem validacao": "unvalidated",
};

export const IMPORT_LIMIT = 500;

function pick(row: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) if (row[key] !== undefined && row[key] !== null) return row[key];
  return undefined;
}

/** Uma linha da importação: a entrega e os protocolos dela. */
export type ImportedDelivery = DeliveryValues & { tickets: Ticket[] };

export function parseImport(text: string): OperationResult<ImportedDelivery[]> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return failure("VALIDATION", "O texto não é um JSON válido.");
  }
  if (!Array.isArray(parsed) || parsed.length === 0) return failure("VALIDATION", "O JSON precisa ser uma lista de entregas.");
  if (parsed.length > IMPORT_LIMIT) return failure("VALIDATION", `A lista passa de ${IMPORT_LIMIT} entregas.`);

  const values: ImportedDelivery[] = [];
  for (const [index, entry] of parsed.entries()) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return failure("VALIDATION", `Item ${index + 1}: não é um objeto.`);
    const row = entry as Record<string, unknown>;
    const rawStatus = pick(row, "status", "situacao");
    const status = typeof rawStatus === "string" ? STATUS_ALIASES[rawStatus.trim().toLowerCase()] : undefined;
    const inContract = pick(row, "inContract", "previstoEmContrato", "contrato");
    const rawCheck = pick(row, "check", "situacaoInstituicao", "validacao");
    const check = typeof rawCheck === "string" ? CHECK_ALIASES[rawCheck.trim().toLowerCase()] : undefined;
    if (rawCheck !== undefined && !check) return failure("VALIDATION", `Item ${index + 1}: situação da instituição desconhecida.`);
    const cleaned = cleanDelivery({
      title: pick(row, "title", "nome"),
      description: pick(row, "description", "descricao", "descrição"),
      groupName: pick(row, "groupName", "grupo"),
      status: status ?? "not_reported",
      check: check ?? "unvalidated",
      checkedOn: pick(row, "checkedOn", "validadoEm"),
      checkNote: pick(row, "checkNote", "obsInstituicao"),
      inContract: inContract === undefined ? true : inContract === true || inContract === "sim",
      contractRef: pick(row, "contractRef", "modulo", "referencia"),
      dueDate: pick(row, "dueDate", "prazo"),
      deliveredOn: pick(row, "deliveredOn", "entregueEm"),
      notes: pick(row, "notes", "obs"),
    });
    if (!cleaned.success) return failure("VALIDATION", `Item ${index + 1}: ${cleaned.error.message}`);
    const tickets = cleanTickets(pick(row, "tickets", "protocolos"));
    if (!tickets.success) return failure("VALIDATION", `Item ${index + 1}: ${tickets.error.message}`);
    values.push({ ...cleaned.data, tickets: tickets.data });
  }
  return ok(values);
}

// ---- importação só de descrições

/** Uma linha da importação de descrições: qual recurso (nome e, se vier, grupo) e o texto novo. */
export type DescriptionEntry = { title: string; groupName: string | null; description: string | null };

export function parseDescriptions(text: string): OperationResult<DescriptionEntry[]> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return failure("VALIDATION", "O texto não é um JSON válido.");
  }
  if (!Array.isArray(parsed) || parsed.length === 0) return failure("VALIDATION", "O JSON precisa ser uma lista de recursos.");
  if (parsed.length > IMPORT_LIMIT) return failure("VALIDATION", `A lista passa de ${IMPORT_LIMIT} recursos.`);

  const entries: DescriptionEntry[] = [];
  for (const [index, entry] of parsed.entries()) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return failure("VALIDATION", `Item ${index + 1}: não é um objeto.`);
    const row = entry as Record<string, unknown>;
    const title = cleanText(pick(row, "title", "nome"), 200);
    if (!title) return failure("VALIDATION", `Item ${index + 1}: falta o nome do recurso.`);
    const groupName = cleanText(pick(row, "groupName", "grupo"), 120) || null;
    const description = cleanLongText(pick(row, "description", "descricao", "descrição"), 1000) || null;
    entries.push({ title, groupName, description });
  }
  return ok(entries);
}

/** Nome comparável: sem diferença de maiúsculas, acentos, espaços ou tipo de traço. */
function sameName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[‐-―]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Acha o recurso de cada linha pelo nome (e pelo grupo, se a linha trouxer). Nome que não existe, ou que existe em
 * mais de um grupo sem a linha dizer qual, vai para `notFound`: nunca cria recurso nem adivinha.
 */
export function matchDescriptions(
  existing: readonly { id: string; title: string; groupName: string }[],
  entries: readonly DescriptionEntry[],
): { updates: { id: string; description: string | null }[]; notFound: string[] } {
  const updates = new Map<string, string | null>();
  const notFound: string[] = [];
  for (const entry of entries) {
    const found = existing.filter(
      (row) => sameName(row.title) === sameName(entry.title) && (entry.groupName === null || sameName(row.groupName) === sameName(entry.groupName)),
    );
    if (found.length === 1) updates.set(found[0].id, entry.description);
    else notFound.push(entry.groupName ? `${entry.groupName} · ${entry.title}` : entry.title);
  }
  return { updates: [...updates].map(([id, description]) => ({ id, description })), notFound };
}
