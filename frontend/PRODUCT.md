# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Equipe técnica do provedor de telecom que opera a plataforma todo dia: cadastra empresas clientes (tenants), contas SIP, números (DIDs), operadoras (troncos) e rotas, e investiga chamadas que falharam. Confirmado pelo usuário: no futuro as empresas clientes (tenants) também usam um portal próprio, onde cada uma vê só o que é dela, então o desenho de papéis e telas deve prever isso. Uso em desktop e também no celular (plantão), então o celular precisa funcionar de verdade, não só não quebrar.

## Product Purpose
Hermes é um softswitch SIP para um provedor que atende empresas clientes (SIP trunking), feito com Kamailio, RTPengine, Docker e TypeScript. O painel é como a equipe configura e vigia isso: cadastros, roteamento de saída, números de entrada e o histórico de chamadas. Sucesso é montar um cliente funcionando com poucos passos e entender rápido, sem abrir log, por que uma chamada não completou. Problemas relatados pelo usuário no painel atual: visual genérico, painel inicial sem utilidade e dificuldade de achar e entender as coisas.

## Positioning
Um painel feito para o vocabulário e para os erros reais de SIP (códigos SIP e causa Q.850 explicados em português, domínio SIP por tenant, estoque de DIDs), em vez de uma tela de CRUD genérica. Inferido: o diferencial é traduzir o estado do roteamento para a equipe sem exigir conhecimento de Kamailio.

## Operating Context
- Backend: API REST em `backend/` (Fastify); o painel só fala com ela, pelo proxy `/api` do Vite, na mesma origem.
- Sessão por cookie httpOnly; só `super_admin` entra hoje. O painel abre em `127.0.0.1:5180` em dev (ver `frontend/CLAUDE.md`).
- Dados do dia a dia: tenants com domínio SIP próprio, contas SIP (senha gerada aparece uma vez), DIDs (com estoque), troncos por IP ou REGISTER, grupos de tronco com ordem de failover, planos de rota, destinos bloqueados, CDR e métricas de canais.
- Em construção, ainda sem tela: formato de discagem com ajustes finos e LCR por custo (decisão pendente, ver `CONTEXT.md` e a conversa de planejamento).

## Capabilities and Constraints
- Stack fixo do usuário: Vite, React 19, TanStack Router e Query, shadcn/ui sobre Base UI, Tailwind v4, react-hook-form + zod, axios, Biome, Vitest. Mudança visual acontece nos tokens (`src/index.css`) e nos componentes, sem trocar de stack.
- Texto de UI em pt-BR, código em inglês, nunca travessão.
- Toda ação destrutiva (apagar, bloquear, inativar, gerar nova senha, devolver DID ao estoque) tem dialog de confirmação; ativar e desbloquear vão direto.
- Vocabulário do glossário (`CONTEXT.md`): tenant, conta SIP, DID, DID em estoque, tronco, grupo de tronco, rota, destino bloqueado, CDR, motivo de falha. Evitar sinônimos que o glossário recusa.
- O backend limita listas auxiliares a 100 itens; selects maiores precisariam de busca assíncrona.

## Brand Commitments
Nome: Hermes. Não há guia de marca escrito, mas há logo: o logo é a cabeça alada do Hermes sobre um sol em listras, em creme e laranja, com versões para tema claro e escuro (`public/logo-mark-light.png` e `logo-mark-dark.png`), e a cor primária da interface vem dele.

Restrições visuais que o usuário tornou obrigatórias (nas palavras dele): estilo "minimalista mas moderno", "nada de borda reta sem radius" (todo elemento, de cartão e botão a tabela, menu, selo e dialog, tem cantos arredondados) e "faz parecido com o Linear". A referência é o Linear (linear.app): sidebar discreta, listas densas em linhas com divisórias finas, cabeçalho com breadcrumb, paleta contida, paleta de comandos (Cmd+K) e teclado em primeiro lugar. O tema de cores foi fornecido pelo usuário (neutros puros e primário laranja do logo, valores em `src/index.css`); ele pode mandar outros: a aparência vive em tokens para ajustar sem refazer telas.

## Evidence on Hand
Dados de desenvolvimento reais no banco local (2 tenants, 2 contas SIP, 1 DID, 4 troncos, grupos, plano de rotas, CDRs de teste). Não há clientes, depoimentos nem métricas de produção para citar: nada disso deve ser inventado nas telas.

## Product Principles
- O painel responde "está funcionando?" antes de "o que posso cadastrar?": o que está quebrado ou incompleto aparece primeiro.
- Poucos passos entre "cliente novo" e "cliente ligando": o fluxo de ativação guia, a lista de troncos não.
- Erro de SIP é explicado em português, com a próxima ação, não só o código.
- Ação que derruba serviço sempre confirma; ação que restaura não atrapalha.
- Desenhar já pensando em dois públicos (equipe e tenant) e em celular de plantão.

## Accessibility & Inclusion
Sem requisito formal informado. Inferido: teclado e leitor de tela em ações de tabela e dialogs, contraste legível em tema escuro e claro, respeitar `prefers-reduced-motion`.
