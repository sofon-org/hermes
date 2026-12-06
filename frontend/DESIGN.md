---
name: Hermes
description: Painel de operação de SIP trunking no estilo do Linear, escuro por padrão, lista densa em linhas, neutros puros e um único acento laranja.
colors:
  primary-light: "oklch(0.67 0.21 40)"
  primary-dark: "oklch(0.67 0.21 40)"
  primary-foreground: "oklch(0.22 0.07 36)"
  background-light: "oklch(1 0 0)"
  foreground-light: "oklch(0.145 0 0)"
  sidebar-light: "oklch(0.985 0 0)"
  muted-light: "oklch(0.97 0 0)"
  muted-foreground-light: "oklch(0.556 0 0)"
  border-light: "oklch(0.922 0 0)"
  ring-light: "oklch(0.708 0 0)"
  background-dark: "oklch(0.145 0 0)"
  foreground-dark: "oklch(0.985 0 0)"
  card-dark: "oklch(0.205 0 0)"
  sidebar-dark: "oklch(0.205 0 0)"
  muted-dark: "oklch(0.269 0 0)"
  muted-foreground-dark: "oklch(0.708 0 0)"
  border-dark: "oklch(1 0 0 / 10%)"
  input-dark: "oklch(1 0 0 / 15%)"
  ring-dark: "oklch(0.556 0 0)"
  destructive-light: "oklch(0.577 0.245 27.325)"
  destructive-dark: "oklch(0.704 0.191 22.216)"
  chart-orange-1: "oklch(0.85 0.13 80)"
  chart-orange-2: "oklch(0.77 0.16 62)"
  chart-orange-3: "oklch(0.70 0.18 48)"
typography:
  title:
    fontFamily: "Inter Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.025em"
  metric:
    fontFamily: "Inter Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.025em"
    fontFeature: "tnum"
  body:
    fontFamily: "Inter Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "cv01, cv11, ss03"
  control:
    fontFamily: "Inter Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.625
  label:
    fontFamily: "Inter Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: 1.5
rounded:
  sm: "0.375rem"
  md: "0.5rem"
  lg: "0.625rem"
  xl: "0.875rem"
  pill: "9999px"
spacing:
  row-y: "10px"
  row-x: "16px"
  page-gutter: "24px"
  gap: "16px"
components:
  button-primary:
    backgroundColor: "{colors.primary-dark}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    typography: "{typography.control}"
    height: "28px"
    padding: "0 8px"
  button-outline:
    backgroundColor: "{colors.input-dark}"
    textColor: "{colors.foreground-dark}"
    rounded: "{rounded.md}"
    height: "28px"
  input:
    backgroundColor: "{colors.input-dark}"
    textColor: "{colors.foreground-dark}"
    rounded: "{rounded.md}"
    height: "28px"
    padding: "2px 8px"
  badge-tone:
    rounded: "{rounded.pill}"
    typography: "{typography.label}"
    height: "20px"
    padding: "2px 8px"
  panel:
    backgroundColor: "{colors.card-dark}"
    rounded: "{rounded.xl}"
  dialog:
    backgroundColor: "{colors.card-dark}"
    rounded: "{rounded.xl}"
    padding: "16px"
  sidebar:
    backgroundColor: "{colors.sidebar-dark}"
    textColor: "{colors.foreground-dark}"
    width: "16rem"
  topbar:
    backgroundColor: "{colors.background-dark}"
    height: "44px"
---

# Design System: Hermes

## Overview

**Creative North Star: "O Livro de Bordo"**

Hermes é uma ferramenta de trabalho, não uma vitrine. A referência pinada pelo usuário é o Linear: divisórias de 1px, lista densa em linhas, quase nenhum cartão, teclado em primeiro lugar (Cmd+K e atalhos "G"). O sistema recusa o painel admin de cartões iguais com número grande e ícone.

O tema escuro é o padrão (`ThemeProvider defaultTheme="dark"` em `src/main.tsx`) e existe um gêmeo claro. Os dois usam neutros puros, sem matiz (croma 0), e um único acento laranja (o do logo, `#E4572E`, subido para matiz 45 para não se confundir com o vermelho de erro). Toda a aparência vive nos blocos `:root` e `.dark` de `src/index.css`, com valores escolhidos pelo usuário; trocar de tema é trocar esses valores, não mexer nas telas. A densidade é alta: corpo em 13px, controles de 28px, linhas de lista com 10px de padding vertical.

