# Entregas (plugin do Venore Docks)

Acompanha o que um fornecedor se comprometeu a entregar: o que está **previsto em contrato**, o que **o fornecedor
diz** que entregou, o que **a instituição confirmou** no uso, o que está **atrasado** e qual a **qualidade** de cada
entrega, medida por uma pesquisa interna.

## Telas

| Endereço | O que é | Quem abre |
|---|---|---|
| `/admin/entregas` | Quem acessa o painel, e com que papel; nomes das colunas e endereço dos protocolos | permissão `entregas.configurar` (ou superadmin) |
| `/entregas` | Painel: resumo, filtros e as entregas por grupo, com prazo, atraso e nota | quem está na lista de acesso (ou superadmin) |
| `/entregas/pesquisas` | Lista das pesquisas de qualidade | idem |
| `/entregas/pesquisa/<código>` | O link que vai para quem responde | qualquer pessoa logada no portal |
| `/entregas/pesquisa/<código>/resultado` | Notas e comentários da pesquisa | quem está na lista; depois de publicado, quem tem o link |

## Como funciona

- **Entrega**: nome, grupo, se está prevista em contrato (e onde), prazo, observação e duas situações:
  - **do fornecedor** (o que ele diz): entregue, em andamento, não iniciado, não informado, não se aplica, e o dia em
    que diz ter entregue;
  - **da instituição** (o que ela confirmou no uso): confirmada, com ressalvas, não entregue, não encontrada,
    aguardando, sem validação, com dia, observação curta e quem validou (o nome de quem mudou a situação).
- **Atraso** não é digitado e só para quando a instituição confirma (com ou sem ressalvas). **Divergência**: o
  fornecedor diz entregue e a instituição contesta (não entregue ou não encontrada). **A validar**: o fornecedor diz
  entregue e a instituição ainda não olhou.
- **Protocolos**: cada entrega pode ter vários protocolos (chamados) do sistema do fornecedor, com número e situação.
  Por enquanto são digitados à mão; com o endereço configurado em `/admin/entregas` (com `{numero}`), viram link.
  Uma integração com o sistema do fornecedor gravaria na mesma tabela (`entregas.tickets`, chave = entrega + número).
- **Pesquisa por entrega (automática)**: quando a instituição confirma a entrega (com ou sem ressalvas), ela ganha a
  sua pesquisa, com o link na linha do painel. Desfeita a confirmação, a pesquisa encerra; voltando, reabre. Não se
  apaga (some só com a entrega).
- **Pesquisa por área**: quem gerencia escolhe várias entregas de uma área (entregues ou não; só "Não se aplica" fica de fora) e recebe um link. O gestor da
  área responde sozinho ou repassa o link para a equipe. Só responde quem está logado no portal (o link leva à tela de entrada). Cada pessoa responde uma vez e pode
  voltar para ajustar enquanto a pesquisa estiver aberta. Por entrega: nota de 1 a 10 e texto livre sem limite de
  tamanho, os dois opcionais.
- **Resultado**: média e número de respostas por entrega, e os comentários sem o nome de quem escreveu. Quem tem
  acesso ao painel vê sempre; ao **publicar**, quem tem o link da pesquisa também vê. No painel, cada entrega tem um
  **totalizador** de todas as pesquisas: média, notas, textos e a distribuição de 1 a 10; ao abrir, o resultado de
  cada pesquisa e os textos.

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

Este repositório é público e **não guarda dados de contrato**: a lista de entregas, o nome do fornecedor (o nome da
coluna) e o endereço do sistema dele ficam só no banco do portal (schema `entregas`). Para carregar a lista de uma vez, use **Importar lista** no painel e cole um JSON:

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
    "obs": "",
    "validacao": "com ressalvas",
    "validadoEm": "2026-03-20",
    "obsInstituicao": "Conciliação ainda manual",
    "protocolos": ["12345", { "numero": "12346", "situacao": "resolvido" }]
  }
]
```

Situação do fornecedor (`situacao`): `entregue`, `em andamento`, `não iniciado`, `não informado` (o padrão),
`não se aplica`. Situação da instituição (`validacao`, opcional): `confirmada`, `com ressalvas`, `não entregue`,
`não encontrada`, `aguardando`, `sem validação` (o padrão). Protocolo: número, ou `{ numero, situacao }` com
`aberto` (o padrão), `em atendimento`, `aguardando retorno`, `resolvido`, `cancelado`. A importação só
acrescenta; um item inválido cancela a importação inteira.

## Desenvolvimento

O plugin não roda sozinho: é validado contra o core (`venore-docks`, clonado ao lado).

```powershell
powershell -NoProfile -File scripts\verify.ps1
```

```powershell
powershell -NoProfile -File scripts\db-generate.ps1 -Name nome_da_mudanca
```
