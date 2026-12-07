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
    ChevronDownIcon,
    Loader2Icon,
    PencilIcon,
    PhoneCallIcon,
    PhoneIncomingIcon,
} from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useEffect, useMemo, useRef, useState } from "react"
import { type Resolver, useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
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
    advancedFields,
    didModeLabels,
    didModes,
    type OnboardingForm,
    onboardingDefaults,
    onboardingSchema,
    onboardingStepLabel,
    onboardingSteps,
    stepFields,
    suggestDomain,
    useOnboarding,
} from "@/hooks/use-onboarding"
import { useSystemSettings } from "@/hooks/use-system-settings"
import { useRoutePlanOptions, useTenantOptions } from "@/hooks/use-tenants"
import i18n from "@/lib/i18n"
import { timeZoneIds, timeZoneLabels } from "@/lib/time-zone"
import { cn } from "@/lib/utils"
import { OnboardingSuccess } from "./onboarding-success"

const steps = ["company", "account", "number", "review"] as const
const EASE = [0.22, 1, 0.36, 1] as const

export function OnboardingWizard() {
    const { t } = useTranslation("onboarding")
    const { t: tt } = useTranslation("tenants")
    // a lista de fusos tem uns 400 itens: monta uma vez
    const timeZoneOptions = useMemo(() => timeZoneIds(), [])
    const timeZoneNames = useMemo(() => timeZoneLabels(), [])
    const plans = useRoutePlanOptions()
    const tenants = useTenantOptions()
    const stock = useStockDids()
    const onboarding = useOnboarding()
    const reduce = useReducedMotion()
    const [step, setStep] = useState(0)
    const [advanced, setAdvanced] = useState(false)
    const direction = useRef(1)
    // domínio (minúsculo) -> nome da empresa que já o usa; o ref deixa o resolver sempre ler a lista atual
    const takenDomains = useRef(new Map<string, string>())
    takenDomains.current = new Map(tenants.tenants.map((tenant) => [tenant.sipDomain.toLowerCase(), tenant.name]))
    const resolver: Resolver<OnboardingForm> = async (formValues, context, options) => {
        const result = await zodResolver(onboardingSchema)(formValues, context, options)
        const owner = takenDomains.current.get(formValues.sipDomain.trim().toLowerCase())
        if (!owner || result.errors.sipDomain) return result
        const errors = {
            ...result.errors,
            sipDomain: { type: "conflict", message: i18n.t("onboarding:validation.domainTaken", { owner }) },
        }
        return { values: {}, errors }
    }
    const form = useForm<OnboardingForm>({
        resolver,
        defaultValues: onboardingDefaults,
        mode: "onChange",
    })
    const { control, handleSubmit, trigger, watch, setValue, getValues } = form
    // as opções avançadas abrem sozinhas quando um campo delas tem erro (senão o "Continuar" falharia sem explicação)
    const errors = form.formState.errors
    const advancedOpen = advanced || advancedFields.some((field) => field in errors)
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
        const message = existing.tenantId ? t("validation.numberInUse") : t("validation.numberInStock")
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
                {t("wizard.back")}
            </Link>
            <PageHeader title={t("wizard.title")} description={t("wizard.description")} />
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
                    // no usuário do ramal o Enter leva ao DDD, que vem logo ao lado
                    if (event.target.name === "username") {
                        document.getElementById("areaCode")?.focus()
                        return
                    }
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
                                {t("wizard.stepOf", { step: step + 1, total: steps.length })}
                            </p>
                            <h2 className="text-base font-medium tracking-tight">{t(`steps.${current}.title`)}</h2>
                            <p className="text-muted-foreground mt-0.5 text-[13px]">{t(`steps.${current}.hint`)}</p>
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
                                                label={t("wizard.companyName")}
                                                placeholder={t("wizard.companyNamePlaceholder")}
                                            />
                                            <FormTextField
                                                control={control}
                                                name="sipDomain"
                                                label={t("wizard.sipDomain")}
                                                placeholder={t("wizard.sipDomainPlaceholder")}
                                                description={t("wizard.sipDomainDescription")}
                                            />
                                            <div className="grid grid-cols-2 gap-3">
                                                <FormTextField
                                                    control={control}
                                                    name="maxInbound"
                                                    label={t("wizard.maxInbound")}
                                                    inputMode="numeric"
                                                />
                                                <FormTextField
                                                    control={control}
                                                    name="maxOutbound"
                                                    label={t("wizard.maxOutbound")}
                                                    inputMode="numeric"
                                                />
                                            </div>
                                            <FormSelectField
                                                control={control}
                                                name="routePlanId"
                                                label={t("wizard.routePlan")}
                                                options={plans.ids}
                                                labels={plans.labels}
                                                placeholder={
                                                    plans.loading
                                                        ? t("wizard.loading")
                                                        : t("wizard.routePlanPlaceholder")
                                                }
                                                disabled={plans.loading}
                                                description={t("wizard.routePlanDescription")}
                                            />
                                            <button
                                                type="button"
                                                className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 pt-1 text-xs font-medium"
                                                aria-expanded={advancedOpen}
                                                onClick={() => setAdvanced((open) => !open)}
                                            >
                                                <ChevronDownIcon
                                                    className={cn(
                                                        "size-4 transition-transform",
                                                        advancedOpen && "rotate-180",
                                                    )}
                                                />
                                                {t("wizard.advanced")}
                                            </button>
                                            {advancedOpen ? (
                                                <>
                                                    <p className="text-muted-foreground pt-2 text-xs font-medium">
                                                        {t("wizard.limitsSection")}
                                                    </p>
                                                    <div className="grid grid-cols-2 gap-3">
                                                        <FormTextField
                                                            control={control}
                                                            name="maxCps"
                                                            label={tt("form.maxCps")}
                                                            inputMode="numeric"
                                                            description={tt("form.maxCpsHint")}
                                                        />
                                                        <FormTextField
                                                            control={control}
                                                            name="maxCallsPerMinute"
                                                            label={tt("form.maxCallsPerMinute")}
                                                            inputMode="numeric"
                                                            placeholder={tt("form.serverDefault")}
                                                            description={tt("form.maxCallsPerMinuteHint")}
                                                        />
                                                    </div>
                                                    <FormTextField
                                                        control={control}
                                                        name="maxDailyMinutes"
                                                        label={tt("form.maxDailyMinutes")}
                                                        inputMode="numeric"
                                                        placeholder={tt("form.noCap")}
                                                        description={tt("form.maxDailyMinutesHint")}
                                                    />
                                                    <FormSwitchField
                                                        control={control}
                                                        name="allowInternational"
                                                        label={tt("form.allowInternational")}
                                                        description={tt("form.allowInternationalHint")}
                                                    />
                                                    <FormTextareaField
                                                        control={control}
                                                        name="blockedPrefixes"
                                                        label={tt("form.blockedPrefixes")}
                                                        description={tt("form.blockedPrefixesHint")}
                                                        placeholder={tt("form.blockedPrefixesPlaceholder")}
                                                    />
                                                    <p className="text-muted-foreground pt-2 text-xs font-medium">
                                                        {t("wizard.otherSection")}
                                                    </p>
                                                    <FormComboboxField
                                                        control={control}
                                                        name="timezone"
                                                        label={tt("form.timezone")}
                                                        options={timeZoneOptions}
                                                        labels={timeZoneNames}
                                                        searchPlaceholder={tt("form.timezoneSearch")}
                                                        description={tt("form.timezoneDescription")}
                                                    />
                                                    <FormTextField
                                                        control={control}
                                                        name="ixcContractId"
                                                        label={tt("form.ixcContract")}
                                                        inputMode="numeric"
                                                        description={tt("form.ixcContractDescription")}
                                                    />
                                                    <FormTextareaField
                                                        control={control}
                                                        name="internalNote"
                                                        label={tt("form.internalNote")}
                                                        description={tt("form.internalNoteDescription")}
                                                        placeholder={tt("form.internalNotePlaceholder")}
                                                    />
                                                </>
                                            ) : null}
                                        </>
                                    ) : null}

                                    {step === 1 ? (
                                        <>
                                            <div className="grid grid-cols-[1fr_7rem] gap-3">
                                                <FormTextField
                                                    control={control}
                                                    name="username"
                                                    label={t("wizard.username")}
                                                    description={t("wizard.usernameDescription")}
                                                />
                                                <FormTextField
                                                    control={control}
                                                    name="areaCode"
                                                    label={t("wizard.areaCode")}
                                                    placeholder="11"
                                                    inputMode="numeric"
                                                />
                                            </div>
                                            <FormSwitchField
                                                control={control}
                                                name="allowExternalCallerId"
                                                label={t("wizard.allowExternalCallerId")}
                                                description={t("wizard.allowExternalCallerIdDescription")}
                                            />
                                        </>
                                    ) : null}

                                    {step === 2 ? (
                                        <>
                                            <FormSelectField
                                                control={control}
                                                name="didMode"
                                                label={t("wizard.didSource")}
                                                options={didModes}
                                                labels={didModeLabels()}
                                            />
                                            {didMode === "stock" ? (
                                                <FormComboboxField
                                                    control={control}
                                                    name="stockDidId"
                                                    label={t("wizard.stockDid")}
                                                    searchPlaceholder={t("wizard.searchNumber")}
                                                    emptyText={t("wizard.noNumberFound")}
                                                    options={stock.ids}
                                                    labels={stock.labels}
                                                    placeholder={
                                                        stock.loading ? t("wizard.loading") : t("wizard.chooseNumber")
                                                    }
                                                    disabled={stock.loading || stockEmpty}
                                                    description={stockEmpty ? t("wizard.stockEmpty") : undefined}
                                                />
                                            ) : null}
                                            {didMode === "new" ? (
                                                <>
                                                    <FormTextField
                                                        control={control}
                                                        name="newNumber"
                                                        label={t("wizard.newNumber")}
                                                        placeholder="5511912345678"
                                                        inputMode="numeric"
                                                        digitsOnly
                                                    />
                                                    <FormTextareaField
                                                        control={control}
                                                        name="didNote"
                                                        label={t("wizard.didNote")}
                                                        placeholder={t("wizard.didNotePlaceholder")}
                                                        description={t("wizard.didNoteDescription")}
                                                    />
                                                </>
                                            ) : null}
                                            {didMode !== "skip" ? (
                                                <FormSwitchField
                                                    control={control}
                                                    name="useAsCallerId"
                                                    label={t("wizard.useAsCallerId")}
                                                    description={t("wizard.useAsCallerIdDescription")}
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
                                                    t("review.chipInbound", { value: values.maxInbound }),
                                                    t("review.chipOutbound", { value: values.maxOutbound }),
                                                    t("review.chipPlan", {
                                                        plan: plans.labels[values.routePlanId] ?? "-",
                                                    }),
                                                    t("review.chipCps", { value: values.maxCps }),
                                                    ...(values.maxDailyMinutes
                                                        ? [
                                                              t("review.chipDailyMinutes", {
                                                                  value: values.maxDailyMinutes,
                                                              }),
                                                          ]
                                                        : []),
                                                    t(
                                                        values.allowInternational
                                                            ? "review.chipIntlOn"
                                                            : "review.chipIntlOff",
                                                    ),
                                                ]}
                                                onEdit={() => go(0)}
                                            />
                                            <ReviewCard
                                                index={1}
                                                reduce={Boolean(reduce)}
                                                icon={PhoneCallIcon}
                                                title={t("review.account")}
                                                headline={values.username}
                                                detail={t("review.accountDetail", {
                                                    areaCode: values.areaCode,
                                                    callerId: t(
                                                        values.allowExternalCallerId
                                                            ? "review.externalAllowed"
                                                            : "review.externalDenied",
                                                    ),
                                                })}
                                                onEdit={() => go(1)}
                                            />
                                            <ReviewCard
                                                index={2}
                                                reduce={Boolean(reduce)}
                                                icon={PhoneIncomingIcon}
                                                title={t("review.number")}
                                                headline={
                                                    values.didMode === "skip"
                                                        ? t("review.later")
                                                        : values.didMode === "stock"
                                                          ? (stock.labels[values.stockDidId] ?? "-")
                                                          : values.newNumber.replace(/^\+/, "")
                                                }
                                                mono={values.didMode !== "skip"}
                                                detail={
                                                    values.didMode === "skip"
                                                        ? t("review.laterDetail")
                                                        : t(
                                                              values.useAsCallerId
                                                                  ? "review.numberDetailCallerId"
                                                                  : "review.numberDetail",
                                                              { username: values.username },
                                                          )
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
                                {t("wizard.previous")}
                            </Button>
                            {!reviewing ? (
                                <Button key="next" type="button" onClick={next} disabled={checking}>
                                    {checking ? t("wizard.checking") : t("wizard.next")}
                                    {checking ? <Loader2Icon className="animate-spin" /> : <ArrowRightIcon />}
                                </Button>
                            ) : (
                                // key própria: sem ela o React reaproveita o botão "Continuar" e o clique que o trouxe já envia o formulário
                                <Button key="submit" type="submit" disabled={onboarding.running}>
                                    {onboarding.running ? <Loader2Icon className="animate-spin" /> : null}
                                    {onboarding.error ? t("wizard.retry") : t("wizard.create")}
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
    const { t } = useTranslation("onboarding")
    return (
        <ol aria-label={t("wizard.stepsLabel")} className="bg-muted/40 flex gap-1 rounded-full border p-1">
            {steps.map((item, index) => {
                const current = index === step
                const done = index < step
                return (
                    <li key={item} className={cn("min-w-0", current ? "flex-[2.2] sm:flex-1" : "flex-1")}>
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
                                    done && "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300",
                                    index > step && "border",
                                )}
                            >
                                {done ? <CheckIcon className="size-2.5" /> : index + 1}
                            </span>
                            <span className={cn("relative truncate", !current && "hidden sm:inline")}>
                                {t(`steps.${item}.label`)}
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
    const { t } = useTranslation("onboarding")
    const domain = values.sipDomain || t("preview.domainFallback")
    const number =
        values.didMode === "skip"
            ? null
            : values.didMode === "stock"
              ? (stockLabel ?? null)
              : values.newNumber.replace(/^\+/, "") || null
    return (
        <aside className="hidden lg:block">
            <div className="sticky top-4 flex flex-col gap-4 rounded-2xl border border-dashed p-5">
                <p className="text-muted-foreground text-xs">{t("preview.title")}</p>
                <div className="flex items-start gap-3">
                    <BuildingIcon className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                    <div className="min-w-0">
                        <p className={cn("truncate text-sm font-medium", !values.name && "text-muted-foreground")}>
                            {values.name || t("preview.nameFallback")}
                        </p>
                        <p className="text-muted-foreground font-mono text-xs break-all">{domain}</p>
                    </div>
                </div>
                <div className="flex items-start gap-3">
                    <PhoneCallIcon className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                    <div className="min-w-0">
                        <p className="font-mono text-xs break-all">
                            {values.username || t("preview.accountFallback")}@{domain}
                        </p>
                        <p className="text-muted-foreground text-xs">
                            {values.allowExternalCallerId ? t("preview.openCallerId") : t("preview.ownCallerId")}
                        </p>
                    </div>
                </div>
                <div className="flex items-start gap-3">
                    <PhoneIncomingIcon className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                    <div className="min-w-0">
                        <p className={cn("font-mono text-xs", !number && "text-muted-foreground")}>
                            {number ?? t("preview.noNumber")}
                        </p>
                        {number ? (
                            <p className="text-muted-foreground text-xs">
                                {t("preview.ringsOn", { username: values.username })}
                            </p>
                        ) : null}
                    </div>
                </div>
                <p className="text-muted-foreground border-t pt-3 text-xs tabular-nums">
                    {t("preview.channels", { inbound: values.maxInbound || 0, outbound: values.maxOutbound || 0 })}
                </p>
            </div>
        </aside>
    )
}

const editButtonClass =
    "text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors"

function EditButton({ onClick, label }: { onClick: () => void; label: string }) {
    const { t } = useTranslation("onboarding")
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={t("review.editAria", { label })}
            className={editButtonClass}
        >
            <PencilIcon className="size-3" />
            {t("review.edit")}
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
    const { t } = useTranslation("onboarding")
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
            <EditButton onClick={onEdit} label={t("review.company")} />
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
                    <span className="grid size-7 place-items-center rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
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
    const keys = onboardingSteps.filter((key) => done.includes(key))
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
                    {onboardingStepLabel(key)}
                </motion.li>
            ))}
        </ul>
    )
}
