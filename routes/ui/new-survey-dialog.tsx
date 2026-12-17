"use client";

import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Input, Textarea, cn } from "@venore/plugin-sdk/ui";
import type { SurveyCandidate, SurveysData } from "../../contracts/types";
import { todayIso } from "../../shared/dates";
import { resultsHref, surveyHref } from "../../shared/links";
import { CheckBadge, StatusBadge } from "../views/shared";
import { createSurveyAction } from "../actions";
import { CHECK, FIELD, LABEL, LABEL_TEXT } from "./fields";
import { useRun } from "./use-run";

type Filter = "all" | "claimed" | "unvalidated" | "never";

const FILTER_LABEL = (vendor: string, client: string): Record<Filter, string> => ({
  all: "Todos",
  claimed: `${vendor} diz entregue`,
  unvalidated: `Sem validação ${client}`,
  never: "Ainda sem pesquisa",
});

function matches(candidate: SurveyCandidate, filter: Filter, query: string): boolean {
  if (query && !`${candidate.title} ${candidate.description ?? ""}`.toLowerCase().includes(query)) return false;
  if (filter === "claimed") return candidate.status === "delivered";
  if (filter === "unvalidated") return candidate.check === "unvalidated";
  if (filter === "never") return candidate.surveyCount === 0;
  return true;
}

function recursos(count: number): string {
  return `${count} ${count === 1 ? "recurso" : "recursos"}`;
}

/** Cerca de 1 minuto por recurso (as perguntas que aparecem dependem das respostas). */
function minutes(count: number): string {
  const value = Math.max(1, count);
  return `cerca de ${value} ${value === 1 ? "minuto" : "minutos"}`;
}

