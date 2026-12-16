"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Input } from "@venore/plugin-sdk/ui";
import type { SurveysData } from "../../contracts/types";
import { resultsHref } from "../../shared/links";
import { CHECK_LABEL } from "../../shared/rules/delivery";
import { createSurveyAction } from "../actions";
import { CHECK, LABEL, LABEL_TEXT } from "./fields";
import { useRun } from "./use-run";

// Nova pesquisa: um nome (a área que vai responder) e as entregas que entram. Marcar o grupo marca todas as dele.
// Depois de criar, abre a tela da pesquisa, onde está o link para enviar.
export function NewSurveyDialog({ candidates }: { candidates: SurveysData["candidates"] }) {
  const { busy, run, router } = useRun();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());

  function toggle(ids: string[], on: boolean) {
    setChosen((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  function create() {
    run(() => createSurveyAction({ title, deliveryIds: [...chosen] }), {
      message: "Pesquisa criada.",
      onDone: (data) => {
        setOpen(false);
        setTitle("");
        setChosen(new Set());
        router.push(resultsHref(data.token));
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={candidates.length === 0}>
          <Plus className="size-4" aria-hidden />
          Nova pesquisa
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova pesquisa</DialogTitle>
          <DialogDescription>Escolha as entregas que uma área vai avaliar, entregues ou não. Ao lado de cada uma, a situação na validação da instituição.</DialogDescription>
        </DialogHeader>
        <label className={LABEL}>
          <span className={LABEL_TEXT}>Nome da pesquisa</span>
          <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Ex.: Financeiro" />
        </label>
        <div className="space-y-4">
          {candidates.map((group) => {
            const ids = group.deliveries.map((delivery) => delivery.id);
            const all = ids.every((id) => chosen.has(id));
            return (
              <fieldset key={group.name} className="space-y-2">
                <legend className="sr-only">{group.name}</legend>
                <label className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <input type="checkbox" className={CHECK} checked={all} onChange={(event) => toggle(ids, event.target.checked)} />
                  {group.name}
                </label>
                <div className="space-y-1.5 pl-6">
                  {group.deliveries.map((delivery) => (
                    <label key={delivery.id} className="flex items-start gap-2 text-sm text-foreground">
                      <input type="checkbox" className={`${CHECK} mt-0.5`} checked={chosen.has(delivery.id)} onChange={(event) => toggle([delivery.id], event.target.checked)} />
                      <span className="min-w-0 break-words">
                        {delivery.title} <span className="text-xs whitespace-nowrap text-muted-foreground">· {CHECK_LABEL[delivery.check]}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          })}
        </div>
        <DialogFooter>
          <Button type="button" onClick={create} disabled={busy || !title.trim() || chosen.size === 0}>
            {busy ? "Criando…" : chosen.size === 0 ? "Criar pesquisa" : `Criar com ${chosen.size} ${chosen.size === 1 ? "entrega" : "entregas"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
