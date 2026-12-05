// Cadastro guiado de empresa: empresa, ramal (conta SIP) e número (DID com destino no ramal) em um fluxo só, com revisão
// antes de criar. Cartão por passo com transição direcional, progresso animado e pré-visualização ao vivo de como a
// empresa vai ficar. A senha do ramal aparece uma vez no fim.
import { zodResolver } from "@hookform/resolvers/zod"
import { Link } from "@tanstack/react-router"
import { ArrowRightIcon, BuildingIcon, CheckIcon, Loader2Icon, PhoneCallIcon, PhoneIncomingIcon } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useEffect, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { FormComboboxField } from "@/components/form/form-combobox-field"
import { FormSelectField } from "@/components/form/form-select-field"
import { FormSwitchField } from "@/components/form/form-switch-field"
import { FormTextField } from "@/components/form/form-text-field"
import { SecretRevealDialog } from "@/components/shared/dialogs/secret-reveal-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { useStockDids } from "@/hooks/use-dids"
import {
    didModeLabels,
    didModes,
    type OnboardingForm,
    onboardingDefaults,
    onboardingSchema,
    onboardingStepLabels,
    stepFields,
    suggestDomain,
    useOnboarding,
} from "@/hooks/use-onboarding"
import { useSystemSettings } from "@/hooks/use-system-settings"
import { useRoutePlanOptions, useTenantOptions } from "@/hooks/use-tenants"
import { cn } from "@/lib/utils"

const steps = [
    { label: "Empresa", title: "Dados da empresa", hint: "Nome, domínio SIP e limites de canais." },
    { label: "Ramal", title: "Primeiro ramal", hint: "Os outros ramais você cria depois, na página da empresa." },
    {
        label: "Número",
        title: "Número de entrada",
        hint: "O número que o cliente divulga. As chamadas tocam no ramal.",
    },
    { label: "Revisar", title: "Revisar e criar", hint: "Confira tudo. Nada é criado antes do botão final." },
]
const EASE = [0.22, 1, 0.36, 1] as const

