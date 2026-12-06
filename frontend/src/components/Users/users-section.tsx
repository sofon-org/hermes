// Lista de usuários de um tenant com criar, editar escopo, bloquear, gerar nova senha e apagar (tudo destrutivo pede confirmação).
import { KeyRoundIcon, LockIcon, LockOpenIcon, PlusIcon, UsersIcon } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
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
import { type User, type UserSecret, userRoleLabel, userStatusLabel, useUsers } from "@/hooks/use-users"
import { UserFormDialog } from "./user-form-dialog"

// `tenantId` null = administradores do sistema (equipe interna com acesso total, fora de qualquer empresa).
export function UsersSection({ tenantId }: { tenantId: string | null }) {
    const { t } = useTranslation("users")
    const platform = tenantId === null
    const { user: me, isSuperAdmin } = useAuth()
    const [secret, setSecret] = useState<UserSecret | null>(null)
    const users = useUsers(tenantId, setSecret)
    const [creating, setCreating] = useState(false)
    const [editing, setEditing] = useState<User | null>(null)
    const [blocking, setBlocking] = useState<User | null>(null)
    const [resetting, setResetting] = useState<User | null>(null)
    const [deleting, setDeleting] = useState<User | null>(null)

    // admin do tenant só mexe em `user`; ninguém mexe na própria conta nem no dono do sistema (a API também recusa)
    const canManage = (target: User) =>
        target.id !== me?.id && !target.isOwner && (isSuperAdmin || target.role === "user")

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <h2 className="text-sm font-medium">{t(platform ? "section.adminsTitle" : "section.title")}</h2>
                <Button onClick={() => setCreating(true)}>
                    <PlusIcon />
                    {t(platform ? "section.newAdmin" : "section.new")}
                </Button>
            </div>
            <div className="pb-3">
                <SearchInput
                    value={users.search}
                    onChange={users.setSearch}
                    placeholder={t("section.searchPlaceholder")}
                />
            </div>
            {!users.loading && users.users.length === 0 ? (
                <TableEmpty
                    icon={UsersIcon}
                    title={t("section.emptyTitle")}
                    hasFilters={users.hasFilters}
                    emptyHint={t(platform ? "section.adminsEmptyHint" : "section.emptyHint")}
                />
            ) : (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t("section.name")}</TableHead>
                            <TableHead>{t("section.email")}</TableHead>
                            <TableHead>{t("section.role")}</TableHead>
                            <TableHead>{t("section.access")}</TableHead>
                            <TableHead>{t("section.status")}</TableHead>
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
                                    <TableCell className="text-muted-foreground">
                                        {userRoleLabel(row.isOwner ? "owner" : row.role)}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground text-xs">
                                        {row.role === "user"
                                            ? `${t("section.sipAccounts", { count: row.sipAccountIds.length })}, ${t("section.dids", { count: row.didIds.length })}`
                                            : t(platform ? "section.allSystem" : "section.allTenant")}
                                    </TableCell>
                                    <TableCell>
                                        <ToneBadge tone={statusTones[row.status] ?? "neutral"}>
                                            {userStatusLabel(row.status)}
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
                                                    {t("section.resetPassword")}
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
                                                    {row.status === "active"
                                                        ? t("section.block")
                                                        : t("section.unblock")}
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
                title={t("section.blockTitle")}
                description={t("section.blockDescription", { name: blocking?.name ?? t("section.fallbackName") })}
                confirmLabel={t("section.block")}
                onConfirm={() => (blocking ? users.changeStatus(blocking.id, "blocked") : Promise.resolve(false))}
            />
            <ConfirmDeleteDialog
                open={resetting !== null}
                onOpenChange={(open) => !open && setResetting(null)}
                title={t("section.resetTitle")}
                description={t("section.resetDescription", { name: resetting?.name ?? t("section.fallbackName") })}
                confirmLabel={t("section.resetPassword")}
                onConfirm={() => (resetting ? users.resetPassword(resetting.id) : Promise.resolve(false))}
            />
            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title={t("section.deleteTitle")}
                description={t("section.deleteDescription", { name: deleting?.name ?? t("section.fallbackName") })}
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
