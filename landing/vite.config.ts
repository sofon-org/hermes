// Vite: React, Tailwind v4 e alias "@" para src. Página estática, sem proxy nem rotas.
import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
    plugins: [react(), tailwindcss()],
    resolve: { alias: { "@": resolve(import.meta.dirname, "./src") } },
    server: { host: "127.0.0.1", port: 5190, strictPort: true },
})
