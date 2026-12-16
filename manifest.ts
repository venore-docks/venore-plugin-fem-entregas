import type { PluginManifest } from "@venore/plugin-sdk";

// Faixa escrita à mão, não importada do CORE_VERSION corrente (mesmo motivo dos outros plugins: importar a versão
// corrente tornaria a checagem sempre trivial).
export const entregasManifest: PluginManifest = {
  manifestVersion: "1.0.0",
  key: "entregas",
  name: "Entregas",
  version: "0.1.0",
  description:
    "Acompanha as entregas de um fornecedor: o que está previsto em contrato, o que já foi entregue, o que está atrasado e a qualidade de cada entrega segundo a pesquisa interna. A pesquisa é um link que o gestor responde ou repassa para a equipe; o resultado pode ser publicado para quem respondeu.",
  compatibility: { coreVersion: ">=2.0.0 <3.0.0" },
  dependencies: [],
  // Banco próprio: schema Postgres `entregas`. O core aplica as migrations pendentes ao instalar e a cada build.
  migrationsPath: "./migrations",
  // Responder a uma pesquisa não pede permissão: basta estar logado e ter o link.
  permissions: [
    { key: "entregas.ver", label: "Ver o painel de entregas e os resultados das pesquisas" },
    { key: "entregas.gerenciar", label: "Cadastrar e atualizar entregas, criar pesquisas e publicar resultados" },
  ],
  // Sem item no menu de propósito: o painel é para poucas pessoas, que entram por /entregas.
};
