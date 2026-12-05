# hermes frontend

Painel web da equipe do provedor (`super_admin`) e portal da empresa cliente em `/portal` (`admin` e `user`). Padrão copiado do `crm-callcenter/frontend`: Vite, React 19, TanStack Router (file-based) e Query, shadcn/ui sobre Base UI, Tailwind v4, react-hook-form + zod, axios, Biome, Vitest.

## Comandos

| Comando | O que faz |
|---|---|
| `bun install` | Instala (bun só instala; dev, build e testes rodam em Vite e Vitest, nunca `bun test`) |
| `bun run dev` | Painel em **`http://127.0.0.1:5180`**, com a API em `localhost:3334` (`bun run dev:api` no backend) |
| `bun run typecheck` / `check` / `test` | Validação padrão (Biome em `src`, Vitest em jsdom) |
| `bun run api:types` | Gera `src/lib/api-types.ts` do `../backend/openapi.json` (`bun run openapi:export` no backend). Mudou rota ou schema no backend: rodar os dois e commitar |

## Regras

- Abra o painel por `127.0.0.1`, não por `localhost`: cookies de `localhost` não separam por porta, e outro app local (o crm) sobrescreve a sessão do Hermes. O proxy `/api` do Vite manda tudo para a API na mesma origem, sem CORS (`API_URL` troca o destino).
- Login: `admin@hermes.local` (super_admin de dev). Quem não é `super_admin` cai em `/portal` (contas SIP, DIDs e chamadas só de leitura; `admin` também gerencia usuários em `/portal/users` com `UsersSection`, a mesma lista aparece no detalhe do tenant). Menu, atalhos `G` e Cmd+K são só do super_admin. O redirect evita 403; o isolamento é da API (ADR-0016).
- Um recurso = hook em `src/hooks/use-<recurso>.ts` (tipo do OpenAPI via `ApiGet`, schema zod, payloads, CRUD) + pasta `src/components/<Recurso>/` (tabela, filtros, dialog, `types.ts`) + rota em `src/routes/_app/`. O modelo é Troncos.
- Toda ação destrutiva passa por `ConfirmDeleteDialog` (apagar, bloquear, inativar, gerar nova senha, devolver DID ao estoque). A reversa que devolve o serviço (ativar, desbloquear) vai direto. Tela nova com ação assim sem dialog está errada.
- Tarifas: `/rates` (item "Tarifas" da sidebar, `?trunk=<id>` escolhe a operadora; o menu da linha do tronco também leva para lá) mostra o custo por minuto por prefixo (`hooks/use-trunk-rates.ts`, `components/TrunkRates/`), com custo por discagem, mínimo e incremento (30/6) e importar CSV (`prefixo;custo;incremento;minimo;taxa`, as três últimas opcionais, Mesclar ou Substituir com confirmação). O grupo de tronco tem `ordering` (`manual` | `lowest_cost` | `random`, sempre enviado no PATCH) e o CDR mostra `estimatedCost` com a tarifa aplicada (`appliedRate`) na dica, estimado pela tarifa atual.
- Cadastro guiado de empresa: `/tenants/new` (botão "Nova empresa" em Tenants, paleta Cmd+K, `?new=true` antigo redireciona) cria tenant, conta SIP e DID (do estoque ou novo, com destino no ramal e caller ID) em sequência, com revisão antes de criar e retomada no passo que falhou (`hooks/use-onboarding.ts`, `components/Onboarding/`). Botão de avançar e de enviar têm `key` própria: sem ela o clique em "Continuar" já envia o formulário.
- Movimento: `motion/react` (já no projeto). Toda tela entra com fade e subida de 6px (`PageTransition` no `_app.tsx`); passos, listas e sucesso do cadastro guiado usam `AnimatePresence` e stagger curto (0.18 a 0.3 s, ease `[0.22, 1, 0.36, 1]`). Sempre respeitar `useReducedMotion`.
- Escolher um item entre muitos (conta SIP, número em estoque) usa `FormComboboxField` (busca), não `FormSelectField`; o Select fica para listas curtas e enums.
- Escolher um item entre muitos num filtro (tenant, operadora) usa `FilterCombobox` (`shared/pickers`), com a mesma seta do Select. O `CommandItem` já desenha o check do item marcado: não ponha um `CheckIcon` por cima.
- Detalhe de chamada: clicar numa linha do CDR ou numa chamada recente do painel abre o `CdrDetailSheet` (um sheet, nunca navega). Mostra o IP que recusou (`rejectIp`), para separar problema do destino de problema nosso.
- Monitoramento: `/monitoring` (menu "Monitoramento") tem duas abas, Telefonia e Infraestrutura (serviços, fila de CDR, tráfego SIP, IPs banidos com botão Liberar; `components/Monitoring/infra-*.tsx`, ADR-0018; só consulta com a aba aberta). A aba Telefonia mostra troncos no ar ou caídos, ramais online e offline e o histórico de quedas, atualizando a cada 10 s (`hooks/use-monitoring.ts`, `components/Monitoring/`). O painel usa o mesmo estado (`useOperatorHealth` e `findTrunksDown`). Se a última checagem passa de 1 min, a tela avisa que o worker pode estar parado. Cada tronco mostra faixa de 24 h (48 blocos de 30 min) e % de disponibilidade; tronco caído abre com motivo, falhas em 24 h, nota de failover, últimas mudanças e link `/cdrs?trunk=<id>` (o CDR filtra por tronco). Aba Ramais agrupa por empresa (`/monitoring/tenants`, ramais carregados ao abrir o grupo), com selo "Queda em massa" (3 ou mais offline e metade da empresa) e filtro "Só com problema".
- Aba de tela fica na URL (search param validado em `validateSearch`, `navigate({ replace: true })`, valor padrão sai da URL), nunca em `useState`: o F5 e o link compartilhado voltam para a mesma aba. Ex: `/monitoring?tab=infra&list=events`. Aba nova segue o mesmo padrão.
- Backup: `/system` (menu Sistema, Backup, só super_admin) exporta o banco cifrado com senha digitada duas vezes e importa em sistema vazio (`hooks/use-system-backup.ts`, `components/System/`, ADR-0019). O import sobe o arquivo cru (`application/octet-stream`, senha no header) com barra de progresso e passa por `ConfirmDeleteDialog`; depois o app manda reiniciar API e worker e voltar ao login.
- Filtros e página de listas (CDR da equipe e do portal) ficam na URL como as abas: `parseCdrSearch` valida, o padrão sai da URL.
- Fuso por empresa (ADR-0020): `lib/time-zone.ts` converte relógio local do seletor para instante real e vice-versa (nunca pelo fuso do navegador); `lib/format-datetime.ts` formata com `timeZone` (padrão São Paulo). Portal usa `useAuth().timeZone`, a tela da equipe usa o fuso do tenant filtrado. Exportar CDR é o `CdrExportMenu` (CSV, Excel, PDF; `exportFile` em `useCdrs`).
- Observação interna (tenant, usuário, conta SIP e DID): `FormTextareaField` no dialog, `lib/internal-note.ts` (`noteToForm`, `notePayload`). Só o super_admin vê o campo; o `xToForm(item, canSeeNote)` deixa `internalNote` `undefined` para o admin do tenant e o payload o omite (a API recusa com 403).
- Senha gerada pela API (conta SIP) aparece uma vez, no `SecretRevealDialog`.
- Listas auxiliares (selects de tenant, plano, tronco) carregam até 100 itens (teto do backend). Passou disso, precisa de busca assíncrona.
- Texto de UI em pt-BR, código em inglês, sem travessão. `src/components/ui/` é do shadcn (vendorizado, fora do Biome).
- Visual no estilo do Linear (pedido do usuário): minimalista, moderno e **nenhum canto reto**. A aparência vive nos tokens de `src/index.css` (paleta, `--radius`); `DESIGN.md` descreve o sistema e `PRODUCT.md` o produto. Escuro por padrão, com tema claro.
- Mudanças em arquivos vendorizados do shadcn (reaplicar se forem regerados): `ui/table.tsx` (contêiner arredondado e cabeçalho discreto), `ui/badge.tsx` (11px), `ui/button.tsx` (emite `data-size`, usado pelo CSS de toque; variante outline com `border-input`, igual aos campos), `ui/sidebar.tsx` (inset sem sombra).
- Teclado: Cmd+K abre a paleta (telas, tenants, criar e ações). `?new=true` numa tela de lista abre o dialog de criar.
- Celular: em dispositivo de toque, botões, campos e itens do menu têm no mínimo 40px e campo com 16px (bloco `@media (pointer: coarse) and (hover: none) and (max-width: 1024px)` no fim do `index.css`, fora de `@layer`).
