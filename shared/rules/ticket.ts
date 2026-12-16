import type { OperationResult } from "@venore/plugin-sdk";
import type { Labels, PanelSettings, Ticket, TicketStatus, TicketView } from "../../contracts/types";
import { failure, ok } from "../results";
import { cleanText } from "./text";

// Protocolos (chamados) do sistema do fornecedor ligados a uma entrega, e os ajustes de /admin/entregas. Puro.

export const TICKET_STATUSES: readonly TicketStatus[] = ["open", "in_progress", "waiting", "resolved", "cancelled"];

export const TICKET_LABEL: Record<TicketStatus, string> = {
  open: "Aberto",
  in_progress: "Em atendimento",
  waiting: "Aguardando retorno",
  resolved: "Resolvido",
  cancelled: "Cancelado",
};

export function isTicketStatus(value: unknown): value is TicketStatus {
  return typeof value === "string" && (TICKET_STATUSES as readonly string[]).includes(value);
}

/** Protocolo que ainda pede acompanhamento. */
export function isTicketOpen(status: TicketStatus): boolean {
  return status === "open" || status === "in_progress" || status === "waiting";
}

/** Os que pedem acompanhamento primeiro; dentro de cada parte, a ordem em que foram cadastrados. */
export function sortTickets<T extends { status: TicketStatus }>(tickets: readonly T[]): T[] {
  return [...tickets.filter((ticket) => isTicketOpen(ticket.status)), ...tickets.filter((ticket) => !isTicketOpen(ticket.status))];
}

export const TICKET_LIMIT = 30;

const STATUS_ALIASES: Record<string, TicketStatus> = {
  ...Object.fromEntries(TICKET_STATUSES.map((status) => [status, status])),
  ...Object.fromEntries(TICKET_STATUSES.map((status) => [TICKET_LABEL[status].toLowerCase(), status])),
  aberto: "open",
  atendimento: "in_progress",
  aguardando: "waiting",
  resolvido: "resolved",
  concluido: "resolved",
  "concluído": "resolved",
  encerrado: "resolved",
  cancelado: "cancelled",
};

/**
 * Confere a lista de protocolos de uma entrega. Aceita objetos ({ number|numero, status|situacao }) ou só o número
 * (fica "Aberto"). Linha sem número é ignorada; número repetido derruba (é a chave).
 */
export function cleanTickets(input: unknown): OperationResult<Ticket[]> {
  if (input === undefined || input === null) return ok([]);
  if (!Array.isArray(input)) return failure("VALIDATION", "Lista de protocolos inválida.");
  const result: Ticket[] = [];
  const seen = new Set<string>();
  for (const entry of input) {
    const raw: Record<string, unknown> = typeof entry === "object" && entry !== null ? (entry as Record<string, unknown>) : { number: entry };
    const rawNumber = raw.number ?? raw.numero;
    const number = cleanText(typeof rawNumber === "number" ? String(rawNumber) : rawNumber, 40)
      .replace(/^#/, "")
      .trim();
    if (!number) continue;
    const rawStatus = raw.status ?? raw.situacao;
    const status = rawStatus === undefined || rawStatus === "" ? "open" : typeof rawStatus === "string" ? STATUS_ALIASES[rawStatus.trim().toLowerCase()] : undefined;
    if (!status) return failure("VALIDATION", `Situação desconhecida no protocolo ${number}.`);
    if (seen.has(number.toLowerCase())) return failure("VALIDATION", `O protocolo ${number} aparece duas vezes.`);
    seen.add(number.toLowerCase());
    result.push({ number, status });
  }
  if (result.length > TICKET_LIMIT) return failure("VALIDATION", `Uma entrega pode ter até ${TICKET_LIMIT} protocolos.`);
  return ok(result);
}

const NUMBER_MARK = "{numero}";

/** O link de um protocolo: o endereço configurado com o número no lugar de {numero}; sem endereço, sem link. */
export function ticketUrl(template: string | null, number: string): string | null {
  return template ? template.split(NUMBER_MARK).join(encodeURIComponent(number)) : null;
}

export function toTicketViews(list: readonly Ticket[], template: string | null): TicketView[] {
  return list.map((ticket) => ({ ...ticket, url: ticketUrl(template, ticket.number) }));
}

export const DEFAULT_SETTINGS: PanelSettings = { vendor: "Fornecedor", client: "FEM", ticket: "Protocolo", ticketUrl: null };

/** Confere os ajustes vindos de /admin/entregas. O endereço é opcional, mas se vier precisa ser http(s) e ter {numero}. */
export function cleanSettings(input: Record<string, unknown>): OperationResult<PanelSettings> {
  const labels: Labels = { vendor: cleanText(input.vendor, 40), client: cleanText(input.client, 40), ticket: cleanText(input.ticket, 40) };
  if (!labels.vendor || !labels.client || !labels.ticket) return failure("VALIDATION", "Dê um nome curto para cada coluna e para o protocolo.");
  const url = cleanText(input.ticketUrl, 500);
  if (!url) return ok({ ...labels, ticketUrl: null });
  let parsed: URL;
  try {
    parsed = new URL(url.split(NUMBER_MARK).join("0"));
  } catch {
    return failure("VALIDATION", "O endereço do protocolo não é um endereço válido.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return failure("VALIDATION", "O endereço do protocolo precisa começar com https://.");
  if (!url.includes(NUMBER_MARK)) return failure("VALIDATION", `Ponha ${NUMBER_MARK} no endereço, no lugar do número do protocolo.`);
  return ok({ ...labels, ticketUrl: url });
}
