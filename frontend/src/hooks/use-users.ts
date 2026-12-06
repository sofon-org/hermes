// Usuários do painel de um tenant: tipo do contrato, schema do formulário e CRUD. O papel `user` enxerga só os DIDs e
// contas SIP atribuídos (ADR-0016); a senha é gerada pela API e aparece uma vez.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { z } from "zod"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { api } from "@/lib/api"
import { apiStatus } from "@/lib/api-error"
import type { ApiGet } from "@/lib/api-schema"
import i18n from "@/lib/i18n"
import { internalNoteField, notePayload, noteToForm } from "@/lib/internal-note"
import { runWithToast } from "@/lib/mutation-toast"
import type { Paginated } from "@/lib/pagination"

export type User = ApiGet<"/api/v1/users/">["records"][number]
export type UserSecret = { title: string; account: string; password: string }
export type UserStatus = User["status"]

// Rótulos traduzidos na hora do uso (o idioma muda em runtime).
export const userStatusLabel = (status: string) => i18n.t(`users:status.${status}`)
export const userRoleLabel = (role: string) => i18n.t(`users:role.${role}`)
export const userRoleLabels = (): Record<string, string> => ({
    super_admin: userRoleLabel("super_admin"),
    admin: userRoleLabel("admin"),
    user: userRoleLabel("user"),
})

// Espelha createUserSchema e updateUserSchema de backend/src/modules/users/schemas/user.schema.ts.
export const userFormSchema = z.object({
    // só o super_admin escolhe; o admin do tenant sempre cria `user` (a API recusa o resto)
    role: z.enum(["admin", "user"]),
    name: z.string().trim().min(1, "users:validation.nameRequired").max(255),
    email: z.string().trim().toLowerCase().pipe(z.email("users:validation.emailInvalid")),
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
// `tenantId` null = administradores do sistema (papel super_admin, sem empresa).
export function useUsers(tenantId: string | null, onSecret: (secret: UserSecret) => void) {
    const qc = useQueryClient()
    const [page, setPage] = useState(1)
    const [search, setSearchState] = useState("")
    const debouncedSearch = useDebouncedValue(search.trim())
    const scopeKey = tenantId ?? "admins"
    const params = {
        ...(tenantId ? { tenantId } : { role: "super_admin" }),
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch || undefined,
    }

    const { data, isLoading: loading } = useQuery({
        queryKey: ["users", scopeKey, "list", params],
        queryFn: async () => (await api.get<Paginated<User>>("/users", { params })).data,
        placeholderData: keepPreviousData,
    })

    const invalidate = () => qc.invalidateQueries({ queryKey: ["users", scopeKey] })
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
                    role: tenantId ? form.role : "super_admin",
                    tenantId,
                    ...notePayload(form),
                    // escopo só existe para o papel user; admin vê tudo e a API recusaria
                    ...(tenantId && form.role === "user"
                        ? { didIds: form.didIds, sipAccountIds: form.sipAccountIds }
                        : {}),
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
            {
                loading: i18n.t("users:toast.creating"),
                success: i18n.t("users:toast.created"),
                error: i18n.t("users:toast.createError"),
            },
            () => createMutation.mutateAsync(form),
        )
        if (!result) return false
        onSecret({
            title: i18n.t("users:secret.created"),
            account: result.user.email,
            password: result.generatedPassword,
        })
        return true
    }

    // O e-mail não muda depois de criado: só nome e escopo vão no PATCH.
    const updateUser = async (target: User, form: UserForm) =>
        (await runWithToast(
            {
                loading: i18n.t("users:toast.saving"),
                success: i18n.t("users:toast.updated"),
                error: i18n.t("users:toast.updateError"),
            },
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
                loading: i18n.t("users:toast.statusUpdating"),
                success: i18n.t(next === "active" ? "users:toast.unblocked" : "users:toast.blocked"),
                error: i18n.t("users:toast.statusError"),
            },
            () => updateMutation.mutateAsync({ id, payload: { status: next } }),
            refreshOnNotFound,
        )) !== null

    const resetPassword = async (id: string) => {
        const result = await runWithToast(
            {
                loading: i18n.t("users:toast.resetting"),
                success: i18n.t("users:toast.reset"),
                error: i18n.t("users:toast.resetError"),
            },
            () => resetMutation.mutateAsync(id),
            refreshOnNotFound,
        )
        if (!result) return false
        onSecret({
            title: i18n.t("users:secret.newPassword"),
            account: result.user.email,
            password: result.generatedPassword,
        })
        return true
    }

    const deleteUser = async (id: string) =>
        (await runWithToast(
            {
                loading: i18n.t("users:toast.deleting"),
                success: i18n.t("users:toast.deleted"),
                error: i18n.t("users:toast.deleteError"),
            },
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
