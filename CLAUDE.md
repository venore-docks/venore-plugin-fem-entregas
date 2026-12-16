# Plugin Entregas

Plugin do Venore Docks (`@venore/plugin-fem-entregas`, chave `entregas`). Valem as regras do core
(`../venore-docks/AGENTS.md` e `.claude/rules/`). O que é próprio daqui:

- **Repositório público: nenhum dado de contrato entra aqui.** Nomes de entregas, cláusulas, valores e nome do
  fornecedor ficam só no banco. Exemplos em testes e README são genéricos.
- Camadas: `routes/actions.ts` -> `features/<caso>/handler.ts` (autoriza e valida o formato) -> `service.ts` (regra)
  -> `shared/store.ts` (único ponto de acesso ao banco). Regras puras em `shared/rules/` (com testes ao lado).
- Autorização só no servidor (`shared/access.ts`). Painel: `entregas.ver` ou `entregas.gerenciar`. Responder a uma
  pesquisa: qualquer pessoa logada com o link. Resultado: permissão, ou link depois de publicado.
- O atraso nunca é gravado: `timingOf` em `shared/rules/delivery.ts` calcula na leitura.
- Comentários da pesquisa saem no resultado sem o nome de quem escreveu.
- Migrations só com `scripts\db-generate.ps1`; nunca editar `migrations/meta/_journal.json`.
- Identificadores em inglês; comentários e textos de tela em português.
- Verificar antes de publicar: `powershell -NoProfile -File scripts\verify.ps1`.
