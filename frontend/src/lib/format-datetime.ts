// Formata datas ISO do backend no fuso pedido (padrão America/Sao_Paulo; sem lib de fuso, só Intl). O fuso da empresa vem
// do cadastro dela (tenant.timezone); a equipe do provedor usa o padrão.
import { currentLocale } from "./locale"
import { DEFAULT_TIME_ZONE, timeZoneShortName } from "./time-zone"

const cache = new Map<string, Intl.DateTimeFormat>()
const formatter = (key: string, locale: string, options: Intl.DateTimeFormatOptions) => {
    const id = `${key}|${locale}|${options.timeZone}`
    let format = cache.get(id)
    if (!format) {
        format = new Intl.DateTimeFormat(locale, options)
        cache.set(id, format)
    }
    return format
}

export const formatDateTime = (iso: string | null | undefined, timeZone = DEFAULT_TIME_ZONE) =>
    iso
        ? formatter("dateTime", currentLocale(), { timeZone, dateStyle: "short", timeStyle: "short" }).format(
              new Date(iso),
          )
        : "-"

// Data sem hora (`YYYY-MM-DD`, como vencimento e nascimento) não passa por fuso, senão voltaria um dia. Com hora, vai para
// o fuso pedido.
export const formatDate = (iso: string | null | undefined, timeZone = DEFAULT_TIME_ZONE) => {
    if (!iso) return "-"
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
    // só data: formata como UTC para o dia não andar com o fuso
    return formatter("date", currentLocale(), {
        timeZone: match ? "UTC" : timeZone,
        dateStyle: "short",
    }).format(new Date(match ? `${iso}T00:00:00Z` : iso))
}

export const formatTime = (iso: string | null | undefined, timeZone = DEFAULT_TIME_ZONE) =>
    iso ? formatter("time", currentLocale(), { timeZone, timeStyle: "short" }).format(new Date(iso)) : "-"

// "02/11 13:30": eixo de gráficos de vários dias, onde só a hora repetiria.
export const formatDayTime = (iso: string | null | undefined, timeZone = DEFAULT_TIME_ZONE) =>
    iso
        ? formatter("dayTime", currentLocale(), {
              timeZone,
              day: "2-digit",
              month: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
          })
              .format(new Date(iso))
              .replace(",", "")
        : "-"

// Dia `YYYY-MM-DD` no fuso pedido, para comparar datas: só data passa direto, com hora vai para o fuso.
export const zonedDay = (iso: string | Date, timeZone = DEFAULT_TIME_ZONE) =>
    typeof iso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(iso)
        ? iso
        : formatter("day", "en-CA", { timeZone, dateStyle: "short" }).format(new Date(iso))

// Horário de uma chamada da equipe do provedor: no fuso da empresa dona dela e, quando esse fuso não é o padrão, com o nome
// dele ("05/12/2026 12:10 (Manaus)"), para uma lista com várias empresas não misturar horários sem aviso.
export const formatCdrTime = (
    iso: string | null | undefined,
    tenantId: string | null,
    tenantZones: Map<string, string>,
) => {
    const zone = (tenantId && tenantZones.get(tenantId)) || DEFAULT_TIME_ZONE
    const text = formatDateTime(iso, zone)
    return zone === DEFAULT_TIME_ZONE || text === "-" ? text : `${text} (${timeZoneShortName(zone)})`
}
