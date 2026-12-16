-- Reversao manual de 0001_access_list (o drizzle nao tem migration de volta). Rodar a mao e apagar a linha da 0001 em
-- entregas_migrations.__drizzle_migrations para o core nao a considerar aplicada.
-- Perde: a lista de quem acessa o painel. Sem ela, a versao 0.1.0 volta a usar as permissoes entregas.ver/gerenciar.
DROP TABLE "entregas"."members";
