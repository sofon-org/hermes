// Regra de negócio da integração IXC: quando o contrato libera a telefonia e o que cada rodada muda em cada tenant.
// Pura (sem banco nem HTTP), para testar todas as combinações.
//   status do contrato: P pré-contrato, A ativo, I inativo, N negativado, D desistiu
//   status_internet:    A ativo, D desativado, CM bloqueio manual, CA bloqueio automático, FA financeiro em atraso,
//                       AA aguardando assinatura
export type IxcContract = { status: string; internetStatus: string }

const BLOCKING_INTERNET_STATUS = new Set(['D', 'CM', 'CA', 'FA'])

export const contractAllowsCalls = ({ status, internetStatus }: IxcContract) =>
    status === 'A' && !BLOCKING_INTERNET_STATUS.has(internetStatus)

export type TenantState = { id: string; status: 'active' | 'blocked'; blockedBy: 'manual' | 'ixc' | null }
export type Change = { id: string; to: 'active' | 'blocked' }

// null = contrato não lido (IXC fora, contrato não encontrado): nada muda. Bloqueio manual nunca é desfeito aqui.
export const decideChange = (tenant: TenantState, contract: IxcContract | null): Change | null => {
    if (!contract) return null
    const allowed = contractAllowsCalls(contract)
    if (!allowed && tenant.status === 'active') return { id: tenant.id, to: 'blocked' }
    if (allowed && tenant.status === 'blocked' && tenant.blockedBy === 'ixc') return { id: tenant.id, to: 'active' }
    return null
}

// Trava de segurança: bloquear mais que a fração permitida numa rodada só é sinal de defeito no IXC (campo mudou,
// filtro errado), não de inadimplência em massa. Com poucos tenants (até 5), sempre deixa passar.
export const exceedsBlockRatio = (changes: Change[], totalTenants: number, maxRatio: number) => {
    const blocking = changes.filter((change) => change.to === 'blocked').length
    return totalTenants > 5 && blocking / totalTenants > maxRatio
}
