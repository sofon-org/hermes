import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import App from "@/App"
import { LangProvider } from "@/lib/i18n"
import "@/index.css"

// biome-ignore lint/style/noNonNullAssertion: o #root existe no index.html
createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <LangProvider>
            <App />
        </LangProvider>
    </StrictMode>,
)
