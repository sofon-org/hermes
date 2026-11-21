// Pede reload ao Kamailio depois de uma escrita. Melhor esforço: a escrita já foi gravada no Postgres, então falha aqui só
// atrasa o Kamailio até o reload completo periódico do worker (fullReload), nunca desfaz a escrita nem derruba a requisição.
import { publishConfirmed } from '../../lib/infra/queue'
import { getPublishChannel } from '../../lib/infra/rabbitmq'
import { logFailure } from '../../lib/logging/log-failure'
import type { ReloadTarget } from './kamailio.targets'
import { RELOAD_ROUTING_KEY } from './kamailio.topology'

export const requestReload = async (...targets: ReloadTarget[]) => {
    try {
        await publishConfirmed(await getPublishChannel(), RELOAD_ROUTING_KEY, { targets })
    } catch (error) {
        logFailure('kamailio.reload_publish_failed', error, { targets })
    }
}
