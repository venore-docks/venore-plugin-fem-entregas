"use client";

import { useState } from "react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Textarea } from "@venore/plugin-sdk/ui";
import { importDeliveriesAction } from "../actions";
import { useRun } from "./use-run";

const EXAMPLE = `[
  {
    "grupo": "Financeiro",
    "nome": "Emissão de boletos",
    "descricao": "Gera e envia o boleto da mensalidade para cada responsável.",
    "contrato": true,
    "referencia": "Cláusula 1.3",
    "situacao": "entregue",
    "prazo": "2026-04-22",
    "entregueEm": "2026-03-10",
    "obs": ""
  }
]`;

// Traz uma lista de entregas de uma vez (JSON colado). Só acrescenta: não apaga nem altera o que já existe.
export function ImportDialog() {
  const { busy, run } = useRun();
  const [open, setOpen] = useState(false);
  const [json, setJson] = useState("");

  function send() {
    run(() => importDeliveriesAction({ json }), {
      onDone: () => {
        setOpen(false);
        setJson("");
      },
      message: "Lista importada.",
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Importar lista</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar lista de entregas</DialogTitle>
          <DialogDescription>
            Cole uma lista em JSON. As entregas são acrescentadas ao painel; as que já existem não mudam. Situações aceitas: entregue, em andamento, não entregue, a confirmar, não se aplica.
          </DialogDescription>
        </DialogHeader>
        <Textarea value={json} onChange={(event) => setJson(event.target.value)} rows={12} spellCheck={false} placeholder={EXAMPLE} aria-label="Lista em JSON" className="font-mono text-xs" />
        <DialogFooter>
          <Button type="button" onClick={send} disabled={busy || !json.trim()}>
            {busy ? "Importando…" : "Importar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
