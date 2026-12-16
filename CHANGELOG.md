# Changelog

## 0.4.0

- Pesquisa com nota de 1 a 10 (era de 1 a 5). As notas já dadas viram o dobro, para não misturar escalas.
- Texto livre por entrega sempre visível e sem limite de tamanho. Nota e texto são opcionais: dá para só escrever.
- Média e "Boa / Regular / Ruim" na escala de 10 (Boa a partir de 8, Regular a partir de 6).

## 0.3.0

- Modo de visualização e modo de edição. Quem consulta só vê. Quem gerencia abre em visualização e liga o
  "Modo de edição" para cadastrar, importar, editar, criar pesquisas e publicar resultados (vale por 8 horas).

## 0.2.0

- Acesso ao painel pela lista de `/admin/entregas` (papéis Consulta e Gerencia), conferida no servidor em toda tela e
  ação. Sai a dependência de permissão do RBAC para ver o painel.
- Permissões `entregas.ver` e `entregas.gerenciar` substituídas por `entregas.configurar` (só para `/admin/entregas`).
- Item "Entregas" no menu do admin, grupo Plugins.
- Seletor de pessoas igual ao das outras telas do portal.

## 0.1.0

- Painel de entregas por grupo: previsão em contrato, situação, prazo, atraso calculado e nota de qualidade.
- Resumo e filtros (entregues, em andamento, pendentes, atrasadas, sem avaliação).
- Cadastro e importação em lote (JSON) das entregas.
- Pesquisas de qualidade por link, respondidas com a conta do portal (uma resposta por pessoa, editável).
- Resultado da pesquisa com publicação para quem tem o link.
