// Primeiro acesso: com o servidor sem nenhum usuário, cria o super_admin, o plano de rotas inicial e o domínio SIP base.
// Depois do primeiro cadastro a tela some (a API responde 404 e esta rota redireciona para o login).
import { zodResolver } from "@hookform/resolvers/zod"
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router"
import { motion, useReducedMotion } from "motion/react"
import { useForm } from "react-hook-form"
import { FormTextField } from "@/components/form/form-text-field"
import { LoginShowcase } from "@/components/Login/login-showcase"
import { BrandMark } from "@/components/shared/layout/brand-mark"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import {
    type BootstrapForm,
    bootstrapDefaults,
    bootstrapFormSchema,
    fetchBootstrapStatus,
    useBootstrap,
} from "@/hooks/use-bootstrap"

export const Route = createFileRoute("/setup")({
    beforeLoad: async () => {
        const status = await fetchBootstrapStatus().catch(() => null)
        if (!status?.needed) throw redirect({ to: "/login" })
        return { tokenRequired: status.tokenRequired }
    },
    component: SetupPage,
})

function SetupPage() {
    const { tokenRequired } = Route.useRouteContext()
    const navigate = useNavigate()
    const reduce = useReducedMotion()
    const { submit, submitting } = useBootstrap()
    const { control, handleSubmit } = useForm<BootstrapForm>({
        resolver: zodResolver(bootstrapFormSchema),
        defaultValues: bootstrapDefaults,
    })

    const onSubmit = async (form: BootstrapForm) => {
        if (await submit(form)) await navigate({ to: "/" })
    }

    return (
        <div className="grid min-h-svh gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <main className="flex items-center justify-center p-4 sm:p-8">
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
                        <h1 className="text-2xl font-semibold tracking-tight">Configurar o servidor</h1>
                        <p className="text-muted-foreground text-sm">
                            Primeiro acesso: crie o administrador e defina o domínio dos clientes.
                        </p>
                    </div>
                    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6" noValidate>
                        <FieldGroup>
                            <FormTextField
                                control={control}
                                name="name"
                                label="Seu nome"
                                placeholder="Ex: Maria Souza"
                            />
                            <FormTextField
                                control={control}
                                name="email"
                                label="E-mail do administrador"
                                placeholder="voce@suaempresa.com.br"
                            />
                            <div className="grid gap-4 sm:grid-cols-2">
                                <FormTextField
                                    control={control}
                                    name="password"
                                    label="Senha"
                                    type="password"
                                    description={`Mínimo de 12 caracteres.`}
                                />
                                <FormTextField
                                    control={control}
                                    name="confirmPassword"
                                    label="Repita a senha"
                                    type="password"
                                />
                            </div>
                            <FormTextField
                                control={control}
                                name="sipBaseDomain"
                                label="Domínio SIP base"
                                placeholder="voip.seudominio.com.br"
                                description="Cada empresa vira empresa.<domínio>. O DNS *.voip.seudominio.com.br precisa apontar para este servidor."
                            />
                            <FormTextField
                                control={control}
                                name="routePlanName"
                                label="Plano de rotas inicial"
                                description="Nasce vazio; as rotas são criadas depois, junto com os troncos."
                            />
                            {tokenRequired ? (
                                <FormTextField
                                    control={control}
                                    name="token"
                                    label="Token de primeiro acesso"
                                    type="password"
                                    description="O valor de BOOTSTRAP_TOKEN no servidor."
                                />
                            ) : null}
                        </FieldGroup>
                        <Button type="submit" size="lg" className="h-10" disabled={submitting}>
                            {submitting && <Spinner />}
                            {submitting ? "Configurando..." : "Configurar e entrar"}
                        </Button>
                    </form>
                </motion.div>
            </main>
            <LoginShowcase />
        </div>
    )
}
