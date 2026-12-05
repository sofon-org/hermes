// Cadastro guiado de empresa: empresa, ramal e número em um fluxo só.
import { createFileRoute } from "@tanstack/react-router"
import { OnboardingWizard } from "@/components/Onboarding/onboarding-wizard"

export const Route = createFileRoute("/_app/tenants/new")({ component: OnboardingWizard })
