// Primeiro acesso: com o servidor sem nenhum usuário, cria o super_admin, o plano de rotas inicial e o domínio SIP base.
// Depois do primeiro cadastro a tela some (a API responde 404 e esta rota redireciona para o login).
import { zodResolver } from "@hookform/resolvers/zod"
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { FormTextField } from "@/components/form/form-text-field"
import { AuthShell } from "@/components/Login/auth-shell"
import { LoginShowcase } from "@/components/Login/login-showcase"
import { PasswordChecklist } from "@/components/Login/password-checklist"
import { AppPending } from "@/components/shared/feedback/app-pending"
import { BrandMark } from "@/components/shared/layout/brand-mark"
import { LanguageSwitcher } from "@/components/shared/layout/language-switcher"
import { ThemeToggle } from "@/components/shared/layout/theme-toggle"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import {
    type BootstrapForm,
    bootstrapDefaults,
    bootstrapFormSchema,
    fetchBootstrapStatus,
    MIN_ADMIN_PASSWORD,
    useBootstrap,
} from "@/hooks/use-bootstrap"

export const Route = createFileRoute("/setup")({
    pendingComponent: AppPending,
    beforeLoad: async () => {
        const status = await fetchBootstrapStatus().catch(() => null)
        if (!status?.needed) throw redirect({ to: "/login" })
        return { tokenRequired: status.tokenRequired }
    },
    component: SetupPage,
})

function SetupPage() {
    const { t } = useTranslation("auth")
    const { tokenRequired } = Route.useRouteContext()
    const navigate = useNavigate()
    const reduce = useReducedMotion()
    const { submit, submitting } = useBootstrap()
    const [step, setStep] = useState<0 | 1>(0)
    const { control, handleSubmit, watch, trigger } = useForm<BootstrapForm>({
        resolver: zodResolver(bootstrapFormSchema),
        defaultValues: { ...bootstrapDefaults, routePlanName: t("setup.defaultPlanName") },
    })

    // avança só com a conta válida; Enter no passo 1 também avança, nunca envia
    const next = async () => {
        if (await trigger(["name", "email", "password", "confirmPassword"])) setStep(1)
    }

    const onSubmit = async (form: BootstrapForm) => {
        if (await submit(form)) await navigate({ to: "/" })
    }

    return (
        <div className="grid min-h-svh gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="fixed top-4 right-4 z-20 flex items-center gap-1 lg:top-9 lg:right-9">
                <LanguageSwitcher />
                <ThemeToggle />
            </div>
            <AuthShell>
                <motion.div
                    className="w-full max-w-md"
                    initial={{ opacity: 0, y: reduce ? 0 : 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                >
                    <div className="mb-8 flex flex-col gap-1.5">
                        <div className="mb-4 flex items-center gap-2 text-sm font-medium">
                            <BrandMark className="size-8" />
                            Hermes
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight">{t("setup.title")}</h1>
                        <p className="text-muted-foreground text-sm">{t("setup.subtitle")}</p>
                    </div>
                    <p className="text-muted-foreground mb-6 text-xs font-medium">
                        {t("setup.stepOf", { current: step + 1, total: 2 })}
                        {" · "}
                        {t(step === 0 ? "setup.stepAccount" : "setup.stepServer")}
                    </p>
                    <form
                        onSubmit={
                            step === 0
                                ? (event) => {
                                      event.preventDefault()
                                      void next()
                                  }
                                : handleSubmit(onSubmit)
                        }
                        className="flex flex-col gap-6"
                        noValidate
                    >
                        <AnimatePresence mode="wait" initial={false}>
                            <motion.div
                                key={step}
                                initial={{ opacity: 0, x: reduce ? 0 : step === 0 ? -12 : 12 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                            >
                                <FieldGroup>
                                    {step === 0 ? (
                                        <>
                                            <FormTextField
                                                control={control}
                                                name="name"
                                                label={t("setup.name")}
                                                placeholder={t("setup.namePlaceholder")}
                                            />
                                            <FormTextField
                                                control={control}
                                                name="email"
                                                label={t("setup.email")}
                                                placeholder={t("setup.emailPlaceholder")}
                                            />
                                            <div className="grid gap-4 sm:grid-cols-2">
                                                <FormTextField
                                                    control={control}
                                                    name="password"
                                                    label={t("setup.password")}
                                                    type="password"
                                                />
                                                <FormTextField
                                                    control={control}
                                                    name="confirmPassword"
                                                    label={t("setup.confirmPassword")}
                                                    type="password"
                                                />
                                            </div>
                                            <PasswordChecklist
                                                password={watch("password")}
                                                confirm={watch("confirmPassword")}
                                                min={MIN_ADMIN_PASSWORD}
                                            />
                                        </>
                                    ) : (
                                        <>
                                            <FormTextField
                                                control={control}
                                                name="sipBaseDomain"
                                                label={t("setup.sipBaseDomain")}
                                                placeholder={t("setup.sipBaseDomainPlaceholder")}
                                                description={t("setup.sipBaseDomainDescription")}
                                            />
                                            <FormTextField
                                                control={control}
                                                name="routePlanName"
                                                label={t("setup.routePlanName")}
                                                description={t("setup.routePlanDescription")}
                                            />
                                            {tokenRequired ? (
                                                <FormTextField
                                                    control={control}
                                                    name="token"
                                                    label={t("setup.token")}
                                                    type="password"
                                                    description={t("setup.tokenDescription")}
                                                />
                                            ) : null}
                                        </>
                                    )}
                                </FieldGroup>
                            </motion.div>
                        </AnimatePresence>
                        {step === 0 ? (
                            <Button key="next" type="submit" size="lg" className="h-10">
                                {t("setup.next")}
                            </Button>
                        ) : (
                            <div className="flex gap-2">
                                <Button
                                    key="back"
                                    type="button"
                                    variant="outline"
                                    size="lg"
                                    className="h-10"
                                    onClick={() => setStep(0)}
                                    disabled={submitting}
                                >
                                    {t("setup.back")}
                                </Button>
                                <Button
                                    key="submit"
                                    type="submit"
                                    size="lg"
                                    className="h-10 flex-1"
                                    disabled={submitting}
                                >
                                    {submitting && <Spinner />}
                                    {submitting ? t("setup.submitting") : t("setup.submit")}
                                </Button>
                            </div>
                        )}
                    </form>
                </motion.div>
            </AuthShell>
            <LoginShowcase />
        </div>
    )
}
