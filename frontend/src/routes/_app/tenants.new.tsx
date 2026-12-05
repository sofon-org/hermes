// Cadastro guiado de empresa: empresa, ramal e número em um fluxo só.
import { createFileRoute, Link } from "@tanstack/react-router"
import { ArrowLeftIcon } from "lucide-react"
import { OnboardingWizard } from "@/components/Onboarding/onboarding-wizard"
import { PageHeader } from "@/components/shared/layout/page-header"

export const Route = createFileRoute("/_app/tenants/new")({ component: NewTenantPage })

function NewTenantPage() {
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
            <OnboardingWizard />
        </>
    )
}
