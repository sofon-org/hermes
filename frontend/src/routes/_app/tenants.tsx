// Layout de /tenants: só renderiza a rota filha (listagem ou detalhe).
import { createFileRoute, Outlet } from "@tanstack/react-router"

export const Route = createFileRoute("/_app/tenants")({ component: Outlet })
