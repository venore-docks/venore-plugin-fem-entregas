# Plugin Entregas

Plugin do Venore Docks (`@venore/plugin-fem-entregas`, chave `entregas`). Valem as regras do core
(`../venore-docks/AGENTS.md` e `.claude/rules/`). O que é próprio daqui:

- **Repositório público: nenhum dado de contrato entra aqui.** Nomes de entregas, cláusulas, valores e nome do
  fornecedor ficam só no banco. Exemplos em testes e README são genéricos.
- Camadas: `routes/actions.ts` -> `features/<caso>/handler.ts` (autoriza e valida o formato) -> `service.ts` (regra)
  -> `shared/store.ts` (único ponto de acesso ao banco). Regras puras em `shared/rules/` (com testes ao lado).
- Autorização só no servidor (`shared/access.ts`). Painel: lista de acesso (tabela `members`, papéis viewer/manager)
  ou superadmin; nunca RBAC nem menu. `/admin/entregas` (permissão `entregas.configurar`) mantém a lista. Responder a
  uma pesquisa: qualquer pessoa logada com o link. Resultado: lista, ou link depois de publicado.
- Seletor de pessoas: `routes/ui/person-picker.tsx`, cópia do mesmo componente do Patrimônio (o SDK não tem um
  compartilhado). Mantenha os dois iguais.
- Modo de edição (`shared/edit-mode.ts`, cookie de 8 h): só preferência de tela para quem gerencia, padrão
  visualização. Não é trava: os handlers continuam exigindo `requireCapability("manage")`.
- Duas situações por entrega: a do fornecedor (coluna `status`) e a da instituição (`check_status`). O atraso nunca é
  gravado: `timingOf` em `shared/rules/delivery.ts` calcula na leitura e só para quando a instituição confirma.
- Nomes das colunas, de um protocolo e o endereço dos protocolos ficam na tabela `settings` (`shared/settings.ts`),
  nunca no código: o nome do fornecedor e o endereço do sistema dele são dados.
- Protocolos (`tickets`): digitados à mão hoje; uma integração futura grava na mesma tabela (chave entrega + número).
- Pesquisa própria de cada entrega (`surveys.delivery_id`): `shared/own-survey.ts` cria ao confirmar e só mexe na
  abertura quando a confirmação MUDA (quem encerrou à mão não vê reabrir). Não se apaga; some com a entrega.
- Responder exige login (`getAccess` no handler e `enter` na página); nunca abrir pesquisa para anônimo.
- Comentários da pesquisa saem no resultado sem o nome de quem escreveu.
- Nas telas a entrega se chama **recurso**; no código continua `delivery`. O fluxo das perguntas da pesquisa
  (`visibleQuestions`, `cleanAnswer`) é puro e roda no navegador e no servidor: quem decide o que é gravado é o
  servidor, que descarta resposta de pergunta que o fluxo não mostra. Nome do fornecedor e do protocolo nas perguntas
  vêm de `labels`, nunca escritos no código.
- Migrations só com `scripts\db-generate.ps1`; nunca editar `migrations/meta/_journal.json`.
- Identificadores em inglês; comentários e textos de tela em português.
- Verificar antes de publicar: `powershell -NoProfile -File scripts\verify.ps1`.
