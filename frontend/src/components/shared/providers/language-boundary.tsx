// Remonta a árvore ao trocar de idioma: formatadores fora de componente (datas, números) releem o idioma sem cada tela
// assinar a mudança. Trocar de idioma é raro, perder o estado de tela nessa hora é aceitável.
import type { ReactNode } from "react"
import { I18nextProvider, useTranslation } from "react-i18next"
import i18n from "@/lib/i18n"

function Keyed({ children }: { children: ReactNode }) {
    const { i18n: instance } = useTranslation()
    return (
        <div key={instance.language} className="contents">
            {children}
        </div>
    )
}

export function LanguageBoundary({ children }: { children: ReactNode }) {
    return (
        <I18nextProvider i18n={i18n}>
            <Keyed>{children}</Keyed>
        </I18nextProvider>
    )
}