export function OnboardingWizard() {
    const plans = useRoutePlanOptions()
    const tenants = useTenantOptions()
    const stock = useStockDids()
    const onboarding = useOnboarding()
    const reduce = useReducedMotion()
    const [step, setStep] = useState(0)
    const direction = useRef(1)
    const [secretOpen, setSecretOpen] = useState(true)
    const form = useForm<OnboardingForm>({
        resolver: zodResolver(onboardingSchema),
        defaultValues: onboardingDefaults,
        mode: "onChange",
    })
    const { control, handleSubmit, trigger, watch, setValue, getValues } = form
    const name = watch("name")
    const didMode = watch("didMode")
    const values = watch()
    const settings = useSystemSettings()
    const existingDomains = tenants.tenants.map((tenant) => tenant.sipDomain).join(",")
    const stockEmpty = !stock.loading && stock.ids.length === 0

    // o domínio acompanha o nome enquanto ainda for o último sugerido (ou estiver vazio); depois que a pessoa edita, fica como ela deixou
    const lastSuggested = useRef("")
    useEffect(() => {
        const current = getValues("sipDomain")
        if (current !== "" && current !== lastSuggested.current) return
        const next = suggestDomain(name, existingDomains ? existingDomains.split(",") : [], settings.sipBaseDomain)
        lastSuggested.current = next
        setValue("sipDomain", next)
    }, [name, existingDomains, settings.sipBaseDomain, getValues, setValue])

    // já vem escolhido: o plano padrão do servidor (primeiro acesso) ou, sem ele, o primeiro da lista
    useEffect(() => {
        if (getValues("routePlanId") || plans.ids.length === 0) return
        const preferred = settings.defaultRoutePlanId
        setValue("routePlanId", preferred && plans.ids.includes(preferred) ? preferred : (plans.ids[0] as string))
    }, [plans.ids, settings.defaultRoutePlanId, getValues, setValue])

    // sem números em estoque, o padrão passa a ser cadastrar um novo (escolher do estoque seria um beco sem saída)
    useEffect(() => {
        if (stockEmpty && getValues("didMode") === "stock") setValue("didMode", "new")
    }, [stockEmpty, getValues, setValue])

    const go = (to: number) => {
        direction.current = to > step ? 1 : -1
        setStep(to)
    }
    const next = async () => {
        if (await trigger(stepFields[step])) go(step + 1)
    }

    if (onboarding.result) {
        const { result } = onboarding
        return (
            <motion.div
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: EASE }}
                className="flex max-w-xl flex-col gap-6 rounded-2xl border p-6"
            >
                <div className="flex items-center gap-3">
                    <motion.span
                        initial={reduce ? false : { scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 380, damping: 18 }}
                        className="bg-primary/15 text-primary flex size-10 items-center justify-center rounded-full"
                    >
                        <CheckIcon className="size-5" />
                    </motion.span>
                    <div>
                        <h2 className="text-base font-medium">Empresa pronta</h2>
                        <p className="text-muted-foreground text-[13px]">
                            O ramal já pode registrar e receber chamadas.
                        </p>
                    </div>
                </div>
                <ProgressList done={onboarding.done} reduce={Boolean(reduce)} />
                <dl className="grid gap-1 rounded-xl border px-4 py-3">
                    <dt className="text-muted-foreground text-xs">Conta SIP</dt>
                    <dd className="font-mono text-xs break-all">{result.account?.sipUri}</dd>
                    {result.didNumber ? (
                        <>
                            <dt className="text-muted-foreground mt-2 text-xs">Número</dt>
                            <dd className="font-mono text-xs">{result.didNumber}</dd>
                        </>
                    ) : null}
                </dl>
                <div className="flex flex-wrap gap-2">
                    <Button render={<Link to="/tenants/$tenantId" params={{ tenantId: result.tenantId }} />}>
                        Abrir empresa
                        <ArrowRightIcon />
                    </Button>
                    <Button variant="outline" onClick={() => window.location.reload()}>
                        Cadastrar outra
                    </Button>
                </div>
                {result.password ? (
                    <SecretRevealDialog
                        open={secretOpen}
                        onOpenChange={setSecretOpen}
                        title="Senha do ramal"
                        subject={result.account?.sipUri ?? ""}
                        secret={result.password}
                    />
                ) : null}
            </motion.div>
        )
    }

    const current = steps[step] as (typeof steps)[number]
    const reviewing = step === steps.length - 1
    const slide = reduce ? 0 : 18

    return (
        <form
            onSubmit={handleSubmit(onboarding.create)}
            noValidate
            className={cn("grid gap-6", !reviewing && "lg:grid-cols-[minmax(0,1fr)_300px]", "max-w-5xl")}
        >
            <div className="flex min-w-0 flex-col gap-5">
                <Stepper step={step} reduce={Boolean(reduce)} onGo={go} />
                <section className="bg-card/40 flex flex-col gap-5 rounded-2xl border p-5 sm:p-6">
                    <header>
                        <p className="text-muted-foreground text-xs tabular-nums">
                            Passo {step + 1} de {steps.length}
                        </p>
                        <h2 className="text-base font-medium tracking-tight">{current.title}</h2>
                        <p className="text-muted-foreground mt-0.5 text-[13px]">{current.hint}</p>
                    </header>

                    <AnimatePresence mode="wait" initial={false} custom={direction.current}>
                        <motion.div
                            key={step}
                            initial={{ opacity: 0, x: slide * direction.current }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -slide * direction.current }}
                            transition={{ duration: reduce ? 0 : 0.18, ease: EASE }}
                        >
                            <FieldGroup>
                                {step === 0 ? (
                                    <>
                                        <FormTextField
                                            control={control}
                                            name="name"
                                            label="Nome da empresa"
                                            placeholder="Ex: Empresa X"
                                        />
                                        <FormTextField
                                            control={control}
                                            name="sipDomain"
                                            label="Domínio SIP"
                                            placeholder="empresax.sip.exemplo.com.br"
                                            description="Os ramais registram neste domínio. Sugerido a partir do nome."
                                        />
                                        <div className="grid grid-cols-2 gap-3">
                                            <FormTextField
                                                control={control}
                                                name="maxInbound"
                                                label="Canais de entrada"
                                                inputMode="numeric"
                                            />
                                            <FormTextField
                                                control={control}
                                                name="maxOutbound"
                                                label="Canais de saída"
                                                inputMode="numeric"
                                            />
                                        </div>
                                        <FormSelectField
                                            control={control}
                                            name="routePlanId"
                                            label="Plano de rotas"
                                            options={plans.ids}
                                            labels={plans.labels}
                                            placeholder={plans.loading ? "Carregando..." : "Escolha o plano"}
                                            disabled={plans.loading}
                                            description="Define por onde as chamadas de saída da empresa saem."
                                        />
                                    </>
                                ) : null}

                                {step === 1 ? (
                                    <>
                                        <div className="grid grid-cols-[1fr_7rem] gap-3">
                                            <FormTextField
                                                control={control}
                                                name="username"
                                                label="Usuário do ramal"
                                                description="O que o telefone usa para registrar."
                                            />
                                            <FormTextField
                                                control={control}
                                                name="areaCode"
                                                label="DDD"
                                                placeholder="11"
                                                inputMode="numeric"
                                            />
                                        </div>
                                        <FormSwitchField
                                            control={control}
                                            name="allowExternalCallerId"
                                            label="Permitir caller ID externo (BINA aberta)"
                                            description="A empresa manda o número que quiser como origem, por exemplo o do cliente final."
                                        />
                                    </>
                                ) : null}

                                {step === 2 ? (
                                    <>
                                        <FormSelectField
                                            control={control}
                                            name="didMode"
                                            label="De onde vem o número"
                                            options={didModes}
                                            labels={didModeLabels}
                                        />
                                        {didMode === "stock" ? (
                                            <FormComboboxField
                                                control={control}
                                                name="stockDidId"
                                                label="Número em estoque"
                                                searchPlaceholder="Buscar número..."
                                                emptyText="Nenhum número encontrado."
                                                options={stock.ids}
                                                labels={stock.labels}
                                                placeholder={stock.loading ? "Carregando..." : "Escolha o número"}
                                                disabled={stock.loading || stockEmpty}
                                                description={
                                                    stockEmpty
                                                        ? "Não há números em estoque. Cadastre um novo ou faça depois."
                                                        : undefined
                                                }
                                            />
                                        ) : null}
                                        {didMode === "new" ? (
                                            <FormTextField
                                                control={control}
                                                name="newNumber"
                                                label="Número (E.164)"
                                                placeholder="5511912345678"
                                                inputMode="numeric"
                                            />
                                        ) : null}
                                        {didMode !== "skip" ? (
                                            <FormSwitchField
                                                control={control}
                                                name="useAsCallerId"
                                                label="Usar como caller ID do ramal"
                                                description="As chamadas de saída do ramal saem com este número."
                                            />
                                        ) : null}
                                    </>
                                ) : null}

                                {reviewing ? (
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Summary
                                            index={0}
                                            reduce={Boolean(reduce)}
                                            title="Empresa"
                                            rows={[
                                                ["Nome", values.name],
                                                ["Domínio SIP", values.sipDomain],
                                                ["Canais", `${values.maxInbound} entrada, ${values.maxOutbound} saída`],
                                                ["Plano de rotas", plans.labels[values.routePlanId] ?? "-"],
                                            ]}
                                        />
                                        <Summary
                                            index={1}
                                            reduce={Boolean(reduce)}
                                            title="Ramal"
                                            rows={[
                                                ["Usuário", values.username],
                                                ["DDD", values.areaCode],
                                                [
                                                    "Caller ID externo",
                                                    values.allowExternalCallerId ? "Permitido" : "Não",
                                                ],
                                            ]}
                                        />
                                        <Summary
                                            index={2}
                                            reduce={Boolean(reduce)}
                                            title="Número"
                                            rows={
                                                values.didMode === "skip"
                                                    ? [["DID", "Fica para depois"]]
                                                    : [
                                                          [
                                                              "DID",
                                                              values.didMode === "stock"
                                                                  ? (stock.labels[values.stockDidId] ?? "-")
                                                                  : values.newNumber.replace(/^\+/, ""),
                                                          ],
                                                          ["Destino", `Ramal ${values.username}`],
                                                          [
                                                              "Caller ID do ramal",
                                                              values.useAsCallerId ? "Este número" : "Não definido",
                                                          ],
                                                      ]
                                            }
                                        />
                                        {onboarding.running || onboarding.done.length > 0 ? (
                                            <ProgressList done={onboarding.done} reduce={Boolean(reduce)} />
                                        ) : null}
                                        {onboarding.error ? (
                                            <Alert variant="destructive" className="md:col-span-2">
                                                <AlertDescription>{onboarding.error}</AlertDescription>
                                            </Alert>
                                        ) : null}
                                    </div>
                                ) : null}
                            </FieldGroup>
                        </motion.div>
                    </AnimatePresence>

                    <div className="flex items-center justify-between gap-2 border-t pt-4">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => go(step - 1)}
                            disabled={step === 0 || onboarding.running || onboarding.started}
                        >
                            Voltar
                        </Button>
                        {!reviewing ? (
                            <Button key="next" type="button" onClick={next}>
                                Continuar
                                <ArrowRightIcon />
                            </Button>
                        ) : (
                            // key própria: sem ela o React reaproveita o botão "Continuar" e o clique que o trouxe já envia o formulário
                            <Button key="submit" type="submit" disabled={onboarding.running}>
                                {onboarding.running ? <Loader2Icon className="animate-spin" /> : null}
                                {onboarding.error ? "Tentar de novo" : "Criar empresa"}
                            </Button>
                        )}
                    </div>
                </section>
            </div>

            {reviewing ? null : <Preview values={values} stockLabel={stock.labels[values.stockDidId]} />}
        </form>
    )
}

