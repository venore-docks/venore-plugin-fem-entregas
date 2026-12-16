# Entregas (plugin do Venore Docks)

Acompanha o que um fornecedor se comprometeu a entregar: o que está **previsto em contrato**, o que já foi
**entregue**, o que está **atrasado** e qual a **qualidade** de cada entrega, medida por uma pesquisa interna.

## Telas

| Endereço | O que é | Quem abre |
|---|---|---|
| `/admin/entregas` | Quem acessa o painel, e com que papel | permissão `entregas.configurar` (ou superadmin) |
| `/entregas` | Painel: resumo, filtros e as entregas por grupo, com prazo, atraso e nota | quem está na lista de acesso (ou superadmin) |
| `/entregas/pesquisas` | Lista das pesquisas de qualidade | idem |
| `/entregas/pesquisa/<código>` | O link que vai para quem responde | qualquer pessoa logada no portal |
| `/entregas/pesquisa/<código>/resultado` | Notas e comentários da pesquisa | quem está na lista; depois de publicado, quem tem o link |

## Como funciona

- **Entrega**: nome, grupo, se está prevista em contrato (e onde), situação, prazo, dia da entrega e observação.
  O atraso não é digitado: sai do prazo, do dia da entrega e do dia de hoje.
- **Pesquisa**: quem gerencia escolhe as entregas de uma área (só as já entregues) e recebe um link. O gestor da
  área responde sozinho ou repassa o link para a equipe. Cada pessoa responde uma vez, com a conta do portal, e pode
  voltar para ajustar enquanto a pesquisa estiver aberta. Por entrega: nota de 1 a 10 e texto livre sem limite de
  tamanho, os dois opcionais.
- **Resultado**: média e número de respostas por entrega, e os comentários sem o nome de quem escreveu. Quem tem
  acesso ao painel vê sempre; ao **publicar**, quem tem o link da pesquisa também vê. A nota de cada entrega no painel
  é a média de todas as respostas que ela recebeu.

## Acesso

O painel não usa permissão do RBAC para decidir quem vê: quem decide é a **lista de acesso** em `/admin/entregas`,
conferida no servidor em toda página e toda ação (esconder o menu não protege nada). Cada pessoa da lista tem um papel:

| Papel | Faz |
|---|---|
| Consulta | Vê o painel e os resultados das pesquisas |
| Gerencia | Também cadastra e atualiza entregas, importa a lista, cria pesquisas e publica resultados |

Quem gerencia abre o painel em **modo de visualização** (igual ao de quem consulta) e liga o switch **Modo de
edição** para ver os botões de cadastrar, importar, editar, criar pesquisa e publicar. A escolha vale por 8 horas.

A única permissão do plugin é `entregas.configurar`: abre `/admin/entregas` para escolher quem entra na lista. As
pessoas são escolhidas pelo mesmo seletor das outras telas do portal (contas aprovadas, por nome ou e-mail).

## Dados

Este repositório é público e **não guarda dados de contrato**: a lista de entregas fica só no banco do portal
(schema `entregas`). Para carregar a lista de uma vez, use **Importar lista** no painel e cole um JSON:

```json
[
  {
    "grupo": "Financeiro",
    "nome": "Emissão de boletos",
    "contrato": true,
    "referencia": "Cláusula 1.3",
    "situacao": "entregue",
    "prazo": "2026-04-22",
    "entregueEm": "2026-03-10",
    "obs": ""
  }
]
```

Situações aceitas: `entregue`, `em andamento`, `não entregue`, `a confirmar`, `não se aplica`. A importação só
acrescenta; um item inválido cancela a importação inteira.

## Desenvolvimento

O plugin não roda sozinho: é validado contra o core (`venore-docks`, clonado ao lado).

```powershell
powershell -NoProfile -File scripts\verify.ps1
```

```powershell
powershell -NoProfile -File scripts\db-generate.ps1 -Name nome_da_mudanca
```
