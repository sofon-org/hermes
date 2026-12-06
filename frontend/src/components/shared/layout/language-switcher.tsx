// Seletor de idioma da topbar: inglês (padrão) e português do Brasil, salvo no localStorage pelo detector do i18next.
import { LanguagesIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LANGUAGES, type Language } from "@/lib/i18n"

export function LanguageSwitcher() {
    const { t, i18n } = useTranslation()
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon" className="size-7" aria-label={t("language.label")} />}
            >
                <LanguagesIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup
                    value={i18n.language}
                    onValueChange={(value) => void i18n.changeLanguage(value as Language)}
                >
                    {LANGUAGES.map((lang) => (
                        <DropdownMenuRadioItem key={lang} value={lang}>
                            {t(`language.${lang}`)}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    )
}
