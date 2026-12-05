// Vite: React, Tailwind v4, rotas file-based do TanStack Router e alias "@" para src. Testes com Vitest em jsdom.
// O proxy /api manda as chamadas para a API local: o painel e a API ficam na mesma origem, sem CORS.
import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import { tanstackRouter } from "@tanstack/router-plugin/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

export default defineConfig({
    plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react(), tailwindcss()],
    resolve: { alias: { "@": resolve(import.meta.dirname, "./src") } },
    // 127.0.0.1 e não localhost: cookies de localhost não separam por porta e a sessão de outro app local (crm) sobrescreve a do Hermes
    server: { host: "127.0.0.1", port: 5180, strictPort: true, proxy: { "/api": process.env.API_URL ?? "http://localhost:3334" } },
    test: {
        environment: "jsdom",
        globals: false,
        setupFiles: ["./src/test-setup.ts"],
        css: false,
    },
})