// Nova pesquisa: para quem é, o recado da abertura, o prazo e os recursos que essas pessoas vão avaliar. Busca e
// filtros ajudam a achar o que investigar. Ao criar, o link vai para a área de transferência e abre o resultado.
export function NewSurveyDialog({ data }: { data: SurveysData }) {
  const { candidates, labels } = data;
  const { busy, run, router } = useRun();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [audience, setAudience] = useState("");
  const [message, setMessage] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const filterLabel = FILTER_LABEL(labels.vendor, labels.client);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return candidates.map((group) => ({ name: group.name, deliveries: group.deliveries.filter((candidate) => matches(candidate, filter, needle)) })).filter((group) => group.deliveries.length > 0);
  }, [candidates, filter, query]);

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

  function reset() {
    setTitle("");
    setAudience("");
    setMessage("");
    setDueDate("");
    setQuery("");
    setFilter("all");
    setChosen(new Set());
  }

  function create() {
    run(() => createSurveyAction({ title, audience, message, dueDate: dueDate || null, deliveryIds: [...chosen] }), {
      onDone: async (result) => {
        let copied = false;
        try {
          await navigator.clipboard.writeText(`${window.location.origin}${surveyHref(result.token)}`);
          copied = true;
        } catch {
          copied = false;
        }
        toast.success(copied ? "Pesquisa criada. O link foi copiado." : "Pesquisa criada. Copie o link na tela da pesquisa.");
        setOpen(false);
        reset();
        router.push(resultsHref(result.token));
      },
    });
  }

  const count = chosen.size;
  const withoutDescription = candidates.flatMap((group) => group.deliveries).filter((candidate) => chosen.has(candidate.id) && !candidate.description).length;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={candidates.length === 0}>
          <Plus className="size-4" aria-hidden />
          Nova pesquisa
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[92vh] flex-col gap-0 p-0 sm:max-w-4xl">
        <DialogHeader className="border-b px-6 pt-6 pb-4">
          <DialogTitle>Nova pesquisa</DialogTitle>
          <DialogDescription>Escolha quem vai responder e quais recursos essas pessoas devem avaliar. O mesmo recurso pode estar em várias pesquisas.</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 flex-1 gap-6 overflow-y-auto px-6 py-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="space-y-4">
            <label className={LABEL}>
              <span className={LABEL_TEXT}>Nome da pesquisa</span>
              <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Ex.: Secretaria – matrícula" />
            </label>
            <label className={LABEL}>
              <span className={LABEL_TEXT}>Quem responde</span>
              <Input value={audience} onChange={(event) => setAudience(event.target.value)} maxLength={160} placeholder="Ex.: Equipe da secretaria" />
            </label>
            <label className={LABEL}>
              <span className={LABEL_TEXT}>
                Recado para quem responde <span className="text-xs">(aparece na abertura)</span>
              </span>
              <Textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="Ex.: Queremos saber se o que foi entregue já funciona no dia a dia. Responda só sobre o que você conhece."
              />
            </label>
            <label className={LABEL}>
              <span className={LABEL_TEXT}>
                Responder até <span className="text-xs">(opcional)</span>
              </span>
              <input type="date" className={cn(FIELD, "w-44")} value={dueDate} min={todayIso()} onChange={(event) => setDueDate(event.target.value)} />
            </label>
            <div className="space-y-1 rounded-lg border bg-muted/40 p-3 text-sm">
              <p className="text-xs font-medium text-foreground">Como vai aparecer</p>
              <p className="text-foreground">
                {recursos(count)} · {minutes(count)}
              </p>
              <p className="text-xs text-muted-foreground">Cada pessoa responde uma vez e pode ajustar enquanto a pesquisa estiver aberta. O resultado sai sem o nome de quem respondeu.</p>
            </div>
            {withoutDescription > 0 && (
              <p className="rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-xs text-foreground">
                {withoutDescription === 1 ? "1 recurso escolhido está" : `${withoutDescription} recursos escolhidos estão`} sem o “Para que serve”. Quem responde
                não vai saber para que ele serve: preencha no Editar do recurso, ou importe as descrições em “Importar lista”.
              </p>
            )}
          </div>

          <div className="min-w-0 space-y-3">
            <div className="relative">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar recurso pelo nome ou pela descrição" aria-label="Buscar recurso" className="pl-9" />
            </div>
            <div role="group" aria-label="Filtrar recursos" className="flex flex-wrap gap-1.5">
              {(Object.keys(filterLabel) as Filter[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                  className={cn(
                    "h-8 rounded-full border px-3 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    filter === key ? "border-primary bg-primary text-primary-foreground" : "bg-background text-foreground hover:bg-muted",
                  )}
                >
                  {filterLabel[key]}
                </button>
              ))}
            </div>
            {visible.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Nenhum recurso com esse filtro.</p>
            ) : (
              <div className="space-y-4">
                {visible.map((group) => {
                  const ids = group.deliveries.map((candidate) => candidate.id);
                  const all = ids.every((id) => chosen.has(id));
                  return (
                    <fieldset key={group.name} className="space-y-2">
                      <legend className="sr-only">{group.name}</legend>
                      <label className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        <input type="checkbox" className={CHECK} checked={all} onChange={(event) => toggle(ids, event.target.checked)} aria-label={`Marcar todos de ${group.name}`} />
                        {group.name}
                      </label>
                      <div className="divide-y overflow-hidden rounded-lg border bg-card">
                        {group.deliveries.map((candidate) => (
                          <label key={candidate.id} className={cn("flex cursor-pointer items-start gap-3 px-3 py-2.5 transition-colors hover:bg-muted/60", chosen.has(candidate.id) && "bg-muted/60")}>
                            <input type="checkbox" className={cn(CHECK, "mt-0.5")} checked={chosen.has(candidate.id)} onChange={(event) => toggle([candidate.id], event.target.checked)} />
                            <span className="min-w-0 space-y-1">
                              <span className="block text-sm font-medium break-words text-foreground">{candidate.title}</span>
                              {candidate.description ? (
                                <span className="line-clamp-2 block text-xs text-muted-foreground">{candidate.description}</span>
                              ) : (
                                <span className="block text-xs text-warning">sem descrição</span>
                              )}
                              <span className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <StatusBadge status={candidate.status} prefix={labels.vendor} />
                                <CheckBadge check={candidate.check} prefix={labels.client} />
                                <span className="text-xs text-muted-foreground">
                                  {candidate.surveyCount === 0 ? "ainda sem pesquisa" : candidate.surveyCount === 1 ? "já em 1 pesquisa" : `já em ${candidate.surveyCount} pesquisas`}
                                </span>
                              </span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <DialogFooter className="items-center gap-2 border-t px-6 py-4 sm:justify-between">
          <span className="text-xs text-muted-foreground">{count === 0 ? "Nenhum recurso escolhido" : `${recursos(count)} ${count === 1 ? "escolhido" : "escolhidos"}`}</span>
          <span className="flex gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={create} disabled={busy || !title.trim() || count === 0}>
              {busy ? "Criando…" : "Criar e copiar o link"}
            </Button>
          </span>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
