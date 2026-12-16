import "server-only";
import type { PanelSettings } from "../contracts/types";
import { DEFAULT_SETTINGS } from "./rules/ticket";
import { listSettings, saveSettings } from "./store";

// Os ajustes de /admin/entregas guardados na tabela `settings` (chave e valor), com os padrões quando faltam.

const KEYS = { vendor: "vendor_label", client: "client_label", ticket: "ticket_label", ticketUrl: "ticket_url" } as const;

export async function readSettings(): Promise<PanelSettings> {
  const stored = await listSettings();
  return {
    vendor: stored[KEYS.vendor] || DEFAULT_SETTINGS.vendor,
    client: stored[KEYS.client] || DEFAULT_SETTINGS.client,
    ticket: stored[KEYS.ticket] || DEFAULT_SETTINGS.ticket,
    ticketUrl: stored[KEYS.ticketUrl] || null,
  };
}

export async function writeSettings(values: PanelSettings): Promise<void> {
  await saveSettings({ [KEYS.vendor]: values.vendor, [KEYS.client]: values.client, [KEYS.ticket]: values.ticket, [KEYS.ticketUrl]: values.ticketUrl });
}
