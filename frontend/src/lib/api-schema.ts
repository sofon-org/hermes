// Tipos de resposta derivados do contrato OpenAPI do backend (`bun run api:types` regenera src/lib/api-types.ts a partir de
// backend/openapi.json, que sai de `bun run openapi:export` no backend). O backend manda, o frontend só lê daqui.
import type { paths } from "./api-types"

type OkBody<Operation> = Operation extends { responses: { 200: { content: { "application/json": infer Body } } } }
    ? Body
    : never

// Corpo JSON do 200 de um GET do contrato, pela rota como está no OpenAPI (`/api/v1/...` com `{param}`).
export type ApiGet<Path extends keyof paths> = paths[Path] extends { get: infer Operation } ? OkBody<Operation> : never

type Operations<Path extends keyof paths> = paths[Path]

// Corpo JSON de uma resposta de qualquer método do contrato (ex: `ApiRes<"/api/v1/tenants/", "post", 201>`).
export type ApiRes<
    Path extends keyof paths,
    Method extends keyof Operations<Path>,
    Status extends number,
> = Operations<Path>[Method] extends { responses: infer Responses }
    ? Status extends keyof Responses
        ? Responses[Status] extends { content: { "application/json": infer Body } }
            ? Body
            : never
        : never
    : never

// Corpo JSON que o contrato espera na requisição (POST, PATCH): use com `satisfies` para o compilador apontar campo a mais, a menos ou de tipo errado.
export type ApiBody<
    Path extends keyof paths,
    Method extends keyof Operations<Path>,
> = Operations<Path>[Method] extends {
    requestBody: { content: { "application/json": infer Body } }
}
    ? Body
    : never
