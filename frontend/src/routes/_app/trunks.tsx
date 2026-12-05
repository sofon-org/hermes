// Layout de /trunks: só renderiza a sub-página.
import { createFileRoute, Outlet } from "@tanstack/react-router"

export const Route = createFileRoute("/_app/trunks")({ component: Outlet })
