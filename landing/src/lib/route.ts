// Rota por hash, sem roteador: "#/docs" e "#/docs/<slug>" abrem a documentação; qualquer outro hash é âncora da landing.
import { useSyncExternalStore } from "react"

const subscribe = (notify: () => void) => {
    window.addEventListener("hashchange", notify)
    return () => window.removeEventListener("hashchange", notify)
}

export const useHash = () =>
    useSyncExternalStore(
        subscribe,
        () => window.location.hash,
        () => "",
    )

// "#/docs/deploy" -> { docs: true, slug: "deploy" }
export const parseRoute = (hash: string) => {
    const [, root, slug] = hash.split("/")
    return { docs: root === "docs", slug }
}
