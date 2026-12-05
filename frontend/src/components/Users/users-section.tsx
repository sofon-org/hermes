// Lista de usuários de um tenant com criar, editar escopo, bloquear, gerar nova senha e apagar (tudo destrutivo pede confirmação).
import { KeyRoundIcon, LockIcon, LockOpenIcon, PlusIcon, UsersIcon } from "lucide-react"
import { useState } from "react"
import { statusTones, ToneBadge } from "@/components/shared/badges/tone-badge"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { SecretRevealDialog } from "@/components/shared/dialogs/secret-reveal-dialog"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { RowActions } from "@/components/shared/layout/row-actions"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/hooks/use-auth"
import { type User, type UserSecret, userRoleLabels, userStatusLabels, useUsers } from "@/hooks/use-users"
import { UserFormDialog } from "./user-form-dialog"

export function UsersSection({ tenantId }: { tenantId: string }) {
    const { user: me, isSuperAdmin } = useAuth()
    const [secret, setSecret] = useState<UserSecret | null>(null)
    const users = useUsers(tenantId, setSecret)
    const [creating, setCreating] = useState(false)
    const [editing, setEditing] = useState<User | null>(null)
    const [blocking, setBlocking] = useState<User | null>(null)
    const [resetting, setResetting] = useState<User | null>(null)
    const [deleting, setDeleting] = useState<User | null>(null)

    // admin do tenant só mexe em `user`; ninguém mexe na própria conta por aqui (a API também recusa)
    const canManage = (target: User) => target.id !== me?.id && (isSuperAdmin || target.role === "user")

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <h2 className="text-sm font-medium">Usuários do painel</h2>
                <Button onClick={() => setCreating(true)}>
                    <PlusIcon />
                    Novo usuário
                </Button>
            </div>
            <div className="pb-3">
                <SearchInput value={users.search} onChange={users.setSearch} placeholder="Buscar por nome ou e-mail" />
            </div>
            {!users.loading && users.users.length === 0 ? (
                <TableEmpty
                    icon={UsersIcon}
                    title="Nenhum usuário encontrado"
                    hasFilters={users.hasFilters}
                    emptyHint="Crie um usuário e escolha os DIDs e contas SIP que ele pode ver."
                />
            ) : (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Nome</TableHead>
                            <TableHead>E-mail</TableHead>
                            <TableHead>Papel</TableHead>
                            <TableHead>Acesso</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="w-10" />
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {users.loading ? (
                            <TableSkeletonRows columns={6} rows={4} />
                        ) : (
                            users.users.map((row) => (
                                <TableRow key={row.id}>
                                    <TableCell className="font-medium">{row.name}</TableCell>
                                    <TableCell className="text-xs">{row.email}</TableCell>
                                    <TableCell className="text-muted-foreground">{userRoleLabels[row.role]}</TableCell>
                                    <TableCell className="text-muted-foreground text-xs">
                                        {row.role === "user"
                                            ? `${row.sipAccountIds.length} conta(s) SIP, ${row.didIds.length} DID(s)`
                                            : "Tudo do tenant"}
                                    </TableCell>
                                    <TableCell>
                                        <ToneBadge tone={statusTones[row.status] ?? "neutral"}>
                                            {userStatusLabels[row.status]}
                                        </ToneBadge>
                                    </TableCell>
                                    <TableCell>
                                        {canManage(row) ? (
                                            <RowActions
                                                label={row.name}
                                                onEdit={() => setEditing(row)}
                                                onDelete={() => setDeleting(row)}
                                            >
                                                <DropdownMenuItem onClick={() => setResetting(row)}>
                                                    <KeyRoundIcon />
                                                    Gerar nova senha
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    onClick={() =>
                                                        // desbloquear devolve o acesso e vai direto; bloquear pede confirmação
                                                        row.status === "active"
                                                            ? setBlocking(row)
                                                            : users.changeStatus(row.id, "active")
                                                    }
                                                >
                                                    {row.status === "active" ? <LockIcon /> : <LockOpenIcon />}
                                                    {row.status === "active" ? "Bloquear" : "Desbloquear"}
                                                </DropdownMenuItem>
                                            </RowActions>
                                        ) : null}
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            )}
            {users.total > 0 ? (
                <PaginationBar total={users.total} limit={users.limit} page={users.page} onPageChange={users.setPage} />
            ) : null}

            <UserFormDialog
                open={creating}
                onOpenChange={setCreating}
                tenantId={tenantId}
                user={null}
                onSubmit={users.createUser}
            />
            {editing ? (
                <UserFormDialog
                    open
                    onOpenChange={(open) => !open && setEditing(null)}
                    tenantId={tenantId}
                    user={editing}
                    onSubmit={(form) => users.updateUser(editing, form)}
                />
            ) : null}
            <ConfirmDeleteDialog
                open={blocking !== null}
                onOpenChange={(open) => !open && setBlocking(null)}
                title="Bloquear usuário"
                description={`Bloquear ${blocking?.name ?? "o usuário"}? Ele perde o acesso ao painel na hora. Dá para desbloquear depois.`}
                confirmLabel="Bloquear"
                onConfirm={() => (blocking ? users.changeStatus(blocking.id, "blocked") : Promise.resolve(false))}
            />
            <ConfirmDeleteDialog
                open={resetting !== null}
                onOpenChange={(open) => !open && setResetting(null)}
                title="Gerar nova senha"
                description={`A senha atual de ${resetting?.name ?? "o usuário"} deixa de funcionar e as sessões abertas caem. A nova senha aparece uma única vez.`}
                confirmLabel="Gerar nova senha"
                onConfirm={() => (resetting ? users.resetPassword(resetting.id) : Promise.resolve(false))}
            />
            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Apagar usuário"
                description={`Apagar ${deleting?.name ?? "o usuário"}? Ele perde o acesso e não dá para desfazer.`}
                onConfirm={() => (deleting ? users.deleteUser(deleting.id) : Promise.resolve(false))}
            />
            <SecretRevealDialog
                open={secret !== null}
                onOpenChange={(open) => !open && setSecret(null)}
                title={secret?.title ?? ""}
                subject={secret?.account ?? ""}
                secret={secret?.password ?? ""}
            />
        </>
    )
}
