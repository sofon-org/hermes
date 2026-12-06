// Locale do date-fns e padrão de data exibida conforme o idioma ativo (calendário e seletores).
import { enUS, ptBR } from "date-fns/locale"
import i18n from "@/lib/i18n"

export const dateFnsLocale = () => (i18n.language === "pt-BR" ? ptBR : enUS)

// Data exibida ao usuário: dd/MM/yyyy em pt-BR, MM/dd/yyyy em inglês.
export const displayDatePattern = () => (i18n.language === "pt-BR" ? "dd/MM/yyyy" : "MM/dd/yyyy")
