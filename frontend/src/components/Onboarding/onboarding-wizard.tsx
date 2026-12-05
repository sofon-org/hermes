// Cadastro guiado de empresa: empresa, ramal (conta SIP) e número (DID com destino no ramal) em um fluxo só, com revisão
// antes de criar. Cartão por passo com transição direcional, progresso animado e pré-visualização ao vivo de como a
// empresa vai ficar. A senha do ramal aparece uma vez no fim.
import { zodResolver } from "@hookform/resolvers/zod"
import { Link } from "@tanstack/react-router"
import type { LucideIcon } from "lucide-react"
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    BuildingIcon,
    CheckIcon,
    Loader2Icon,
    PencilIcon,
    PhoneCallIcon,
    PhoneIncomingIcon,
} from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useEffect, useRef, useState } from "react"
import { type Resolver, useForm } from "react-hook-form"
import { FormComboboxField } from "@/components/form/form-combobox-field"
import { FormSelectField } from "@/components/form/form-select-field"
import { FormSwitchField } from "@/components/form/form-switch-field"
import { FormTextField } from "@/components/form/form-text-field"
import { FormTextareaField } from "@/components/form/form-textarea-field"
import { PageHeader } from "@/components/shared/layout/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { didNumberSchema, findDidByNumber, useStockDids } from "@/hooks/use-dids"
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
import { OnboardingSuccess } from "./onboarding-success"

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
    // domínio (minúsculo) -> nome da empresa que já o usa; o ref deixa o resolver sempre ler a lista atual
    const takenDomains = useRef(new Map<string, string>())
    takenDomains.current = new Map(tenants.tenants.map((tenant) => [tenant.sipDomain.toLowerCase(), tenant.name]))
    const resolver: Resolver<OnboardingForm> = async (formValues, context, options) => {
        const result = await zodResolver(onboardingSchema)(formValues, context, options)
        const owner = takenDomains.current.get(formValues.sipDomain.trim().toLowerCase())
        if (!owner || result.errors.sipDomain) return result
        const errors = { ...result.errors, sipDomain: { type: "conflict", message: `Domínio já em uso por ${owner}` } }
        return { values: {}, errors }
    }
    const form = useForm<OnboardingForm>({
        resolver,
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
        // sugestão nova revalida só se já havia erro: senão um "inválido" antigo ficaria na tela com o valor já corrigido
        setValue("sipDomain", next, { shouldValidate: form.getFieldState("sipDomain").invalid })
    }, [name, existingDomains, settings.sipBaseDomain, getValues, setValue, form])

    // já vem escolhido: o plano padrão do servidor (primeiro acesso) ou, sem ele, o primeiro da lista
    useEffect(() => {
        if (getValues("routePlanId") || plans.ids.length === 0) return
        const preferred = settings.defaultRoutePlanId
        setValue("routePlanId", preferred && plans.ids.includes(preferred) ? preferred : (plans.ids[0] as string))
    }, [plans.ids, settings.defaultRoutePlanId, getValues, setValue])

    // com números em estoque já vem "do estoque"; sem eles, "cadastrar novo" (escolher do estoque vazio seria um beco sem saída).
    // Só mexe enquanto a pessoa não escolheu: o modo atual ainda é o inicial ou o último automático.
    const autoDidMode = useRef<string | null>(null)
    useEffect(() => {
        if (stock.loading) return
        const wanted = stock.ids.length > 0 ? "stock" : "new"
        const current = getValues("didMode")
        if (current !== (autoDidMode.current ?? onboardingDefaults.didMode)) return
        if (current !== wanted) setValue("didMode", wanted)
        autoDidMode.current = wanted
    }, [stock.loading, stock.ids.length, getValues, setValue])

    // ao trocar de passo o foco vai para o primeiro campo, assim dá para seguir só no teclado
    const focusFirstField = useRef(false)
    const go = (to: number) => {
        direction.current = to > step ? 1 : -1
        focusFirstField.current = true
        setStep(to)
    }
    const [checking, setChecking] = useState(false)
    // número novo: confere antes de avançar se ele já existe (no estoque ou em outra empresa)
    const numberTaken = async () => {
        if (step !== 2 || getValues("didMode") !== "new") return false
        const number = didNumberSchema.parse(getValues("newNumber"))
        const existing = await findDidByNumber(number).catch(() => null)
        if (!existing) return false
        const message = existing.tenantId
            ? "Este número já está em uso por outra empresa"
            : 'Este número já está no estoque: escolha "Número do estoque"'
        form.setError("newNumber", { type: "conflict", message }, { shouldFocus: true })
        return true
    }
    const next = async () => {
        if (checking || !(await trigger(stepFields[step]))) return
        setChecking(true)
        try {
            if (!(await numberTaken())) go(step + 1)
        } finally {
            setChecking(false)
        }
    }

    if (onboarding.result) {
        return <OnboardingSuccess result={onboarding.result} companyName={name.trim()} />
    }

    const current = steps[step] as (typeof steps)[number]
    const reviewing = step === steps.length - 1
    const slide = reduce ? 0 : 18

    return (
        <>
            <Link
                to="/tenants"
                search={{}}
                className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1 text-xs"
            >
                <ArrowLeftIcon className="size-3.5" />
                Tenants
            </Link>
            <PageHeader
                title="Nova empresa"
                description="Cadastro guiado: empresa, ramal e número em um fluxo só. Revise tudo antes de criar."
            />
            <form
                onSubmit={handleSubmit(onboarding.create, (errors) => {
                    // erro de um passo anterior: volta para ele em vez de falhar em silêncio na revisão
                    const target = Object.keys(stepFields)
                        .map(Number)
                        .find((index) => stepFields[index]?.some((field) => field in errors))
                    if (target !== undefined) go(target)
                })}
                // Sem botão de envio nos passos 1 a 3 o navegador ignora o Enter: avançamos o passo aqui, só em campo de texto
                onKeyDown={(event) => {
                    if (event.key !== "Enter" || reviewing || !(event.target instanceof HTMLInputElement)) return
                    event.preventDefault()
                    void next()
                }}
                noValidate
                className={cn("grid gap-6", reviewing ? "max-w-3xl" : "max-w-5xl lg:grid-cols-[minmax(0,1fr)_300px]")}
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
                                // roda quando o passo novo monta (depois da saída do antigo): foca o primeiro campo dele
                                ref={(element) => {
                                    if (!element || !focusFirstField.current) return
                                    focusFirstField.current = false
                                    element
                                        .querySelector<HTMLElement>(
                                            "input:not([disabled]), textarea, [role='combobox']",
                                        )
                                        ?.focus({ preventScroll: true })
                                }}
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
                                                <>
                                                    <FormTextField
                                                        control={control}
                                                        name="newNumber"
                                                        label="Número (E.164)"
                                                        placeholder="5511912345678"
                                                        inputMode="numeric"
                                                        digitsOnly
                                                    />
                                                    <FormTextareaField
                                                        control={control}
                                                        name="didNote"
                                                        label="Observação (opcional)"
                                                        placeholder="Ex: operadora, contrato, quem pediu"
                                                        description="Só a equipe vê. Fica salva no número."
                                                    />
                                                </>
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
                                            <CompanyHeader
                                                reduce={Boolean(reduce)}
                                                name={values.name}
                                                domain={values.sipDomain}
                                                chips={[
                                                    `${values.maxInbound} canais de entrada`,
                                                    `${values.maxOutbound} de saída`,
                                                    `Plano ${plans.labels[values.routePlanId] ?? "-"}`,
                                                ]}
                                                onEdit={() => go(0)}
                                            />
                                            <ReviewCard
                                                index={1}
                                                reduce={Boolean(reduce)}
                                                icon={PhoneCallIcon}
                                                title="Ramal"
                                                headline={values.username}
                                                detail={`DDD ${values.areaCode}, ${values.allowExternalCallerId ? "caller ID externo permitido" : "sem caller ID externo"}, senha gerada ao criar`}
                                                onEdit={() => go(1)}
                                            />
                                            <ReviewCard
                                                index={2}
                                                reduce={Boolean(reduce)}
                                                icon={PhoneIncomingIcon}
                                                title="Número"
                                                headline={
                                                    values.didMode === "skip"
                                                        ? "Fica para depois"
                                                        : values.didMode === "stock"
                                                          ? (stock.labels[values.stockDidId] ?? "-")
                                                          : values.newNumber.replace(/^\+/, "")
                                                }
                                                mono={values.didMode !== "skip"}
                                                detail={
                                                    values.didMode === "skip"
                                                        ? "Atribua um número depois, na página da empresa"
                                                        : `Toca no ramal ${values.username}${values.useAsCallerId ? " e vira o caller ID dele" : ""}`
                                                }
                                                onEdit={() => go(2)}
                                            />
                                            {onboarding.running || onboarding.done.length > 0 ? (
                                                <div className="md:col-span-2">
                                                    <ProgressList done={onboarding.done} reduce={Boolean(reduce)} />
                                                </div>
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
                                <Button key="next" type="button" onClick={next} disabled={checking}>
                                    {checking ? "Verificando..." : "Continuar"}
                                    {checking ? <Loader2Icon className="animate-spin" /> : <ArrowRightIcon />}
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
        </>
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
                                "relative flex w-full items-center justify-center gap-1.5 rounded-full px-2 py-1 text-xs transition-colors sm:px-3",
                                done && "text-muted-foreground hover:text-foreground cursor-pointer",
                                current && "text-primary-foreground font-medium",
                                index > step && "text-muted-foreground/70 cursor-default",
                            )}
                        >
                            {current ? (
                                <motion.span
                                    layoutId="step-highlight"
                                    transition={
                                        reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }
                                    }
                                    className="bg-primary absolute inset-0 rounded-full shadow-sm"
                                />
                            ) : null}
                            <span
                                className={cn(
                                    "relative flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] tabular-nums transition-colors",
                                    current && "bg-primary-foreground text-primary font-semibold",
                                    done && "bg-primary/30 text-emerald-700 dark:text-emerald-300",
                                    index > step && "border",
                                )}
                            >
                                {done ? <CheckIcon className="size-2.5" /> : index + 1}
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

