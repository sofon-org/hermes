// Cadastro guiado de empresa: schema único do fluxo (empresa, ramal, número) e a criação em sequência pela API, com
// retomada no passo que falhou (o que já foi criado não é criado de novo).
import { useQueryClient } from "@tanstack/react-query"
import { useRef, useState } from "react"
import { z } from "zod"
import { didNumberSchema } from "@/hooks/use-dids"
import { sipAreaCodeSchema, sipUsernameSchema } from "@/hooks/use-sip-accounts"
import { tenantFormSchema } from "@/hooks/use-tenants"
import { api } from "@/lib/api"
import { apiError } from "@/lib/api-error"

export const didModes = ["stock", "new", "skip"] as const
export const didModeLabels: Record<string, string> = {
    stock: "Usar um número do estoque",
    new: "Cadastrar um número novo",
    skip: "Fazer depois",
}

export const onboardingSchema = z
    .object({
        name: tenantFormSchema.shape.name,
        sipDomain: tenantFormSchema.shape.sipDomain,
        maxInbound: tenantFormSchema.shape.maxInbound,
        maxOutbound: tenantFormSchema.shape.maxOutbound,
        routePlanId: tenantFormSchema.shape.routePlanId,
        username: sipUsernameSchema,
        areaCode: sipAreaCodeSchema,
        allowExternalCallerId: z.boolean(),
        didMode: z.enum(didModes),
        stockDidId: z.string(),
        newNumber: z.string(),
        useAsCallerId: z.boolean(),
    })
    .superRefine((form, ctx) => {
        if (form.didMode === "stock" && !form.stockDidId)
            ctx.addIssue({ code: "custom", path: ["stockDidId"], message: "Escolha o número" })
        if (form.didMode === "new" && !didNumberSchema.safeParse(form.newNumber).success)
            ctx.addIssue({ code: "custom", path: ["newNumber"], message: "Número E.164 inválido (ex: 5511912345678)" })
    })
export type OnboardingForm = z.infer<typeof onboardingSchema>

export const onboardingDefaults: OnboardingForm = {
    name: "",
    sipDomain: "",
    maxInbound: "10",
    maxOutbound: "10",
    routePlanId: "",
    username: "1001",
    areaCode: "",
    allowExternalCallerId: false,
    didMode: "stock",
    stockDidId: "",
    newNumber: "",
    useAsCallerId: true,
}

// Campos validados em cada passo antes de avançar.
export const stepFields: Record<number, (keyof OnboardingForm)[]> = {
    0: ["name", "sipDomain", "maxInbound", "maxOutbound", "routePlanId"],
    1: ["username", "areaCode"],
    2: ["didMode", "stockDidId", "newNumber"],
}

const slugify = (text: string) =>
    text
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "")
        .slice(0, 40)

// Sugere o domínio SIP: nome sem acento e espaço + o domínio base do servidor (definido no primeiro acesso) ou, sem ele, o
// sufixo dos domínios já cadastrados (ex: "voip.exemplo.com.br").
export const suggestDomain = (name: string, existingDomains: string[], baseDomain?: string | null) => {
    const slug = slugify(name)
    const suffix = baseDomain || existingDomains.map((domain) => domain.split(".").slice(1).join(".")).find(Boolean)
    return slug && suffix ? `${slug}.${suffix}` : ""
}

export type OnboardingStep = "tenant" | "account" | "did" | "caller-id"
export const onboardingStepLabels: Record<OnboardingStep, string> = {
    tenant: "Empresa criada",
    account: "Ramal criado",
    did: "Número atribuído ao ramal",
    "caller-id": "Número definido como caller ID do ramal",
}

const onboardingFailureLabels: Record<OnboardingStep, string> = {
    tenant: "Não foi possível criar a empresa",
    account: "A empresa foi criada, mas o ramal não",
    did: "A empresa e o ramal foram criados, mas o número não foi atribuído",
    "caller-id": "Tudo foi criado, mas o número não virou caller ID do ramal",
}

export type OnboardingResult = {
    tenantId: string
    account: { id: string; sipUri: string; username: string } | null
    password: string | null
    didNumber: string | null
}

type Progress = { tenantId?: string; accountId?: string; sipUri?: string; password?: string; didId?: string }

export function useOnboarding() {
    const qc = useQueryClient()
    const progress = useRef<Progress>({})
    const [done, setDone] = useState<OnboardingStep[]>([])
    const [running, setRunning] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [result, setResult] = useState<OnboardingResult | null>(null)

    const finishStep = (step: OnboardingStep) => setDone((list) => (list.includes(step) ? list : [...list, step]))

    const create = async (form: OnboardingForm) => {
        const p = progress.current
        setRunning(true)
        setError(null)
        let current: OnboardingStep = "tenant"
        try {
            if (!p.tenantId) {
                const { data } = await api.post<{ tenant: { id: string } }>("/tenants", {
                    name: form.name,
                    sipDomain: form.sipDomain,
                    maxInbound: Number(form.maxInbound),
                    maxOutbound: Number(form.maxOutbound),
                    routePlanId: form.routePlanId,
                    ixcContractId: null,
                })
                p.tenantId = data.tenant.id
            }
            finishStep("tenant")

            current = "account"
            if (!p.accountId) {
                const { data } = await api.post<{
                    sipAccount: { id: string; sipUri: string }
                    generatedPassword: string | null
                }>(`/tenants/${p.tenantId}/sip-accounts`, {
                    username: form.username,
                    authType: "digest",
                    areaCode: form.areaCode,
                    maxInbound: null,
                    maxOutbound: null,
                    routePlanId: null,
                    callerIdDidId: null,
                    allowExternalCallerId: form.allowExternalCallerId,
                    addresses: [],
                })
                p.accountId = data.sipAccount.id
                p.sipUri = data.sipAccount.sipUri
                p.password = data.generatedPassword ?? undefined
            }
            finishStep("account")

            let didNumber: string | null = null
            if (form.didMode !== "skip") {
                current = "did"
                const destination = { destinationType: "sip_account", destinationSipAccountId: p.accountId }
                if (!p.didId) {
                    if (form.didMode === "stock") {
                        const { data } = await api.patch<{ did: { id: string; number: string } }>(
                            `/dids/${form.stockDidId}`,
                            { tenantId: p.tenantId, ...destination },
                        )
                        p.didId = data.did.id
                        didNumber = data.did.number
                    } else {
                        const { data } = await api.post<{ did: { id: string; number: string } }>("/dids", {
                            number: didNumberSchema.parse(form.newNumber),
                            tenantId: p.tenantId,
                            ...destination,
                            destinationAddress: null,
                            destinationPort: null,
                        })
                        p.didId = data.did.id
                        didNumber = data.did.number
                    }
                }
                finishStep("did")

                if (form.useAsCallerId) {
                    current = "caller-id"
                    await api.patch(`/tenants/${p.tenantId}/sip-accounts/${p.accountId}`, { callerIdDidId: p.didId })
                    finishStep("caller-id")
                }
            }

            void qc.invalidateQueries()
            setResult({
                tenantId: p.tenantId as string,
                account: { id: p.accountId as string, sipUri: p.sipUri ?? "", username: form.username },
                password: p.password ?? null,
                didNumber,
            })
        } catch (err) {
            // o que já foi criado fica guardado: tentar de novo continua do passo que falhou
            setError(`${onboardingFailureLabels[current]}: ${apiError(err, "erro inesperado")}`)
            void qc.invalidateQueries()
        } finally {
            setRunning(false)
        }
    }

    return { create, running, error, done, result, started: progress.current.tenantId !== undefined }
}
