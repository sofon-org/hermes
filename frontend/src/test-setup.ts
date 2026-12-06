// Setup do Vitest: matchers do jest-dom e limpeza do DOM entre testes.
import "@testing-library/jest-dom/vitest"
import { cleanup } from "@testing-library/react"
import { afterEach } from "vitest"
import "@/lib/i18n"

afterEach(() => cleanup())
