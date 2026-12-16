"use client";

import { createContext, useContext, useId, useState } from "react";

// Linha que abre um detalhe embaixo (o totalizador da pesquisa). O botão fica dentro da linha, em qualquer coluna:
// a linha guarda o aberto/fechado e o botão lê pelo contexto.

const RowContext = createContext<{ open: boolean; toggle: () => void; detailId: string } | null>(null);

export function ExpandableRow({ main, detail }: { main: React.ReactNode; detail: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const detailId = useId();
  return (
    <RowContext.Provider value={{ open, toggle: () => setOpen((current) => !current), detailId }}>
      {main}
      <div id={detailId} hidden={!open} className="border-t border-dashed bg-muted/30 px-4 py-4">
        {open && detail}
      </div>
    </RowContext.Provider>
  );
}

export function ExpandToggle({ label, openLabel }: { label: string; openLabel: string }) {
  const row = useContext(RowContext);
  if (!row) return null;
  return (
    <button
      type="button"
      aria-expanded={row.open}
      aria-controls={row.detailId}
      onClick={row.toggle}
      className="rounded-sm text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {row.open ? openLabel : label}
    </button>
  );
}
