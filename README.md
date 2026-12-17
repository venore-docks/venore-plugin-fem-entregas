# Entregas (plugin do Venore Docks)

Acompanha o que um fornecedor se comprometeu a entregar: o que está **previsto em contrato**, o que **o fornecedor
diz** que entregou, o que **a instituição confirmou** no uso, o que está **atrasado** e se cada **recurso** entregue
funciona no uso, medido por pesquisas internas.

## Telas

| Endereço | O que é | Quem abre |
|---|---|---|
| `/admin/entregas` | Quem acessa o painel, e com que papel; nomes das colunas e endereço dos protocolos | permissão `entregas.configurar` (ou superadmin) |
| `/entregas` | Painel: resumo, filtros e as entregas por grupo, com prazo, atraso e nota | quem está na lista de acesso (ou superadmin) |
| `/entregas/pesquisas` | Lista das pesquisas de recursos e "Nova pesquisa" | idem |
| `/entregas/pesquisa/<código>` | O link que vai para quem responde | qualquer pessoa logada no portal |
| `/entregas/pesquisa/<código>/resultado` | O resultado por recurso | quem está na lista; depois de publicado, quem tem o link |

## Como funciona

- **Recurso** (no código, `delivery`): nome, "para que serve", grupo, se está previsto em contrato (e onde), prazo,
  observação e duas situações:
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
- **Pesquisa de recursos**: quem gerencia monta uma pesquisa para cada grupo de pessoas (nome, quem responde, recado,
  prazo) com os recursos que elas devem avaliar, entregues ou não (só "Não se aplica" fica de fora). O mesmo recurso
  pode estar em várias pesquisas. Só responde quem está logado no portal; cada pessoa responde uma vez e pode ajustar
  enquanto a pesquisa estiver aberta e no prazo.
- **Perguntas** (um recurso por tela; as seguintes aparecem conforme as respostas, regra em `shared/rules/survey.ts`):
  0. "Não conheço: pular este recurso" pula o recurso.
  1. Está disponível para uso? Sim, não, não sei.
  2. Atende à finalidade descrita? Sim, em parte, não (se disponível).
  3. Usa hoje? Sim; ainda não, mas pretende; não usa e não pretende (se disponível).
     3.1. Por que não usa? Motivos do recurso (não funciona, incompleto, lento, não atende) ou da implantação (não
     sabia, falta treinamento, não é do meu trabalho, prefiro outro jeito), mais "outro".
  4. Nota de 1 a 10 da experiência (se usa).
  5. Como faz sem o recurso? (se não está disponível ou não usa)
  6. Já há protocolo no sistema do fornecedor? Só quando a pessoa aponta problema no recurso (não disponível, atende
     em parte ou não, ou motivo do recurso). Os números citados entram nos protocolos do recurso, em aberto.
  7. Comentário, sugestão ou problema (opcional).
- **Resultado**: por recurso, as barras de disponível / atende / uso (com quantos responderam cada pergunta), avisos
  (divergência com o fornecedor, atende em parte, pouco conhecido), motivos, alternativas, nota, a linha do protocolo
  e os comentários sem o nome de quem escreveu. Quem tem acesso ao painel vê sempre; ao **publicar**, quem tem o link
  também vê. No painel, "Detalhes" de cada recurso soma todas as pesquisas. Respostas antigas (só nota e texto)
  continuam valendo.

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
    "descricao": "Gera e envia o boleto da mensalidade para cada responsável.",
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

Para preencher só o "Para que serve" de recursos que já existem, escolha **Só o "Para que serve"** no mesmo diálogo e
cole `[{ "grupo": "...", "nome": "...", "descricao": "..." }]`. Cada linha acha o recurso pelo nome (o grupo é
opcional e desempata nomes repetidos); nada é criado e os nomes não encontrados aparecem no aviso.

## Desenvolvimento

O plugin não roda sozinho: é validado contra o core (`venore-docks`, clonado ao lado).

```powershell
powershell -NoProfile -File scripts\verify.ps1
```

```powershell
powershell -NoProfile -File scripts\db-generate.ps1 -Name nome_da_mudanca
```
