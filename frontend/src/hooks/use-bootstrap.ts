// Primeiro acesso do servidor (POST /bootstrap): estado (precisa ou não), schema do assistente e envio.
// Com o banco sem nenhum usuário o login manda para /setup; depois do primeiro super_admin a rota some.
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { z } from "zod"
import { type AuthUser, meQueryOptions } from "@/hooks/use-auth"
import { api } from "@/lib/api"
import { apiError } from "@/lib/api-error"
import i18n from "@/lib/i18n"

export type BootstrapStatus = { needed: boolean; tokenRequired: boolean }

// API fora do ar não pode prender o login: sem resposta, assume que não precisa de setup.
export const fetchBootstrapStatus = async (): Promise<BootstrapStatus> =>
    (await api.get<{ status: BootstrapStatus }>("/bootstrap/status", { silent401: true })).data.status

export const MIN_ADMIN_PASSWORD = 12

// Espelha bootstrapSchema de backend/src/modules/bootstrap/schemas/bootstrap.schema.ts.
export const bootstrapFormSchema = z
    .object({
        name: z.string().trim().min(1, "auth:setup.validation.nameRequired").max(255),
        email: z.string().trim().toLowerCase().pipe(z.email("auth:setup.validation.emailInvalid")),
        password: z.string().min(MIN_ADMIN_PASSWORD, "auth:setup.validation.passwordMin").max(256),
        confirmPassword: z.string(),
        sipBaseDomain: z
            .string()
            .trim()
            .toLowerCase()
            .regex(
                /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/,
                "auth:setup.validation.domainInvalid",
            ),
        routePlanName: z.string().trim().min(1, "auth:setup.validation.routePlanRequired").max(255),
        // só quando o servidor exige (BOOTSTRAP_TOKEN)
        token: z.string().trim(),
    })
    .refine((form) => form.password === form.confirmPassword, {
        path: ["confirmPassword"],
        message: "auth:setup.validation.passwordsMismatch",
    })
export type BootstrapForm = z.infer<typeof bootstrapFormSchema>

export const bootstrapDefaults: BootstrapForm = {
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    sipBaseDomain: "",
    routePlanName: "Padrão",
    token: "",
}

export const toBootstrapPayload = (form: BootstrapForm) => ({
    name: form.name,
    email: form.email,
    password: form.password,
    sipBaseDomain: form.sipBaseDomain,
    routePlanName: form.routePlanName,
})

export function useBootstrap() {
    const qc = useQueryClient()
    const mutation = useMutation({
        mutationFn: async (form: BootstrapForm) =>
            (
                await api.post<{ user: AuthUser }>("/bootstrap", toBootstrapPayload(form), {
                    skipRefresh: true,
                    headers: form.token ? { "x-bootstrap-token": form.token } : undefined,
                })
            ).data.user,
        // a API já abre a sessão (cookies): o app entra logado, sem passar pelo login
        onSuccess: (user) => qc.setQueryData(meQueryOptions.queryKey, user),
    })

    const submit = async (form: BootstrapForm) => {
        try {
            await mutation.mutateAsync(form)
            return true
        } catch (err) {
            toast.error(apiError(err, i18n.t("auth:setup.error")))
            return false
        }
    }
    return { submit, submitting: mutation.isPending }
}
