# Changelog

## 0.8.0

- Pesquisa por área com qualquer entrega, entregue ou não: a "Nova pesquisa" lista todas (só "Não se aplica" fica de
  fora) e mostra ao lado de cada uma a situação na validação da instituição. Antes só entravam as confirmadas.
- A "Qualidade" do topo passa a contar a nota de toda entrega avaliada, confirmada ou não ("N de M avaliadas" sobre o
  total previsto).

## 0.7.1

- Editar entrega: a caixa do número de cada protocolo voltou a ter largura para o número inteiro. A situação ao lado
  tomava a linha toda (a largura fixa perdia para a do campo padrão), espremia o número e fazia a janela rolar para os
  lados. A mesma correção vale para o papel na lista de acesso.

## 0.7.0

- Painel mais leve: cada entrega ocupa duas ou três linhas (título; contrato, atraso e prazo; protocolos, começo da
  observação e "Detalhes"). Observação inteira, validação da instituição, protocolos e o totalizador da pesquisa
  abrem em "Detalhes", num lugar só (sai o "Ver pesquisa" separado).
- Protocolos: os que pedem acompanhamento vêm primeiro, com a situação por extenso; os encerrados ficam só com o
  número e a bolinha. A linha mostra "N protocolos · M em aberto".
- Recorte pelo contrato ao lado das abas: Tudo, Em contrato, Fora do contrato (`?escopo=contrato|fora`), somando com
  o filtro de situação. Os números do topo seguem o recorte.
- Os números do topo (confirmadas, divergências, atrasadas) levam à lista filtrada.
- Abas com indicador por sombra interna; contador de divergência em destaque só quando há alguma.
- Subtítulo curto e cabeçalho da lista só com o nome de cada situação.

## 0.6.0

- Pesquisa automática por entrega: quando a situação da instituição vira "Confirmada" ou "Com ressalvas", a entrega
  ganha a sua pesquisa (um link próprio), com "Copiar link da pesquisa" na linha do painel. Se a confirmação for
  desfeita, a pesquisa encerra; se voltar, reabre. A pesquisa própria não se apaga, só encerra.
- A lista de pesquisas separa "Por entrega" (automáticas) de "Por área" (criadas à mão).
- Responder continua exigindo login: o link abre a tela de entrada para quem não está logado.

## 0.5.0

- Duas situações por entrega: a do **fornecedor** (o que ele diz: entregue, em andamento, não iniciado, não informado,
  não se aplica) e a da **instituição** (o que ela confirmou no uso: confirmada, com ressalvas, não entregue, não
  encontrada, aguardando, sem validação), com dia, observação e quem validou. A situação que já estava gravada vira a
  do fornecedor; a da instituição começa "Sem validação".
- O atraso só para quando a instituição confirma. Divergência = o fornecedor diz entregue e a instituição contesta;
  ganha contador, aviso e filtro, junto com "A validar".
- Totalizador da pesquisa em cada entrega: média, notas, textos e distribuição de 1 a 10; ao abrir, o resultado de
  cada pesquisa e os textos. Pesquisa nova só com o que a instituição confirmou.
- Protocolos do sistema do fornecedor ligados a cada entrega (vários por entrega), com situação; viram link quando o
  endereço está configurado. A importação aceita `protocolos`.
- `/admin/entregas` ganha "Nomes no painel": os nomes das duas colunas, de um protocolo e o endereço dos protocolos
  (ficam só no banco).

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
