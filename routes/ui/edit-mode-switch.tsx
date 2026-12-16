"use client";

import { useId } from "react";
import { Switch } from "@venore/plugin-sdk/ui";
import { setEditModeAction } from "../actions";
import { useRun } from "./use-run";

// Switch de quem gerencia: desligado, o painel aparece como para quem só consulta; ligado, aparecem os botões de
// cadastrar, importar, editar e criar pesquisa.
export function EditModeSwitch({ on }: { on: boolean }) {
  const id = useId();
  const { busy, run } = useRun();
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} checked={on} disabled={busy} onCheckedChange={(next) => run(() => setEditModeAction({ on: next }), {})} />
      <label htmlFor={id} className="text-sm text-foreground">
        Modo de edição
      </label>
    </div>
  );
}
