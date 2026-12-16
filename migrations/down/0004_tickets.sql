-- Reversao manual de 0004_tickets (o drizzle nao tem migration de volta). Rodar a mao e apagar a linha da 0004 em
-- entregas_migrations.__drizzle_migrations. Perde: os protocolos ligados as entregas.
DROP TABLE "entregas"."tickets";
