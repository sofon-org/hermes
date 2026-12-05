// Contas SIP de um tenant: busca, criar, editar, bloquear, gerar nova senha e apagar (ações destrutivas pedem confirmação).
// Usada na tela Contas SIP e no detalhe do tenant.
import { PlusIcon } from "lucide-react"
import { useState } from "react"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { SecretRevealDialog } from "@/components/shared/dialogs/secret-reveal-dialog"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { Button } from "@/components/ui/button"
import { type GeneratedSecret, type SipAccount, useSipAccounts } from "@/hooks/use-sip-accounts"
import { SipAccountFormDialog } from "./sip-account-form-dialog"
import { SipAccountsFilters } from "./sip-accounts-filters"
import { SipAccountsTable } from "./sip-accounts-table"

export function SipAccountsSection({ tenantId }: { tenantId: string }) {
    const [secret, setSecret] = useState<GeneratedSecret | null>(null)
    const accounts = useSipAccounts(tenantId, setSecret)
    const [creating, setCreating] = useState(false)
    const [editing, setEditing] = useState<SipAccount | null>(null)
    const [deleting, setDeleting] = useState<SipAccount | null>(null)
    const [resetting, setResetting] = useState<SipAccount | null>(null)
    const [blocking, setBlocking] = useState<SipAccount | null>(null)

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <h2 className="text-sm font-medium">Contas SIP</h2>
                <Button onClick={() => setCreating(true)}>
                    <PlusIcon />
                    Nova conta SIP
                </Button>
            </div>
            <SipAccountsFilters
                search={accounts.search}
                onSearchChange={accounts.setSearch}
                status={accounts.status}
                onStatusChange={accounts.setStatus}
            />
            <SipAccountsTable
                accounts={accounts.accounts}
                loading={accounts.loading}
                hasFilters={accounts.hasFilters}
                onEdit={setEditing}
                onDelete={setDeleting}
                onResetPassword={setResetting}
                // desbloquear vai direto; bloquear derruba as chamadas da conta e pede confirmação
                onToggleStatus={(account) =>
                    account.status === "active" ? setBlocking(account) : accounts.changeSipStatus(account.id, "active")
                }
            />
            {accounts.total > 0 ? (
                <PaginationBar
                    total={accounts.total}
                    limit={accounts.limit}
                    page={accounts.page}
                    onPageChange={accounts.setPage}
                />
            ) : null}

            <SipAccountFormDialog
                open={creating}
                onOpenChange={setCreating}
                tenantId={tenantId}
                account={null}
                onCreate={accounts.createSipAccount}
            />
            {editing ? (
                <SipAccountFormDialog
                    open
                    onOpenChange={(open) => !open && setEditing(null)}
                    tenantId={tenantId}
                    account={editing}
                    onUpdate={(form) => accounts.updateSipAccount(editing.id, form)}
                />
            ) : null}
            <ConfirmDeleteDialog
                open={blocking !== null}
                onOpenChange={(open) => !open && setBlocking(null)}
                title="Bloquear conta SIP"
                description={`Bloquear ${blocking?.username ?? "a conta"}? O telefone perde o registro e a conta deixa de fazer e receber chamadas. Dá para desbloquear depois.`}
                confirmLabel="Bloquear"
                onConfirm={() => (blocking ? accounts.changeSipStatus(blocking.id, "blocked") : Promise.resolve(false))}
            />
            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Apagar conta SIP"
                description={`Apagar ${deleting?.sipUri ?? "a conta"}? Conta usada como destino de um DID não pode ser apagada: troque o destino do DID antes.`}
                onConfirm={() => (deleting ? accounts.deleteSipAccount(deleting.id) : Promise.resolve(false))}
            />
            <ConfirmDeleteDialog
                open={resetting !== null}
                onOpenChange={(open) => !open && setResetting(null)}
                title="Gerar nova senha"
                description={`A senha atual de ${resetting?.sipUri ?? "a conta"} deixa de funcionar e o telefone precisa ser reconfigurado. A nova senha aparece uma única vez.`}
                confirmLabel="Gerar nova senha"
                onConfirm={() => (resetting ? accounts.resetPassword(resetting.id) : Promise.resolve(false))}
            />
            <SecretRevealDialog
                open={secret !== null}
                onOpenChange={(open) => !open && setSecret(null)}
                title={secret?.title ?? ""}
                subject={secret?.account ?? ""}
                secret={secret?.password ?? ""}
                username={secret?.account.split("@")[0]}
                host={secret?.account.split("@")[1]}
            />
        </>
    )
}
