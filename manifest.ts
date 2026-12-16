import type { PluginManifest } from "@venore/plugin-sdk";

// Faixa escrita à mão, não importada do CORE_VERSION corrente (mesmo motivo dos outros plugins: importar a versão
// corrente tornaria a checagem sempre trivial).
export const entregasManifest: PluginManifest = {
  manifestVersion: "1.0.0",
  key: "entregas",
  name: "Entregas",
  version: "0.4.0",
  description:
    "Acompanha as entregas de um fornecedor: o que está previsto em contrato, o que já foi entregue, o que está atrasado e a qualidade de cada entrega segundo a pesquisa interna. A pesquisa é um link que o gestor responde ou repassa para a equipe; o resultado pode ser publicado para quem respondeu.",
  compatibility: { coreVersion: ">=2.0.0 <3.0.0" },
  dependencies: [],
  // Banco próprio: schema Postgres `entregas`. O core aplica as migrations pendentes ao instalar e a cada build.
  migrationsPath: "./migrations",
  // Uma permissão só, para /admin/entregas: escolher QUEM acessa o painel. Quem vê /entregas não sai do RBAC, sai da
  // lista de acesso gravada pelo plugin (schema `entregas`, tabela members). Responder a uma pesquisa não pede nada:
  // basta estar logado e ter o link.
  permissions: [{ key: "entregas.configurar", label: "Escolher quem acessa o painel de entregas" }],
  navigation: [
    {
      key: "entregas.admin",
      label: "Entregas",
      href: "/admin/entregas",
      icon: "clipboard-check",
      groupKey: "plugins",
      groupLabel: "Plugins",
      groupOrder: 30,
      order: 70,
      requiredPermission: "entregas.configurar",
    },
  ],
};
