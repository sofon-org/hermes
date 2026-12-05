// Raiz do portal da empresa cliente (admin e user): só renderiza a sub-rota.
import { createFileRoute, Outlet } from "@tanstack/react-router"

export const Route = createFileRoute("/_app/portal")({ component: Outlet })
