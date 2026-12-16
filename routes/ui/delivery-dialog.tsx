"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Input, Textarea } from "@venore/plugin-sdk/ui";
import type { DeliveryStatus, DeliveryView } from "../../contracts/types";
import { STATUSES, STATUS_LABEL } from "../../shared/rules/delivery";
import { removeDeliveryAction, saveDeliveryAction } from "../actions";
import { CHECK, FIELD, LABEL, LABEL_TEXT } from "./fields";
import { useRun } from "./use-run";

// Cadastro de uma entrega: nova (botão da página) ou existente (botão "Editar" da linha). Apagar leva junto as notas
// que a entrega recebeu, por isso pede um segundo clique.
export function DeliveryDialog({ delivery, groupNames }: { delivery?: DeliveryView; groupNames: string[] }) {
  const { busy, run } = useRun();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<DeliveryStatus>(delivery?.status ?? "unconfirmed");
  const [inContract, setInContract] = useState(delivery?.inContract ?? true);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const listId = `entregas-grupos-${delivery?.id ?? "novo"}`;

  function change(next: boolean) {
    setOpen(next);
    if (next) {
      setStatus(delivery?.status ?? "unconfirmed");
      setInContract(delivery?.inContract ?? true);
      setConfirmRemove(false);
    }
  }

  function save(form: FormData) {
    const text = (name: string) => String(form.get(name) ?? "");
    run(
      () =>
        saveDeliveryAction({
          id: delivery?.id,
          title: text("title"),
          groupName: text("groupName"),
          inContract,
          contractRef: text("contractRef"),
          status,
          dueDate: text("dueDate") || null,
          deliveredOn: text("deliveredOn") || null,
          notes: text("notes"),
        }),
      { message: delivery ? "Entrega atualizada." : "Entrega cadastrada.", onDone: () => setOpen(false) },
    );
  }

  function remove() {
    if (!delivery) return;
    if (!confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    run(() => removeDeliveryAction({ id: delivery.id }), { message: "Entrega apagada.", onDone: () => setOpen(false) });
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        {delivery ? (
          <Button variant="ghost" size="sm" className="shrink-0" aria-label={`Editar ${delivery.title}`}>
            Editar
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" aria-hidden />
            Nova entrega
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form action={save} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{delivery ? "Editar entrega" : "Nova entrega"}</DialogTitle>
            <DialogDescription>O atraso é calculado sozinho, a partir do prazo e do dia da entrega.</DialogDescription>
          </DialogHeader>

          <label className={LABEL}>
            <span className={LABEL_TEXT}>Nome</span>
            <Input name="title" required maxLength={200} defaultValue={delivery?.title} />
          </label>
          <label className={LABEL}>
            <span className={LABEL_TEXT}>Grupo</span>
            <Input name="groupName" required maxLength={80} list={listId} defaultValue={delivery?.groupName} placeholder="Ex.: Financeiro" />
            <datalist id={listId}>
              {groupNames.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </label>

          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" className={CHECK} checked={inContract} onChange={(event) => setInContract(event.target.checked)} />
            Prevista em contrato
          </label>
          {inContract && (
            <label className={LABEL}>
              <span className={LABEL_TEXT}>Onde no contrato (cláusula, anexo ou módulo)</span>
              <Input name="contractRef" maxLength={200} defaultValue={delivery?.contractRef ?? ""} />
            </label>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <label className={LABEL}>
              <span className={LABEL_TEXT}>Situação</span>
              <select className={FIELD} value={status} onChange={(event) => setStatus(event.target.value as DeliveryStatus)}>
                {STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {STATUS_LABEL[value]}
                  </option>
                ))}
              </select>
            </label>
            <label className={LABEL}>
              <span className={LABEL_TEXT}>Prazo</span>
              <input type="date" name="dueDate" className={FIELD} defaultValue={delivery?.dueDate ?? ""} />
            </label>
            {status === "delivered" && (
              <label className={LABEL}>
                <span className={LABEL_TEXT}>Entregue em</span>
                <input type="date" name="deliveredOn" className={FIELD} defaultValue={delivery?.deliveredOn ?? ""} />
              </label>
            )}
          </div>

          <label className={LABEL}>
            <span className={LABEL_TEXT}>Observação</span>
            <Textarea name="notes" rows={3} maxLength={2000} defaultValue={delivery?.notes ?? ""} />
          </label>

          <DialogFooter className="gap-2 sm:justify-between">
            {delivery ? (
              <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={remove} disabled={busy}>
                {confirmRemove ? "Apagar mesmo? As notas vão junto" : "Apagar"}
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={busy}>
              {busy ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
