// Aba Infraestrutura do Monitoramento: serviços, pressão do sistema e bloqueios de rede, atualizando sozinha.
import { AlertTriangleIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toneClasses } from "@/components/shared/badges/tone-badge"
import { useInfraHealth, useUnbanIp } from "@/hooks/use-monitoring"
import { cn } from "@/lib/utils"
import { InfraNetwork } from "./infra-network"
import { InfraSecurity } from "./infra-security"
import { InfraMetrics, ServiceCards } from "./infra-services"

export function InfraPanel() {
    const { t } = useTranslation("monitoring")
    const { infra, loading, failed } = useInfraHealth()
    const unban = useUnbanIp()
    return (
        <div className="space-y-6">
            {failed ? (
                <div className={cn("flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px]", toneClasses.danger)}>
                    <AlertTriangleIcon className="size-4 shrink-0" />
                    {t("infra.failed")}
                </div>
            ) : null}
            <section className="space-y-3">
                <h2 className="text-[13px] font-medium">{t("infra.services")}</h2>
                <ServiceCards services={infra?.services ?? []} loading={loading} />
            </section>
            {infra ? (
                <>
                    <section className="space-y-3">
                        <h2 className="text-[13px] font-medium">{t("infra.load")}</h2>
                        <InfraMetrics infra={infra} />
                    </section>
                    <section className="space-y-3">
                        <h2 className="text-[13px] font-medium">{t("infra.network")}</h2>
                        <InfraNetwork network={infra.network} />
                    </section>
                    <section className="space-y-3">
                        <h2 className="text-[13px] font-medium">{t("infra.blocks")}</h2>
                        <InfraSecurity security={infra.security} kamailio={infra.kamailio} onUnban={unban} />
                    </section>
                </>
            ) : null}
        </div>
    )
}
