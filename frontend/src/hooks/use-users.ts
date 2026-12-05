// Usuários do painel de um tenant: tipo do contrato, schema do formulário e CRUD. O papel `user` enxerga só os DIDs e
// contas SIP atribuídos (ADR-0016); a senha é gerada pela API e aparece uma vez.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { z } from "zod"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { api } from "@/lib/api"
import { apiStatus } from "@/lib/api-error"
import type { ApiGet } from "@/lib/api-schema"
import { internalNoteField, notePayload, noteToForm } from "@/lib/internal-note"
import { runWithToast } from "@/lib/mutation-toast"
import type { Paginated } from "@/lib/pagination"

export type User = ApiGet<"/api/v1/users/">["records"][number]
export type UserSecret = { title: string; account: string; password: string }
export type UserStatus = User["status"]

export const userStatusLabels: Record<string, string> = { active: "Ativo", blocked: "Bloqueado", inactive: "Inativo" }
export const userRoleLabels: Record<string, string> = {
    super_admin: "Equipe interna",
    admin: "Administrador",
    user: "Usuário",
}

// Espelha createUserSchema e updateUserSchema de backend/src/modules/users/schemas/user.schema.ts.
export const userFormSchema = z.object({
    // só o super_admin escolhe; o admin do tenant sempre cria `user` (a API recusa o resto)
    role: z.enum(["admin", "user"]),
    name: z.string().trim().min(1, "Informe o nome").max(255),
    email: z.string().trim().toLowerCase().pipe(z.email("E-mail inválido")),
    didIds: z.array(z.string()),
    sipAccountIds: z.array(z.string()),
    internalNote: internalNoteField,
})
export type UserForm = z.infer<typeof userFormSchema>

export const userRoleOptions = ["user", "admin"] as const

export const userToForm = (user: User | null, canSeeNote = false): UserForm => ({
    role: user?.role === "admin" ? "admin" : "user",
    name: user?.name ?? "",
    email: user?.email ?? "",
    didIds: user?.didIds ?? [],
    sipAccountIds: user?.sipAccountIds ?? [],
    internalNote: noteToForm(user?.internalNote, canSeeNote),
})

const PAGE_SIZE = 20

// `onSecret` recebe a senha gerada (criação e reset): o backend só a devolve nessa resposta.
export function useUsers(tenantId: string, onSecret: (secret: UserSecret) => void) {
    const qc = useQueryClient()
    const [page, setPage] = useState(1)
    const [search, setSearchState] = useState("")
    const debouncedSearch = useDebouncedValue(search.trim())
    const params = { tenantId, page, limit: PAGE_SIZE, search: debouncedSearch || undefined }

    const { data, isLoading: loading } = useQuery({
        queryKey: ["users", tenantId, "list", params],
        queryFn: async () => (await api.get<Paginated<User>>("/users", { params })).data,
        placeholderData: keepPreviousData,
    })

    const invalidate = () => qc.invalidateQueries({ queryKey: ["users", tenantId] })
    const refreshOnNotFound = (err: unknown) => {
        if (apiStatus(err) === 404) void invalidate()
    }

    type WithPassword = { user: User; generatedPassword: string }
    const createMutation = useMutation({
        mutationFn: async (form: UserForm) =>
            (
                await api.post<WithPassword>("/users", {
                    name: form.name,
                    email: form.email,
                    role: form.role,
                    tenantId,
                    ...notePayload(form),
                    // escopo só existe para o papel user; admin vê tudo e a API recusaria
                    ...(form.role === "user" ? { didIds: form.didIds, sipAccountIds: form.sipAccountIds } : {}),
                })
            ).data,
        onSuccess: invalidate,
    })
    const updateMutation = useMutation({
        mutationFn: async ({
            id,
            payload,
        }: {
            id: string
            payload: Partial<Omit<UserForm, "internalNote">> & { internalNote?: string | null; status?: UserStatus }
        }) => (await api.patch<{ user: User }>(`/users/${id}`, payload)).data.user,
        onSuccess: invalidate,
    })
    const resetMutation = useMutation({
        mutationFn: async (id: string) => (await api.post<WithPassword>(`/users/${id}/reset-password`)).data,
        onSuccess: invalidate,
    })
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => api.delete(`/users/${id}`),
        onSuccess: invalidate,
    })

    const createUser = async (form: UserForm) => {
        const result = await runWithToast(
            { loading: "Criando usuário...", success: "Usuário criado", error: "Erro ao criar usuário" },
            () => createMutation.mutateAsync(form),
        )
        if (!result) return false
        onSecret({ title: "Usuário criado", account: result.user.email, password: result.generatedPassword })
        return true
    }

    // O e-mail não muda depois de criado: só nome e escopo vão no PATCH.
    const updateUser = async (target: User, form: UserForm) =>
        (await runWithToast(
            { loading: "Salvando usuário...", success: "Usuário atualizado", error: "Erro ao atualizar usuário" },
            () =>
                updateMutation.mutateAsync({
                    id: target.id,
                    payload:
                        target.role === "user"
                            ? {
                                  name: form.name,
                                  didIds: form.didIds,
                                  sipAccountIds: form.sipAccountIds,
                                  ...notePayload(form),
                              }
                            : { name: form.name, ...notePayload(form) },
                }),
            refreshOnNotFound,
        )) !== null

    const changeStatus = async (id: string, next: UserStatus) =>
        (await runWithToast(
            {
                loading: "Atualizando status...",
                success: next === "active" ? "Usuário desbloqueado" : "Usuário bloqueado",
                error: "Erro ao atualizar status",
            },
            () => updateMutation.mutateAsync({ id, payload: { status: next } }),
            refreshOnNotFound,
        )) !== null

    const resetPassword = async (id: string) => {
        const result = await runWithToast(
            { loading: "Gerando senha...", success: "Senha gerada", error: "Erro ao gerar senha" },
            () => resetMutation.mutateAsync(id),
            refreshOnNotFound,
        )
        if (!result) return false
        onSecret({ title: "Nova senha gerada", account: result.user.email, password: result.generatedPassword })
        return true
    }

    const deleteUser = async (id: string) =>
        (await runWithToast(
            { loading: "Apagando usuário...", success: "Usuário apagado", error: "Erro ao apagar usuário" },
            () => deleteMutation.mutateAsync(id),
            refreshOnNotFound,
        )) !== null

    return {
        users: data?.records ?? [],
        total: data?.total ?? 0,
        limit: data?.limit ?? PAGE_SIZE,
        page,
        setPage,
        loading,
        search,
        setSearch: (value: string) => {
            setSearchState(value)
            setPage(1)
        },
        hasFilters: search !== "",
        createUser,
        updateUser,
        changeStatus,
        resetPassword,
        deleteUser,
    }
}
