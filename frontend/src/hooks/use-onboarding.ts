// Cadastro guiado de empresa: schema único do fluxo (empresa, ramal, número) e a criação em sequência pela API, com
// retomada no passo que falhou (o que já foi criado não é criado de novo).
import { useQueryClient } from "@tanstack/react-query"
import { useRef, useState } from "react"
import { z } from "zod"
import { didNumberSchema } from "@/hooks/use-dids"
import { sipAreaCodeSchema, sipUsernameSchema } from "@/hooks/use-sip-accounts"
import { tenantFormSchema, tenantToForm, toTenantPayload } from "@/hooks/use-tenants"
import { api } from "@/lib/api"
import { apiError } from "@/lib/api-error"
import type { ApiBody, ApiRes } from "@/lib/api-schema"
import i18n from "@/lib/i18n"
import { INTERNAL_NOTE_MAX } from "@/lib/internal-note"

export const didModes = ["stock", "new", "skip"] as const
// Rótulos traduzidos na hora do uso (o idioma muda em runtime).
export const didModeLabels = (): Record<string, string> => ({
    stock: i18n.t("onboarding:didMode.stock"),
    new: i18n.t("onboarding:didMode.new"),
    skip: i18n.t("onboarding:didMode.skip"),
})

export const onboardingSchema = z
    .object({
        name: tenantFormSchema.shape.name,
        sipDomain: tenantFormSchema.shape.sipDomain,
        maxInbound: tenantFormSchema.shape.maxInbound,
        maxOutbound: tenantFormSchema.shape.maxOutbound,
        routePlanId: tenantFormSchema.shape.routePlanId,
        maxCps: tenantFormSchema.shape.maxCps,
        maxCallsPerMinute: tenantFormSchema.shape.maxCallsPerMinute,
        maxDailyMinutes: tenantFormSchema.shape.maxDailyMinutes,
        timezone: tenantFormSchema.shape.timezone,
        allowInternational: tenantFormSchema.shape.allowInternational,
        blockedPrefixes: tenantFormSchema.shape.blockedPrefixes,
        ixcContractId: tenantFormSchema.shape.ixcContractId,
        internalNote: tenantFormSchema.shape.internalNote,
        username: sipUsernameSchema,
        areaCode: sipAreaCodeSchema,
        allowExternalCallerId: z.boolean(),
        didMode: z.enum(didModes),
        stockDidId: z.string(),
        newNumber: z.string(),
        didNote: z.string().trim().max(INTERNAL_NOTE_MAX, "onboarding:validation.noteMax"),
        useAsCallerId: z.boolean(),
    })
    .superRefine((form, ctx) => {
        if (form.didMode === "stock" && !form.stockDidId)
            ctx.addIssue({ code: "custom", path: ["stockDidId"], message: "onboarding:validation.chooseNumber" })
        if (form.didMode === "new" && !didNumberSchema.safeParse(form.newNumber).success)
            ctx.addIssue({ code: "custom", path: ["newNumber"], message: "onboarding:validation.invalidE164" })
    })
export type OnboardingForm = z.infer<typeof onboardingSchema>

const tenantDefaults = tenantToForm(null, true)

export const onboardingDefaults: OnboardingForm = {
    name: "",
    sipDomain: "",
    maxInbound: "10",
    maxOutbound: "10",
    routePlanId: "",
    // limites, fuso e restrições começam nos mesmos padrões do formulário de edição
    maxCps: tenantDefaults.maxCps,
    maxCallsPerMinute: tenantDefaults.maxCallsPerMinute,
    maxDailyMinutes: tenantDefaults.maxDailyMinutes,
    timezone: tenantDefaults.timezone,
    allowInternational: tenantDefaults.allowInternational,
    blockedPrefixes: tenantDefaults.blockedPrefixes,
    ixcContractId: tenantDefaults.ixcContractId,
    internalNote: tenantDefaults.internalNote,
    username: "1000",
    areaCode: "",
    allowExternalCallerId: false,
    didMode: "stock",
    stockDidId: "",
    newNumber: "",
    didNote: "",
    useAsCallerId: true,
}

// Campos do passo 1 escondidos em "Opções avançadas" (abrem sozinhos se tiverem erro).
export const advancedFields: (keyof OnboardingForm)[] = [
    "maxCps",
    "maxCallsPerMinute",
    "maxDailyMinutes",
    "timezone",
    "allowInternational",
    "blockedPrefixes",
    "ixcContractId",
    "internalNote",
]

