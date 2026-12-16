"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";

/** Botão pequeno que copia o link da pesquisa de uma entrega (cabe na linha do painel). */
export function CopyLinkButton({ url, label }: { url: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`${label}: copiar o link`}
      className="inline-flex items-center gap-1 rounded-sm text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {copied ? <Check aria-hidden className="size-3" /> : <Link2 aria-hidden className="size-3" />}
      <span aria-live="polite">{copied ? "Link copiado" : "Copiar link da pesquisa"}</span>
    </button>
  );
}
