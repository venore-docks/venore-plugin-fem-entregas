"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { EntregasActionResult } from "../actions";

// Executa uma ação do servidor, avisa o resultado e atualiza a tela. O `router.refresh()` roda na mesma transição do
// botão, para ele seguir ocupado até a tela atualizar.
export function useRun() {
  const router = useRouter();
  const [busy, startTransition] = useTransition();

  function run<T>(action: () => Promise<EntregasActionResult<T>>, options: { message?: string; onDone?: (data: T) => void }) {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (options.message) toast.success(options.message);
      options.onDone?.(result.data);
      startTransition(() => router.refresh());
    });
  }

  return { busy, run, router };
}
