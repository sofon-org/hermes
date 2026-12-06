# Internacionalização: inglês por padrão, pt-BR opcional

O painel, a landing e a API só falavam português. Agora o inglês é o idioma padrão e o pt-BR é opcional, sem a API falar a língua do usuário: ela responde sempre em inglês com um código estável, e quem traduz é a tela.

## Decisões

- **Idioma do painel:** i18next com detecção do navegador e fallback `en`. A escolha fica só no `localStorage` (`hermes.language`), sem coluna no banco: vale por navegador, não por conta. Seletor na topbar, no `/login` e no `/setup`. Os textos ficam em `frontend/src/locales/<en|pt-BR>/<namespace>.json` (arquivo novo vira namespace sozinho) e um teste (`locales.test.ts`) exige as mesmas chaves nos dois idiomas.
- **Erro da API é um código:** `AppError(code, status, { params })` com `code` do catálogo `backend/src/lib/error-codes.ts`. A resposta leva `code`, `params` e `message` em inglês (para quem usa a API direto). O painel traduz por `errors:<code>` e cai no `message` se faltar a chave. Código novo no catálogo exige a chave nos dois `errors.json`.
- **Validação do Zod também é código:** a mensagem customizada é um código do catálogo (parâmetros via `{ message, params }`); as padrão viram `zod.<code>` (com `origin` para `too_small` e `too_big`). Cada erro de campo sai como `{ path, code, message, params }`.
- **Exportação do CDR:** CSV não muda de idioma (cabeçalho fixo, para quem importa em planilha). XLSX e PDF seguem o `Accept-Language` da requisição, que o painel envia sempre (`resolveLocale`: `pt-BR` ou `en`).
- **Saúde da infraestrutura e webhook:** o campo `detail` do monitoramento passou a ser um código com parâmetros (`monitoring.detail.ts`), traduzido na tela. O alerta de webhook (Discord, Slack) sai em inglês.
- **Datas e números** usam o idioma ativo (`lib/format-datetime.ts`, `lib/locale.ts`), nunca `pt-BR` fixo. O fuso continua sendo o da empresa (ADR-0020).
- **Landing:** sem biblioteca, só dois dicionários tipados (`landing/src/content/en.ts` e `pt-BR.ts`, o tipo vem do português) e um contexto (`useLang`). Mesma chave `hermes.language` e mesma detecção. Seletor "BR" e "EN" na barra, e `<html lang>`, título e descrição acompanham.

## Consequences

- Mensagem nova de erro no backend: primeiro entra no catálogo em inglês, depois nos dois `errors.json`. Sem a chave o painel mostra o inglês do `message`, que é aceitável mas fora do padrão.
- Quem consome a API direto lê `code` e `params` (estáveis) e não deve depender do texto de `message`.
- **Limite:** os prints da landing (`landing/public/screens`) foram tirados com o painel em português e continuam assim no idioma inglês. Trocar exige refazer as imagens com o painel em inglês.
- A escolha de idioma não acompanha o usuário entre navegadores. Guardar no perfil da conta seria uma mudança de schema, deixada de fora de propósito.