const editButtonClass =
    "text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors"

function EditButton({ onClick, label }: { onClick: () => void; label: string }) {
    return (
        <button type="button" onClick={onClick} aria-label={`Editar ${label}`} className={editButtonClass}>
            <PencilIcon className="size-3" />
            Editar
        </button>
    )
}

// Ficha da empresa: identidade em destaque, com o domínio e os limites em chips.
function CompanyHeader({
    name,
    domain,
    chips,
    onEdit,
    reduce,
}: {
    name: string
    domain: string
    chips: string[]
    onEdit: () => void
    reduce: boolean
}) {
    return (
        <motion.section
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="flex items-center gap-3 md:col-span-2"
        >
            <div className="bg-primary text-primary-foreground grid size-11 shrink-0 place-items-center rounded-xl text-lg font-semibold uppercase">
                {name.trim().charAt(0) || "?"}
            </div>
            <div className="min-w-0 flex-1">
                <p className="truncate text-lg leading-tight font-semibold tracking-tight">{name}</p>
                <p className="text-muted-foreground truncate font-mono text-xs">{domain}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                    {chips.map((chip) => (
                        <span
                            key={chip}
                            className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-[11px]"
                        >
                            {chip}
                        </span>
                    ))}
                </div>
            </div>
            <EditButton onClick={onEdit} label="empresa" />
        </motion.section>
    )
}