// Passos em pílulas: o destaque do passo atual desliza entre os passos; os já feitos voltam ao clicar.
function Stepper({ step, reduce, onGo }: { step: number; reduce: boolean; onGo: (to: number) => void }) {
    return (
        <ol aria-label="Passos" className="bg-muted/40 flex gap-1 rounded-full border p-1">
            {steps.map((item, index) => {
                const current = index === step
                const done = index < step
                return (
                    <li key={item.label} className={cn("min-w-0", current ? "flex-[2.2] sm:flex-1" : "flex-1")}>
                        <button
                            type="button"
                            disabled={!done}
                            aria-current={current ? "step" : undefined}
                            onClick={() => onGo(index)}
                            className={cn(
                                "relative flex w-full items-center justify-center gap-2 rounded-full px-2 py-2 text-sm transition-colors sm:px-3",
                                done && "text-muted-foreground hover:text-foreground cursor-pointer",
                                current && "text-foreground font-medium",
                                index > step && "text-muted-foreground/70 cursor-default",
                            )}
                        >
                            {current ? (
                                <motion.span
                                    layoutId="step-highlight"
                                    transition={
                                        reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }
                                    }
                                    className="bg-background ring-primary/50 absolute inset-0 rounded-full shadow-sm ring-1"
                                />
                            ) : null}
                            <span
                                className={cn(
                                    "relative flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] tabular-nums transition-colors",
                                    current && "bg-primary text-primary-foreground",
                                    done && "bg-primary/15 text-primary",
                                    index > step && "border",
                                )}
                            >
                                {done ? <CheckIcon className="size-3" /> : index + 1}
                            </span>
                            <span className={cn("relative truncate", !current && "hidden sm:inline")}>
                                {item.label}
                            </span>
                        </button>
                    </li>
                )
            })}
        </ol>
    )
}

