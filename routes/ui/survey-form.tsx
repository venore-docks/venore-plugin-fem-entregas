"use client";

import { useId, useState } from "react";
import { Button, Textarea, cn } from "@venore/plugin-sdk/ui";
import type { SurveyForm } from "../../contracts/types";
import { SCORES, SCORE_MAX, scoreLabel } from "../../shared/rules/survey";
import { answerSurveyAction } from "../actions";
import { useRun } from "./use-run";

type Draft = Record<string, { score: number | null; comment: string }>;

// O formulário da pesquisa: por entrega, uma nota de 1 a 10 e um texto livre, sem limite de tamanho. Os dois são
// opcionais: dá para só dar nota, só escrever, ou nenhum dos dois (entrega que a pessoa não usa). Enviar de novo
// substitui a resposta anterior.
export function SurveyFormView({ form }: { form: SurveyForm }) {
  const { busy, run } = useRun();
  const baseId = useId();
  const [draft, setDraft] = useState<Draft>(() => Object.fromEntries(form.items.map((item) => [item.deliveryId, { score: item.score, comment: item.comment }])));
  const answered = form.items.filter((item) => draft[item.deliveryId].score !== null || draft[item.deliveryId].comment.trim() !== "").length;

  function set(deliveryId: string, patch: Partial<Draft[string]>) {
    setDraft((current) => ({ ...current, [deliveryId]: { ...current[deliveryId], ...patch } }));
  }

  function send() {
    run(() => answerSurveyAction({ token: form.token, answers: form.items.map((item) => ({ deliveryId: item.deliveryId, score: draft[item.deliveryId].score, comment: draft[item.deliveryId].comment })) }), {
      message: form.answered ? "Respostas atualizadas. Obrigado!" : "Respostas enviadas. Obrigado!",
    });
  }

  return (
    <div className="space-y-4">
      <ul className="divide-y overflow-hidden rounded-lg border bg-card">
        {form.items.map((item, position) => {
          const current = draft[item.deliveryId];
          const textId = `${baseId}-texto-${position}`;
          return (
            <li key={item.deliveryId} className="space-y-3 px-4 py-4">
              <div className="space-y-0.5">
                <p className="text-sm font-medium break-words text-foreground">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.groupName}</p>
              </div>
              <div className="space-y-2">
                <div role="radiogroup" aria-label={`Nota para ${item.title}`} className="flex flex-wrap gap-1.5">
                  {SCORES.map((score) => (
                    <button
                      key={score}
                      type="button"
                      role="radio"
                      aria-checked={current.score === score}
                      title={scoreLabel(score)}
                      onClick={() => set(item.deliveryId, { score })}
                      className={cn(
                        "flex h-10 min-w-10 items-center justify-center rounded-md border px-2 text-sm tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        current.score === score ? "border-primary bg-primary font-medium text-primary-foreground" : "bg-background text-foreground hover:bg-muted",
                      )}
                    >
                      {score}
                    </button>
                  ))}
                </div>
                <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                  {current.score === null ? `1 = péssima, ${SCORE_MAX} = ótima` : `${current.score}: ${scoreLabel(current.score)}`}
                  {current.score !== null && (
                    <button type="button" onClick={() => set(item.deliveryId, { score: null })} className="rounded-sm text-xs underline underline-offset-2 hover:text-foreground">
                      Tirar a nota
                    </button>
                  )}
                </p>
              </div>
              <div className="space-y-1.5">
                <label htmlFor={textId} className="block text-sm text-muted-foreground">
                  O que você tem a dizer sobre esta entrega (opcional)
                </label>
                <Textarea
                  id={textId}
                  value={current.comment}
                  onChange={(event) => set(item.deliveryId, { comment: event.target.value })}
                  rows={3}
                  placeholder="O que funciona bem, o que falta, o que atrapalha o dia a dia. Escreva à vontade."
                  className="min-h-20"
                />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {answered} de {form.items.length} respondidas. Deixe em branco o que você não usa.
        </p>
        <Button type="button" onClick={send} disabled={busy || answered === 0}>
          {busy ? "Enviando…" : form.answered ? "Atualizar respostas" : "Enviar respostas"}
        </Button>
      </div>
    </div>
  );
}
