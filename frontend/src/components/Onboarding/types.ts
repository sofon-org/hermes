// Props dos componentes do cadastro guiado de empresa.
import type { OnboardingResult } from "@/hooks/use-onboarding"

export type OnboardingSuccessProps = {
    result: OnboardingResult
    companyName: string
}