Rejeições confirmadas pelo usuário: "nada de borda reta sem radius" (todo elemento tem canto arredondado) e "minimalista mas moderno". Não há imagens raster nem ilustração; a identidade vem de cor, tipo e raio.

**Key Characteristics:**
- Neutros puros (croma 0) nos dois temas; o único matiz da interface é o laranja.
- Sidebar na variante inset: a cor da sidebar pinta o quadro atrás do painel de conteúdo arredondado. No escuro ela é mais clara que o conteúdo (L 0.205 contra 0.145); no claro é um cinza levemente mais escuro que o branco (L 0.985 contra 1).
- Um único acento laranja para ação primária, seleção, foco e o ponto "ao vivo"; verde, âmbar, vermelho e azul céu só para estado.
- Profundidade por camadas tonais e anel de 1px, não por sombra.
- Inter Variable com algarismos tabulares, escala curta e fixa.
- Cantos sempre arredondados; raio base de 0.625rem.

## Colors

Paleta de neutros puros com um laranja de marca e quatro cores de estado vindas do Tailwind.

### Primary
- **Esmeralda de Ação** (oklch(0.508 0.118 165.612) no claro, oklch(0.432 0.095 166.913) no escuro): botão principal, link, anel de seleção de texto (a 40%), ponto pulsante de "canais agora" e escala `chart-1` a `chart-5` (mesmo matiz, do claro ao escuro). No escuro o primário é mais escuro que no claro. Texto sobre ele: oklch(0.979 0.021 166.113). Na sidebar o item primário usa oklch(0.596 0.145 163.225) no claro e oklch(0.696 0.17 162.48) no escuro.

### Neutral
- **Branco** (oklch(1 0 0)) e **Quase Preto** (oklch(0.145 0 0)): `background` no claro e no escuro; também o texto principal no sentido oposto (foreground claro oklch(0.145 0 0), escuro oklch(0.985 0 0)).
- **Sidebar** (oklch(0.985 0 0) claro, oklch(0.205 0 0) escuro): sidebar e, no tema inset, o quadro atrás do painel de conteúdo.
- **Cartão e Popover** (branco no claro, oklch(0.205 0 0) no escuro): superfícies elevadas; painéis e tabelas usam `card/40`.
- **Muted e Acento** (oklch(0.97 0 0) claro, oklch(0.269 0 0) escuro): hover de linha, item de menu, cabeçalho de tabela (`muted/30`).
- **Cinza Médio** (oklch(0.556 0 0) claro, oklch(0.708 0 0) escuro): texto secundário, rótulos, horas.
- **Divisória** (oklch(0.922 0 0) claro, oklch(1 0 0 / 10%) escuro): bordas e divisórias de 1px; campos usam `input` (oklch(0.922 0 0) claro, oklch(1 0 0 / 15%) escuro). O anel de foco usa `ring` (oklch(0.708 0 0) claro, oklch(0.556 0 0) escuro).

### Estado
- **Sucesso** esmeralda, **Atenção** âmbar, **Perigo** vermelho e **Em curso** azul céu (sky): aplicados como fundo translúcido de 12 a 14% mais texto do mesmo tom (`ToneBadge`, `src/components/shared/badges/tone-badge.tsx`). Vêm da paleta Tailwind (emerald, amber, red, sky), não de tokens próprios. Destrutivo usa `--destructive` (oklch(0.577 0.245 27.325) claro, oklch(0.704 0.191 22.216) escuro).

### Named Rules
**The One Voice Rule.** O laranja é a única cor de marca. Estado (verde, âmbar, vermelho, azul céu) nunca decora, e o azul céu do selo `info` não é um segundo acento.

**The Pure Neutral Rule.** Neutros têm croma 0; não reintroduza matiz frio ou quente nos cinzas. A cor da interface vem só do laranja e do estado.

## Typography

**Display Font:** Inter Variable (com ui-sans-serif, system-ui, sans-serif)
**Body Font:** Inter Variable
**Label/Mono Font:** Inter Variable; `font-mono` só para números SIP de origem e destino

**Character:** Uma família só, com as alternativas do Linear ligadas (`cv01`, `cv11`, `ss03`: l reto, 1 sem bandeira). Hierarquia por peso e cor, não por tamanho.

### Hierarchy
- **Title** (600, 1.25rem, tracking -0.025em): título de página (`PageHeader`) e valor de métrica.
- **Body** (400, 13px, 1.5): texto de tela, títulos de painel (500), linhas de lista.
- **Control** (500, 0.75rem): botões, campos, itens de menu, de select e de comando.
- **Label** (500, 0.6875rem): selos, subtítulo da marca, e-mail do usuário.
- **Caption** (400, 0.75rem, cinza médio): horas, descrições, hints, rótulos de métrica.

