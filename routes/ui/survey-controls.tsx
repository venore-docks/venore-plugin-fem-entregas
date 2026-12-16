"use client";

import { useState } from "react";
import { Button } from "@venore/plugin-sdk/ui";
import { SURVEYS } from "../../shared/links";
import { removeSurveyAction, setSurveyOpenAction, setSurveyPublishedAction } from "../actions";
import { useRun } from "./use-run";

// O que quem gerencia faz com uma pesquisa: publicar o resultado (quem tem o link passa a ver), encerrar ou reabrir
// as respostas, e apagar. Apagar leva as respostas junto, por isso pede um segundo clique. A pesquisa própria de uma
// entrega não se apaga (some só com a entrega): só encerra.
export function SurveyControls({ surveyId, open, published, own }: { surveyId: string; open: boolean; published: boolean; own: boolean }) {
  const { busy, run, router } = useRun();
  const [confirmRemove, setConfirmRemove] = useState(false);

  function remove() {
    if (!confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    run(() => removeSurveyAction({ id: surveyId }), { message: "Pesquisa apagada.", onDone: () => router.push(SURVEYS) });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {published ? (
          <Button variant="outline" disabled={busy} onClick={() => run(() => setSurveyPublishedAction({ id: surveyId, published: false }), { message: "Resultado despublicado." })}>
            Despublicar resultado
          </Button>
        ) : (
          <Button disabled={busy} onClick={() => run(() => setSurveyPublishedAction({ id: surveyId, published: true }), { message: "Resultado publicado." })}>
            Publicar resultado
          </Button>
        )}
        <Button variant="outline" disabled={busy} onClick={() => run(() => setSurveyOpenAction({ id: surveyId, open: !open }), { message: open ? "Pesquisa encerrada." : "Pesquisa reaberta." })}>
          {open ? "Encerrar respostas" : "Reabrir respostas"}
        </Button>
        {!own && (
          <Button variant="ghost" className="text-destructive hover:text-destructive" disabled={busy} onClick={remove}>
            {confirmRemove ? "Apagar mesmo? As respostas vão junto" : "Apagar pesquisa"}
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {published ? "Quem tem o link da pesquisa vê este resultado." : "Só quem tem acesso ao painel vê este resultado. Ao publicar, quem tem o link da pesquisa também passa a ver."}
      </p>
    </div>
  );
}
