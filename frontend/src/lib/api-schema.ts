// Tipos de resposta derivados do contrato OpenAPI do backend (`bun run api:types` regenera src/lib/api-types.ts a partir de
// backend/openapi.json, que sai de `bun run openapi:export` no backend). O backend manda, o frontend só lê daqui.
import type { paths } from "./api-types"

type OkBody<Operation> = Operation extends { responses: { 200: { content: { "application/json": infer Body } } } }
    ? Body
    : never

// Corpo JSON do 200 de um GET do contrato, pela rota como está no OpenAPI (`/api/v1/...` com `{param}`).
export type ApiGet<Path extends keyof paths> = paths[Path] extends { get: infer Operation } ? OkBody<Operation> : never
