// Fuso horário: o padrão do sistema (São Paulo), a lista para escolher no cadastro da empresa e a conversão entre texto
// local ("2026-12-05T14:25", o que o seletor de data mostra) e o instante real. O Brasil não tem horário de verão, mas a
// conversão por Intl vale para qualquer fuso IANA.
export const DEFAULT_TIME_ZONE = "America/Sao_Paulo"

// Fusos brasileiros primeiro, com o nome que o usuário conhece; o resto vem da lista do navegador.
const BRAZIL_ZONES: Record<string, string> = {
    "America/Sao_Paulo": "Brasília (São Paulo, Rio, Belo Horizonte)",
    "America/Bahia": "Bahia",
    "America/Fortaleza": "Fortaleza, Recife, Belém",
    "America/Cuiaba": "Cuiabá",
    "America/Campo_Grande": "Campo Grande",
    "America/Manaus": "Manaus",
    "America/Porto_Velho": "Porto Velho",
    "America/Boa_Vista": "Boa Vista",
    "America/Rio_Branco": "Rio Branco",
    "America/Noronha": "Fernando de Noronha",
}

const otherZones = () => {
    const supported =
        (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.("timeZone") ?? []
    return supported.filter((zone) => !(zone in BRAZIL_ZONES))
}

export const timeZoneIds = () => [...Object.keys(BRAZIL_ZONES), ...otherZones()]

export const timeZoneLabels = (): Record<string, string> => {
    const labels: Record<string, string> = {}
    for (const zone of timeZoneIds()) labels[zone] = BRAZIL_ZONES[zone] ? `${BRAZIL_ZONES[zone]} (${zone})` : zone
    return labels
}

// Fuso curto para mostrar ao lado do horário: "Manaus", "Cuiabá".
export const timeZoneShortName = (zone: string) =>
    (BRAZIL_ZONES[zone] ?? zone.split("/").pop() ?? zone).replace(/\s*\(.*\)$/, "").replaceAll("_", " ")

const PARTS = ["year", "month", "day", "hour", "minute", "second"] as const

const formatters = new Map<string, Intl.DateTimeFormat>()
const partsFormatter = (zone: string) => {
    let format = formatters.get(zone)
    if (!format) {
        format = new Intl.DateTimeFormat("en-CA", {
            timeZone: zone,
            hourCycle: "h23",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
        })
        formatters.set(zone, format)
    }
    return format
}

const zonedParts = (date: Date, zone: string) => {
    const values = Object.fromEntries(
        partsFormatter(zone)
            .formatToParts(date)
            .map((part) => [part.type, Number(part.value)]),
    ) as Record<(typeof PARTS)[number], number>
    return values
}

// Diferença (ms) entre o relógio do fuso e o UTC naquele instante: negativa a oeste de Greenwich (São Paulo: -3 h).
const offsetMs = (date: Date, zone: string) => {
    const p = zonedParts(date, zone)
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(date.getTime() / 1000) * 1000
}

// "2026-12-05T14:25" no relógio do fuso vira o instante real (Date). Texto inválido dá Invalid Date.
export const zonedLocalToDate = (local: string, zone: string) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local)
    if (!match) return new Date(Number.NaN)
    const [, year, month, day, hour, minute] = match.map(Number) as [number, number, number, number, number, number]
    const asUtc = Date.UTC(year, month - 1, day, hour, minute)
    // duas passadas: o deslocamento é calculado perto do instante certo, não do chute em UTC
    const first = asUtc - offsetMs(new Date(asUtc), zone)
    return new Date(asUtc - offsetMs(new Date(first), zone))
}

// O contrário: instante real vira o texto do relógio do fuso, no formato do seletor de data ("aaaa-mm-ddThh:mm").
export const dateToZonedLocal = (date: Date, zone: string) => {
    const p = zonedParts(date, zone)
    const pad = (n: number) => String(n).padStart(2, "0")
    return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`
}
