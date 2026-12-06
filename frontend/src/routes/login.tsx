// Tela de login (POST /auth/login). Quem já tem sessão vai direto para o início.
import { zodResolver } from "@hookform/resolvers/zod"
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router"
import { AlertCircleIcon, EyeIcon, EyeOffIcon } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { AuthShell } from "@/components/Login/auth-shell"
import { LoginShowcase } from "@/components/Login/login-showcase"
import { AppPending } from "@/components/shared/feedback/app-pending"
import { BrandMark } from "@/components/shared/layout/brand-mark"
import { LanguageSwitcher } from "@/components/shared/layout/language-switcher"
import { ThemeToggle } from "@/components/shared/layout/theme-toggle"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { type LoginForm, loadSession, loginSchema, useAuth } from "@/hooks/use-auth"
import { fetchBootstrapStatus } from "@/hooks/use-bootstrap"

export const Route = createFileRoute("/login")({
    pendingComponent: AppPending,
    beforeLoad: async ({ context }) => {
        // API fora: mostra o formulário mesmo assim (o login dá o erro ao enviar)
        const user = await loadSession(context.queryClient, { renew: false }).catch(() => null)
        if (user) throw redirect({ to: "/" })
        // servidor sem nenhum usuário: o primeiro acesso é a tela de setup (API fora do ar não prende o login)
        const status = await fetchBootstrapStatus().catch(() => null)
        if (status?.needed) throw redirect({ to: "/setup" })
    },
    component: LoginPage,
})

function LoginPage() {
    const { t } = useTranslation("auth")
    const { login, loggingIn } = useAuth()
    const navigate = useNavigate()
    const reduce = useReducedMotion()
    const [showPassword, setShowPassword] = useState(false)
    const [failed, setFailed] = useState(false)
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<LoginForm>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } })

    const onSubmit = async (form: LoginForm) => {
        setFailed(false)
        if (await login(form)) await navigate({ to: "/" })
        else setFailed(true)
    }

    return (
        <div className="grid min-h-svh gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="fixed top-4 right-4 z-20 flex items-center gap-1 lg:top-9 lg:right-9">
                <LanguageSwitcher />
                <ThemeToggle />
            </div>
            <AuthShell>
                <motion.div
                    className="w-full max-w-sm"
                    initial={{ opacity: 0, y: reduce ? 0 : 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                >
                    <div className="mb-8 flex flex-col gap-1.5">
                        <div className="mb-4 flex items-center gap-2 text-sm font-medium">
                            <BrandMark className="size-8" />
                            Hermes
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight">{t("login.title")}</h1>
                        <p className="text-muted-foreground text-sm">{t("login.subtitle")}</p>
                    </div>
                    {failed ? (
                        <p
                            role="alert"
                            className="bg-destructive/10 text-destructive mb-4 flex items-center gap-2 rounded-xl px-3 py-2 text-sm"
                        >
                            <AlertCircleIcon className="size-4 shrink-0" />
                            {t("login.failed")}
                        </p>
                    ) : null}
                    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
                        <Field data-invalid={!!errors.email}>
                            <FieldLabel htmlFor="email">{t("login.email")}</FieldLabel>
                            <Input
                                id="email"
                                type="email"
                                autoComplete="username"
                                placeholder={t("login.emailPlaceholder")}
                                className="h-10"
                                autoFocus
                                {...register("email")}
                            />
                            <FieldError errors={[errors.email]} />
                        </Field>
                        <Field data-invalid={!!errors.password}>
                            <FieldLabel htmlFor="password">{t("login.password")}</FieldLabel>
                            <div className="relative">
                                <Input
                                    id="password"
                                    type={showPassword ? "text" : "password"}
                                    autoComplete="current-password"
                                    className="h-10 pr-10"
                                    {...register("password")}
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="text-muted-foreground absolute inset-y-0 right-1.5 my-auto"
                                    aria-label={showPassword ? t("login.hidePassword") : t("login.showPassword")}
                                    onClick={() => setShowPassword((v) => !v)}
                                >
                                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                                </Button>
                            </div>
                            <FieldError errors={[errors.password]} />
                        </Field>
                        <Button type="submit" size="lg" className="mt-2 h-10" disabled={loggingIn}>
                            {loggingIn && <Spinner />}
                            {loggingIn ? t("login.submitting") : t("login.submit")}
                        </Button>
                    </form>
                </motion.div>
            </AuthShell>
            <LoginShowcase />
        </div>
    )
}
