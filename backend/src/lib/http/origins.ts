// Lista de origens permitidas a partir do CORS_ORIGIN (separada por vírgula). Valor vazio ou só de espaços e vírgulas
// vira lista vazia, que significa "sem whitelist" (dev). Sem isto, "".split(",") dava [""] e recusava toda origem.
export const parseOrigins = (value: string | undefined) =>
    (value ?? '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
