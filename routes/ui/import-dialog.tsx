"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Textarea, cn } from "@venore/plugin-sdk/ui";
import { importDeliveriesAction, importDescriptionsAction } from "../actions";
import { useRun } from "./use-run";

const NEW_EXAMPLE = `[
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

const DESCRIPTION_EXAMPLE = `[
  {
    "grupo": "Financeiro",
    "nome": "Emissão de boletos",
    "descricao": "Gera e envia o boleto da mensalidade para cada responsável."
  }
]`;

type Mode = "new" | "descriptions";

const MODES: { value: Mode; label: string; help: string }[] = [
  {
    value: "new",
    label: "Recursos novos",
    help: "Os recursos da lista são acrescentados ao painel; os que já existem não mudam. Situações aceitas: entregue, em andamento, não entregue, a confirmar, não se aplica.",
  },
  {
    value: "descriptions",
    label: "Só o “Para que serve”",
    help: "Preenche a descrição de recursos que já existem, achando cada um pelo nome (o grupo é opcional e desempata nomes repetidos). Nada é criado e o resto do recurso não muda.",
  },
];

// Traz uma lista de recursos de uma vez (JSON colado): recursos novos, ou só as descrições dos que já existem.
export function ImportDialog() {
  const { busy, run } = useRun();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("new");
  const [json, setJson] = useState("");

  function close() {
    setOpen(false);
    setJson("");
  }

  function send() {
    if (mode === "new") {
      run(() => importDeliveriesAction({ json }), { onDone: close, message: "Lista importada." });
      return;
    }
    run(() => importDescriptionsAction({ json }), {
      onDone: ({ updated, notFound }) => {
        const done = updated === 1 ? "1 descrição gravada." : `${updated} descrições gravadas.`;
        if (notFound.length === 0) {
          toast.success(done);
          close();
          return;
        }
        // Fica aberto, para quem importou corrigir os nomes que não bateram.
        toast.warning(`${done} Não achei: ${notFound.join("; ")}.`, { duration: 15000 });
      },
    });
  }

  const current = MODES.find((entry) => entry.value === mode) ?? MODES[0];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Importar lista</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar lista de recursos</DialogTitle>
          <DialogDescription>Cole uma lista em JSON.</DialogDescription>
        </DialogHeader>
        <div role="radiogroup" aria-label="O que importar" className="grid gap-2 sm:grid-cols-2">
          {MODES.map((entry) => (
            <button
              key={entry.value}
              type="button"
              role="radio"
              aria-checked={mode === entry.value}
              onClick={() => setMode(entry.value)}
              className={cn(
                "rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors",
                mode === entry.value ? "border-primary bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {entry.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{current.help}</p>
        <Textarea
          value={json}
          onChange={(event) => setJson(event.target.value)}
          rows={12}
          spellCheck={false}
          placeholder={mode === "new" ? NEW_EXAMPLE : DESCRIPTION_EXAMPLE}
          aria-label="Lista em JSON"
          className="font-mono text-xs"
        />
        <DialogFooter>
          <Button type="button" onClick={send} disabled={busy || !json.trim()}>
            {busy ? "Importando…" : mode === "new" ? "Importar recursos" : "Gravar descrições"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