### Named Rules
**The Tabular Rule.** Tabelas e métricas usam algarismos tabulares (`table { font-variant-numeric: tabular-nums }`, `tabular-nums` nas métricas e horas). Número que muda não pode dançar.

**The Touch Floor Rule.** Em toque real (sem hover, até 1024px; no desktop os controles ficam no tamanho normal) (`@media (pointer: coarse) and (hover: none) and (max-width: 1024px)`, no fim de `src/index.css`, fora de `@layer` para vencer as utilidades do Tailwind), botões, campos, selects e itens de menu da sidebar ganham no mínimo 2.5rem e campos usam 16px, senão o iOS dá zoom ao focar. O celular de plantão é uso real.

## Layout

Sidebar fixa na variante `inset` (16rem, 3rem recolhida em ícones, sheet no celular) mais um painel `SidebarInset`. O conteúdo fica em `max-w-[1280px]`, centrado, com padding de 16px (celular) e 24px (md). Barra superior sólida de 2.75rem (`h-11`, `bg-background`, `border-b`, sticky) com gatilho da sidebar, breadcrumb à esquerda e busca Cmd+K e troca de tema à direita. A ação principal de cada tela fica à direita do `PageHeader`.

O painel inicial empilha com `space-y-5`: faixa de atenção, linha de métricas (grade de 2, 3 ou 5 colunas separada por gap de 1px), uma grade com chamadas recentes e o checklist (ou operadoras), e as tabelas de resumo. Ritmo: gap de 16px entre blocos, 16px de padding horizontal e 10px vertical nas linhas.

### Desvios conhecidos
- As tabelas de resumo rolam na horizontal no celular em vez de virarem lista empilhada.
- Os itens de navegação não têm subtítulo, só ícone e rótulo.

## Elevation & Depth

Híbrido, dominado por camadas tonais. Superfícies em repouso são planas e se separam por tom (fundo, `card/40`, sidebar) mais borda de 1px; contêineres flutuantes (popover, menu, select, dialog) usam um anel de 1px `ring-foreground/10`. Sombra só aparece em camadas que se soltam da página. A sidebar inset não tem sombra (`ui/sidebar.tsx` vendorizado).

### Shadow Vocabulary
- **Anel** (`ring-1 ring-foreground/10`): cartão, dialog, popover, menu.
- **Sombra de menu** (`shadow-md`): popover, dropdown e select, sobre o anel.
- **Sombra de sheet** (`shadow-lg`): sheet lateral.
- **Foco** (`ring-2 ring-ring/30` mais borda `ring`): campos e botões; erro usa `ring-destructive/20`.

### Named Rules
**The Flat-At-Rest Rule.** Painéis e linhas não têm sombra em repouso. Elevação é tom mais um anel de 1px; sombra é só para o que flutua.

**The Inset Frame Rule.** O painel de conteúdo (`bg-background`, `rounded-xl`) flutua dentro de um quadro pintado com a cor da sidebar. A relação de luminosidade entre quadro e painel é a que o tema define (mais claro no escuro, mais escuro no claro); não force a mesma ordem nos dois temas nem introduza um terceiro tom.

## Shapes

Raio base `--radius: 0.625rem`. Escala derivada: sm 0.375rem, md 0.5rem, lg 0.625rem, xl 0.875rem, até 4xl. Controles (botão, campo, select, item de menu) usam `rounded-md`; cartões, alertas e menus usam `rounded-lg`; painéis, tabelas, dialog, paleta de comandos, a barra de métricas e o painel de conteúdo inset usam `rounded-xl`; selos, o ponto de estado e o círculo do checklist são pílulas completas. Bordas são de 1px em `border`.

### Desvios conhecidos
- `calendar` (faixa do intervalo) e `toggle-group` (segmentos unidos) mantêm `rounded-none` nos segmentos internos; só as pontas arredondam. É o único canto reto do sistema e não é padrão para telas novas.

## Components

### Buttons
- **Shape:** `rounded-md` (0.5rem), altura de 28px (xs 20, sm 24, lg 32).
- **Primary:** fundo laranja, texto `primary-foreground`: tom 950 do laranja no escuro (5,4:1) e creme no claro (cerca de 3:1, escolha de marca), 12px peso 500; hover a 80%.
- **Outline / Secondary / Ghost:** outline com borda e fundo `input/30` no escuro; secondary tonal; ghost só no hover (`muted`).
- **Destructive:** fundo vermelho a 10 a 20%, texto vermelho, nunca vermelho chapado.
- **Hover / Focus:** foco com anel de 2px a 30% de `ring`; `active` desloca 1px para baixo; desabilitado a 50%.

