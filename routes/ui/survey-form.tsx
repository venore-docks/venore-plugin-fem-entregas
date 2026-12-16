"use client";

import { useState } from "react";
import { Button, Textarea, cn } from "@venore/plugin-sdk/ui";
import type { SurveyForm } from "../../contracts/types";
import { SCORES, SCORE_LABEL } from "../../shared/rules/survey";
import { answerSurveyAction } from "../actions";
import { useRun } from "./use-run";

type Draft = Record<string, { score: number | null; comment: string }>;

// O formulário da pesquisa: uma nota de 1 a 5 por entrega e um comentário opcional. Entrega que a pessoa não usa
// fica sem nota. Enviar de novo substitui a resposta anterior.
export function SurveyFormView({ form }: { form: SurveyForm }) {
  const { busy, run } = useRun();
  const [draft, setDraft] = useState<Draft>(() => Object.fromEntries(form.items.map((item) => [item.deliveryId, { score: item.score, comment: item.comment }])));
  const rated = form.items.filter((item) => draft[item.deliveryId]?.score != null).length;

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
        {form.items.map((item) => {
          const current = draft[item.deliveryId];
          return (
            <li key={item.deliveryId} className="space-y-3 px-4 py-4">
              <div className="space-y-0.5">
                <p className="text-sm font-medium break-words text-foreground">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.groupName}</p>
              </div>
              <div role="radiogroup" aria-label={`Nota para ${item.title}`} className="flex flex-wrap items-center gap-2">
                {SCORES.map((score) => (
                  <button
                    key={score}
                    type="button"
                    role="radio"
                    aria-checked={current.score === score}
                    title={SCORE_LABEL[score]}
                    onClick={() => set(item.deliveryId, { score })}
                    className={cn(
                      "flex h-11 min-w-11 items-center justify-center rounded-md border px-3 text-sm tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      current.score === score ? "border-primary bg-primary font-medium text-primary-foreground" : "bg-background text-foreground hover:bg-muted",
                    )}
                  >
                    {score}
                  </button>
                ))}
                <span className="text-sm text-muted-foreground">{current.score === null ? "1 = péssima, 5 = ótima" : SCORE_LABEL[current.score]}</span>
                {current.score !== null && (
                  <button type="button" onClick={() => set(item.deliveryId, { score: null })} className="rounded-sm text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">
                    Não uso / tirar nota
                  </button>
                )}
              </div>
              {current.score !== null && (
                <Textarea
                  value={current.comment}
                  onChange={(event) => set(item.deliveryId, { comment: event.target.value })}
                  rows={2}
                  maxLength={1000}
                  placeholder="Comentário (opcional): o que funciona bem, o que falta"
                  aria-label={`Comentário sobre ${item.title}`}
                />
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {rated} de {form.items.length} com nota. Deixe sem nota o que você não usa.
        </p>
        <Button type="button" onClick={send} disabled={busy || rated === 0}>
          {busy ? "Enviando…" : form.answered ? "Atualizar respostas" : "Enviar respostas"}
        </Button>
      </div>
    </div>
  );
}
