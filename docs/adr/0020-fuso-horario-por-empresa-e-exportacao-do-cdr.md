# Fuso horário por empresa e exportação do CDR em CSV, Excel e PDF

## Fuso horário

Cada empresa tem um fuso (`tenants.timezone`, nome IANA, padrão `America/Sao_Paulo`). O banco continua guardando instantes em UTC (`timestamptz`); o fuso só decide como o painel mostra e como o período do filtro é lido.

- **Mostrar:** o portal usa o fuso da empresa do usuário (`tenantTimezone` em `/auth/me`). A tela da equipe usa o fuso da empresa filtrada e, sem filtro, o padrão; cada linha do CDR usa o fuso do seu tenant.
- **Filtrar:** o `DateTimePicker` guarda relógio local ("2026-12-05T14:25"). `lib/time-zone.ts` converte para o instante real com `Intl`, nunca pelo fuso do navegador. O backend recebe sempre ISO UTC.
- **Sem horário de verão:** o Brasil não usa mais, e a conversão por `Intl` já cobre qualquer fuso IANA se isso mudar.
- **Validação:** o backend recusa fuso desconhecido (`timeZoneSchema`).

## Exportação do CDR

`GET /cdrs/export?format=csv|xlsx|pdf` (mesmos filtros da lista, período de até 31 dias).

- **CSV** é o formato de máquina: ids, datas ISO em UTC, `;`, BOM, proteção contra fórmula. Sai em streaming, sem teto de linhas.
- **XLSX** (exceljs) e **PDF** (pdfkit, A4 paisagem) são relatórios para pessoas: datas no fuso da empresa, duração `hh:mm:ss`, resultado em português, nomes de empresa e tronco, resumo do período.
- **Streaming:** CSV e XLSX leem o CDR em lotes de 2000 por cursor (`started_at`, `id`, a ordem do índice) e escrevem direto na resposta (`WorkbookWriter` no XLSX), então a memória não cresce com o número de chamadas. O XLSX para em 1.048.571 chamadas (limite de linhas do Excel) e escreve um aviso na última linha. Medido em dev com 1 milhão de chamadas: CSV 41 s e 151 MB, XLSX 61 s e 60 MB, API com cerca de 220 a 280 MB de RSS.
- **PDF** vai até 5000 linhas (`PDF_MAX_ROWS`); acima disso o rodapé avisa o corte e indica Excel ou CSV.
- Quem não é super_admin continua sem tronco, IP, tarifa e custo (ADR-0016).

## Consequences

- Empresa sem fuso definido assume São Paulo: a migration 0019 preenche as existentes.
- O CSV não muda de fuso: quem integra sistemas lê UTC.
- Mudar o fuso da empresa muda só a exibição; nenhum dado é reescrito.
