---
version: 1
slug: "src-routes-app-tsx"
primary_target: "src/routes/_app.tsx"
related_targets: ["src/routes/_app/index.tsx"]
---

# Surface: shell e telas do painel Hermes

Mode: Operate. Visitante: equipe do provedor (hoje) e, no futuro, tenants. Tarefa: operar cadastros, roteamento e investigar chamadas, no desktop e no celular de plantão.

## Direction contract

THESIS: o painel é uma ferramenta de trabalho no estilo do Linear: lista densa em linhas, quase sem cartões, tudo navegável pelo teclado. Recusa o painel admin de cartões iguais com número grande e ícone.

OWN-WORLD: fundo quase preto (#0B0C0E) com sidebar uma camada abaixo, divisórias de 1px em cinza neutro, texto em branco quebrado e cinza médio, um único acento esmeralda (tema fornecido pelo usuário, tokens em src/index.css) para ação primária e seleção, verde, âmbar e vermelho só para estado. Inter com algarismos tabulares, escala fixa e curta. Raio de 10px nos controles e 14px nos contêineres: nenhum canto reto. Versão clara equivalente (branco, neutros puros, mesmo esmeralda).

STORY: a equipe abre, vê em um olhar se algo está quebrado e o que falta para um cliente ligar, e chega em qualquer tela por Cmd+K ou pelo menu.

FIRST VIEWPORT: sidebar de 232px (nome do workspace no topo, grupos Geral, Clientes e Roteamento, usuário embaixo), barra superior de 44px com breadcrumb à esquerda e botão de busca Cmd+K à direita, e o painel: faixa de alerta quando algo falha, linha de métricas compactas (canais, tentativas, ASR, ACD, minutos), lista das chamadas recentes com selo de estado e o checklist Montar cliente ao lado. A ação principal de cada tela fica à direita do cabeçalho.

FORM: Linear (pinado pelo usuário, sem sorteio): seed: none (pinned), "faz parecido com o linear". Assinatura: paleta de comandos Cmd+K e linhas de lista com selo de estado.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