function ReviewCard({
    icon: Icon,
    title,
    headline,
    detail,
    mono = true,
    onEdit,
    index,
    reduce,
}: {
    icon: LucideIcon
    title: string
    headline: string
    detail: string
    mono?: boolean
    onEdit: () => void
    index: number
    reduce: boolean
}) {
    return (
        <motion.section
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE, delay: reduce ? 0 : index * 0.06 }}
            className="bg-muted/50 rounded-xl border p-3"
        >
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm font-medium">
                    <span className="bg-primary/20 grid size-7 place-items-center rounded-lg text-emerald-600 dark:text-emerald-400">
                        <Icon className="size-3.5" />
                    </span>
                    {title}
                </div>
                <EditButton onClick={onEdit} label={title.toLowerCase()} />
            </div>
            <p className={cn("mt-3 mb-0.5 text-base break-all", mono && "font-mono")}>{headline}</p>
            <p className="text-muted-foreground text-xs">{detail}</p>
        </motion.section>
    )
}

function ProgressList({ done, reduce }: { done: string[]; reduce: boolean }) {
    const keys = (Object.keys(onboardingStepLabels) as (keyof typeof onboardingStepLabels)[]).filter((key) =>
        done.includes(key),
    )
    return (
        <ul className="mx-auto flex w-fit flex-col gap-1.5 text-left text-sm">
            {keys.map((key, index) => (
                <motion.li
                    key={key}
                    initial={reduce ? false : { opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, ease: EASE, delay: reduce ? 0 : index * 0.07 }}
                    className="flex items-center gap-2"
                >
                    <CheckIcon className="size-4 text-emerald-600 dark:text-emerald-400" />
                    {onboardingStepLabels[key]}
                </motion.li>
            ))}
        </ul>
    )
}