### Inputs / Fields
- **Style:** 28px, `rounded-md`, borda `input`, fundo `input/20` (claro) e `input/30` (escuro), texto 12px.
- **Focus:** borda `ring` mais anel de 2px a 30%. **Error:** borda e anel `destructive`.

### Badges (ToneBadge)
- **Style:** pílula de 20px, fundo translúcido de 12 a 14% e texto do mesmo tom, com ponto de 6px (`before:`) em `currentColor`. Tons: success (emerald), danger (red), warning (amber), info (sky), neutral (`muted`). Existe versão `solid` que mistura a cor com o fundo da tela para selo sobre imagem.

### Dialogs
- `rounded-xl`, fundo `popover`, anel `ring-foreground/10`, padding 16px. Cabeçalho e rodapé são faixas de sangria total com `bg-foreground/6` nos dois temas, separadas por `border-b` e `border-t` (`ui/dialog.tsx`, `ui/alert-dialog.tsx`). Ação destrutiva passa por `ConfirmDeleteDialog`.

### Lists, Panels e Tables
- Painel: `rounded-xl border bg-card/40`, cabeçalho com `border-b` e padding 16/10, título de 13px peso 500 e link cinza "Ver todas".
- Linha de lista: `divide-y`, hover `accent/50`, hora tabular cinza, origem e destino em mono, selo de estado, duração à direita.
- Tabela: contêiner `rounded-xl border bg-card/40`, cabeçalho `muted/30` com 36px e texto cinza, linhas com divisória e hover em `accent`.

### Navigation
- Sidebar `inset` com grupos Geral, Clientes e Roteamento; itens de 12px, ícone de 16px, ativo em `sidebar-accent` com peso 500. Marca: quadrado `rounded-lg` em esmeralda com ícone de telefone, nome "Hermes" e descritor "SIP trunking". Usuário e botão Sair no rodapé; recolhe para ícones.
- Breadcrumb na barra superior: tela de topo mostra só o grupo; detalhe mostra o caminho completo.
- Atalhos "G" (`hooks/use-go-shortcuts.ts`): `G` depois uma letra navega (painel, chamadas, tenants, DIDs, troncos, grupos, rotas, bloqueados).

### Command Palette (assinatura)
Diálogo `rounded-xl` sem padding, aberto por Cmd+K em qualquer tela: telas, tenants, criar e ações. Botão "Buscar" na barra superior mostra `⌘K` em um `kbd` arredondado.

### Metrics Strip
`dl` em grade com gap de 1px sobre `card/40`, células em `background`, rótulo cinza de 12px e valor de 1.25rem peso 600 tabular; o ASR ganha cor de estado; o ponto verde pulsante marca dado ao vivo e respeita `prefers-reduced-motion`.

## Do's and Don'ts

### Do:
- **Do** mudar a aparência nos tokens de `src/index.css` e não em classes soltas nas telas.
- **Do** dar `rounded-md` a controles, `rounded-xl` a painéis e dialogs, pílula a selos.
- **Do** usar laranja só para ação, seleção e foco; estado com verde, âmbar, vermelho e azul céu translúcidos.
- **Do** manter neutros em croma 0 nos dois temas.
- **Do** separar linhas por divisória de 1px e hover em `accent`, em vez de cartões empilhados.
- **Do** usar `bg-foreground/6` no cabeçalho e no rodapé de dialog, igual nos dois temas.
- **Do** usar algarismos tabulares em tudo que é número de operação.
- **Do** manter alvos de 2.5rem e campos de 16px em ponteiro grosso.
- **Do** confirmar ações destrutivas por dialog; ativar e desbloquear vão direto.

### Don't:
- **Don't** deixar nenhum elemento com canto reto (exigência do usuário); as pontas internas de segmentos unidos são a única exceção.
- **Don't** criar um painel de cartões iguais com número grande e ícone.
- **Don't** usar sombra em repouso nem sombra dura deslocada; a elevação é tonal mais anel.
- **Don't** pintar chapado de vermelho, âmbar, verde ou azul; estado é fundo translúcido com texto do mesmo tom.
- **Don't** reintroduzir acento índigo nem cinzas com matiz frio (270).
- **Don't** usar travessão em texto de UI.
