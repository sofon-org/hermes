// Layout de Planos de rota: só renderiza a sub-página (lista ou detalhe).
import { createFileRoute, Outlet } from "@tanstack/react-router"

export const Route = createFileRoute("/_app/route-plans")({ component: Outlet })
