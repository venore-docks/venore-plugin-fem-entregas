"use client";

import { Button, Input } from "@venore/plugin-sdk/ui";
import type { PanelSettings } from "../../contracts/types";
import { saveSettingsAction } from "../actions";
import { LABEL, LABEL_TEXT } from "./fields";
import { useRun } from "./use-run";

// Nomes que aparecem no painel e o endereço dos protocolos. Ficam no banco (o repositório do plugin é público).
export function SettingsForm({ settings }: { settings: PanelSettings }) {
  const { busy, run } = useRun();

  function save(form: FormData) {
    const text = (name: string) => String(form.get(name) ?? "");
    run(() => saveSettingsAction({ vendor: text("vendor"), client: text("client"), ticket: text("ticket"), ticketUrl: text("ticketUrl") || null }), { message: "Ajustes gravados." });
  }

  return (
    <form action={save} className="space-y-4 rounded-lg border bg-card p-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className={LABEL}>
          <span className={LABEL_TEXT}>Coluna do fornecedor</span>
          <Input name="vendor" required maxLength={40} defaultValue={settings.vendor} />
        </label>
        <label className={LABEL}>
          <span className={LABEL_TEXT}>Coluna da instituição</span>
          <Input name="client" required maxLength={40} defaultValue={settings.client} />
        </label>
        <label className={LABEL}>
          <span className={LABEL_TEXT}>Nome de um protocolo</span>
          <Input name="ticket" required maxLength={40} defaultValue={settings.ticket} />
        </label>
      </div>
      <label className={LABEL}>
        <span className={LABEL_TEXT}>Endereço de um protocolo (opcional)</span>
        <Input name="ticketUrl" type="url" maxLength={500} defaultValue={settings.ticketUrl ?? ""} placeholder="https://sistema.exemplo/protocolo/{numero}" />
        <span className="block text-xs text-muted-foreground">Ponha {"{numero}"} onde entra o número. Com o endereço, cada protocolo vira um link no painel; sem ele, aparece só o número.</span>
      </label>
      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>
          {busy ? "Gravando…" : "Gravar ajustes"}
        </Button>
      </div>
    </form>
  );
}
