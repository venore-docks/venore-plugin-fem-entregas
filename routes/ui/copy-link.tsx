"use client";

import { useState } from "react";
import { Button, Input } from "@venore/plugin-sdk/ui";

/** O link da pesquisa, com botão de copiar. O envio é feito por fora (o portal não manda e-mail). */
export function CopyLink({ url }: { url: string }) {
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
    <div className="flex flex-col gap-2 sm:flex-row">
      <Input readOnly value={url} aria-label="Link da pesquisa" onFocus={(event) => event.currentTarget.select()} className="min-w-0 flex-1" />
      <Button type="button" variant="outline" onClick={copy} className="shrink-0">
        {copied ? "Link copiado" : "Copiar link"}
      </Button>
    </div>
  );
}
