// Botão de tema (claro/escuro) compartilhado: topbar do app e telas sem topbar (login, primeiro acesso).
import { useTranslation } from "react-i18next"
import { useTheme } from "@/components/shared/providers/theme-provider"
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler"
import { buttonVariants } from "@/components/ui/button"

// `system` segue a preferência do sistema na hora da leitura
export function useIsDark() {
    const { theme } = useTheme()
    return theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
}

export function ThemeToggle() {
    const { t } = useTranslation("nav")
    const { setTheme } = useTheme()
    const isDark = useIsDark()
    return (
        <AnimatedThemeToggler
            className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
            aria-label={isDark ? t("topbar.useLightTheme") : t("topbar.useDarkTheme")}
            theme={isDark ? "dark" : "light"}
            onThemeChange={setTheme}
        />
    )
}