// Como a empresa vai ficar, atualizado a cada tecla: ajuda a conferir o domínio, o ramal e o número antes de revisar.
function Preview({ values, stockLabel }: { values: OnboardingForm; stockLabel: string | undefined }) {
    const domain = values.sipDomain || "dominio.da.empresa"
    const number =
        values.didMode === "skip"
            ? null
            : values.didMode === "stock"
              ? (stockLabel ?? null)
              : values.newNumber.replace(/^\+/, "") || null
    return (
        <aside className="hidden lg:block">
            <div className="sticky top-4 flex flex-col gap-4 rounded-2xl border border-dashed p-5">
                <p className="text-muted-foreground text-xs">Como vai ficar</p>
                <div className="flex items-start gap-3">
                    <BuildingIcon className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                    <div className="min-w-0">
                        <p className={cn("truncate text-sm font-medium", !values.name && "text-muted-foreground")}>
                            {values.name || "Nome da empresa"}
                        </p>
                        <p className="text-muted-foreground font-mono text-xs break-all">{domain}</p>
                    </div>
                </div>
                <div className="flex items-start gap-3">
                    <PhoneCallIcon className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                    <div className="min-w-0">
                        <p className="font-mono text-xs break-all">
                            {values.username || "ramal"}@{domain}
                        </p>
                        <p className="text-muted-foreground text-xs">
                            {values.allowExternalCallerId ? "BINA aberta" : "Caller ID do próprio número"}
                        </p>
                    </div>
                </div>
                <div className="flex items-start gap-3">
                    <PhoneIncomingIcon className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                    <div className="min-w-0">
                        <p className={cn("font-mono text-xs", !number && "text-muted-foreground")}>
                            {number ?? "sem número ainda"}
                        </p>
                        {number ? (
                            <p className="text-muted-foreground text-xs">toca no ramal {values.username}</p>
                        ) : null}
                    </div>
                </div>
                <p className="text-muted-foreground border-t pt-3 text-xs tabular-nums">
                    {values.maxInbound || 0} canais de entrada, {values.maxOutbound || 0} de saída
                </p>
            </div>
        </aside>
    )
}