// Campos validados em cada passo antes de avançar.
export const stepFields: Record<number, (keyof OnboardingForm)[]> = {
    0: [
        "name",
        "sipDomain",
        "maxInbound",
        "maxOutbound",
        "routePlanId",
        "maxCps",
        "maxCallsPerMinute",
        "maxDailyMinutes",
        "timezone",
        "allowInternational",
        "blockedPrefixes",
        "ixcContractId",
        "internalNote",
    ],
    1: ["username", "areaCode"],
    2: ["didMode", "stockDidId", "newNumber", "didNote"],
}

const slugify = (text: string) =>
    text
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "")
        .slice(0, 40)

// Sugere o domínio SIP: nome sem acento e espaço + o domínio base do servidor (definido no primeiro acesso) ou, sem ele, o
// sufixo dos domínios já cadastrados (ex: "voip.exemplo.com.br"). Se o domínio já é de outra empresa, numera: nome2, nome3...
export const suggestDomain = (name: string, existingDomains: string[], baseDomain?: string | null) => {
    const slug = slugify(name)
    const suffix = baseDomain || existingDomains.map((domain) => domain.split(".").slice(1).join(".")).find(Boolean)
    if (!slug || !suffix) return ""
    const taken = new Set(existingDomains.map((domain) => domain.toLowerCase()))
    let candidate = `${slug}.${suffix}`
    for (let n = 2; taken.has(candidate.toLowerCase()); n++) candidate = `${slug}${n}.${suffix}`
    return candidate
}

export type OnboardingStep = "tenant" | "account" | "did" | "caller-id"
export const onboardingSteps: OnboardingStep[] = ["tenant", "account", "did", "caller-id"]
export const onboardingStepLabel = (step: OnboardingStep) => i18n.t(`onboarding:progress.${step}`)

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
                const { data } = await api.post<ApiRes<"/api/v1/tenants/", "post", 201>>(
                    "/tenants",
                    toTenantPayload(form) satisfies ApiBody<"/api/v1/tenants/", "post">,
                )
                p.tenantId = data.tenant.id
            }
            finishStep("tenant")

            current = "account"
            if (!p.accountId) {
                const { data } = await api.post<ApiRes<"/api/v1/tenants/{tenantId}/sip-accounts/", "post", 201>>(
                    `/tenants/${p.tenantId}/sip-accounts`,
                    {
                        username: form.username,
                        authType: "digest",
                        areaCode: form.areaCode,
                        maxInbound: null,
                        maxOutbound: null,
                        routePlanId: null,
                        callerIdDidId: null,
                        allowExternalCallerId: form.allowExternalCallerId,
                        addresses: [],
                    } satisfies ApiBody<"/api/v1/tenants/{tenantId}/sip-accounts/", "post">,
                )
                p.accountId = data.sipAccount.id
                p.sipUri = data.sipAccount.sipUri
                p.password = data.generatedPassword ?? undefined
            }
            finishStep("account")

            let didNumber: string | null = null
            if (form.didMode !== "skip") {
                current = "did"
                const destination = { destinationType: "sip_account", destinationSipAccountId: p.accountId } as const
                if (!p.didId) {
                    if (form.didMode === "stock") {
                        const { data } = await api.patch<ApiRes<"/api/v1/dids/{id}", "patch", 200>>(
                            `/dids/${form.stockDidId}`,
                            { tenantId: p.tenantId, ...destination } satisfies ApiBody<"/api/v1/dids/{id}", "patch">,
                        )
                        p.didId = data.did.id
                        didNumber = data.did.number
                    } else {
                        const { data } = await api.post<ApiRes<"/api/v1/dids/", "post", 201>>("/dids", {
                            number: didNumberSchema.parse(form.newNumber),
                            tenantId: p.tenantId,
                            ...destination,
                            destinationAddress: null,
                            destinationPort: null,
                            ...(form.didNote ? { internalNote: form.didNote } : {}),
                        } satisfies ApiBody<"/api/v1/dids/", "post">)
                        p.didId = data.did.id
                        didNumber = data.did.number
                    }
                }
                finishStep("did")

                if (form.useAsCallerId) {
                    current = "caller-id"
                    await api.patch(`/tenants/${p.tenantId}/sip-accounts/${p.accountId}`, {
                        callerIdDidId: p.didId,
                    } satisfies ApiBody<"/api/v1/tenants/{tenantId}/sip-accounts/{id}", "patch">)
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
            setError(
                `${i18n.t(`onboarding:failure.${current}`)}: ${apiError(err, i18n.t("onboarding:failure.unexpected"))}`,
            )
            void qc.invalidateQueries()
        } finally {
            setRunning(false)
        }
    }

    return { create, running, error, done, result, started: progress.current.tenantId !== undefined }
}