function Summary({
    title,
    rows,
    index,
    reduce,
}: {
    title: string
    rows: [string, string][]
    index: number
    reduce: boolean
}) {
    return (
        <motion.section
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE, delay: reduce ? 0 : index * 0.06 }}
            className="rounded-xl border"
        >
            <h3 className="border-b px-4 py-2 text-sm font-medium">{title}</h3>
            <dl className="divide-y">
                {rows.map(([label, value]) => (
                    <div key={label} className="flex items-baseline justify-between gap-4 px-4 py-2 text-sm">
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="text-right font-mono text-xs break-all">{value || "-"}</dd>
                    </div>
                ))}
            </dl>
        </motion.section>
    )
}

function ProgressList({ done, reduce }: { done: string[]; reduce: boolean }) {
    const keys = (Object.keys(onboardingStepLabels) as (keyof typeof onboardingStepLabels)[]).filter((key) =>
        done.includes(key),
    )
    return (
        <ul className="flex flex-col gap-1.5 text-sm">
            {keys.map((key, index) => (
                <motion.li
                    key={key}
                    initial={reduce ? false : { opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, ease: EASE, delay: reduce ? 0 : index * 0.07 }}
                    className="flex items-center gap-2"
                >
                    <CheckIcon className="text-primary size-4" />
                    {onboardingStepLabels[key]}
                </motion.li>
            ))}
        </ul>
    )
}
