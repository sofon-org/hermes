// Backup do sistema: baixar o banco inteiro cifrado e restaurar um backup num sistema vazio (migração de servidor).
import { DownloadIcon, ShieldAlertIcon, UploadIcon } from "lucide-react"
import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import {
    exportFormSchema,
    formatSize,
    importFormSchema,
    MIN_BACKUP_PASSWORD,
    useSystemBackup,
    useSystemStatus,
} from "@/hooks/use-system-backup"
import { translateMessage } from "@/lib/api-error"

function ExportCard({ busy, onExport }: { busy: boolean; onExport: (password: string) => Promise<boolean> }) {
    const { t } = useTranslation("system")
    const [password, setPassword] = useState("")
    const [confirm, setConfirm] = useState("")
    const parsed = exportFormSchema.safeParse({ password, confirm })
    const error = !parsed.success && confirm ? translateMessage(parsed.error.issues[0]?.message) : null

    const submit = async () => {
        if (!parsed.success) return
        if (await onExport(password)) {
            setPassword("")
            setConfirm("")
        }
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>{t("export.title")}</CardTitle>
                <CardDescription>{t("export.description")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <Field>
                    <FieldLabel htmlFor="export-password">{t("export.password")}</FieldLabel>
                    <Input
                        id="export-password"
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                    />
                    <FieldDescription>{t("export.passwordHint", { min: MIN_BACKUP_PASSWORD })}</FieldDescription>
                </Field>
                <Field data-invalid={error ? true : undefined}>
                    <FieldLabel htmlFor="export-confirm">{t("export.confirm")}</FieldLabel>
                    <Input
                        id="export-confirm"
                        type="password"
                        autoComplete="new-password"
                        aria-invalid={error ? true : undefined}
                        value={confirm}
                        onChange={(event) => setConfirm(event.target.value)}
                    />
                    {error ? <FieldError>{error}</FieldError> : null}
                </Field>
                <Button disabled={busy || !parsed.success} onClick={submit}>
                    <DownloadIcon />
                    {busy ? t("export.busy") : t("export.submit")}
                </Button>
            </CardContent>
        </Card>
    )
}

type ImportCardProps = {
    empty: boolean
    importing: boolean
    progress: number
    onImport: (file: File, password: string) => Promise<boolean>
}

function ImportCard({ empty, importing, progress, onImport }: ImportCardProps) {
    const { t } = useTranslation("system")
    const inputRef = useRef<HTMLInputElement>(null)
    const [file, setFile] = useState<File | null>(null)
    const [password, setPassword] = useState("")
    const [confirming, setConfirming] = useState(false)
    const parsed = importFormSchema.safeParse({ password, file })

    return (
        <Card>
            <CardHeader>
                <CardTitle>{t("import.title")}</CardTitle>
                <CardDescription>{t("import.description")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {empty ? null : (
                    <Alert>
                        <ShieldAlertIcon />
                        <AlertTitle>{t("import.notEmptyTitle")}</AlertTitle>
                        <AlertDescription>
                            {t("import.notEmptyBefore")}
                            <code>pg_restore</code>
                            {t("import.notEmptyAfter")}
                        </AlertDescription>
                    </Alert>
                )}
                <Field>
                    <FieldLabel htmlFor="import-file">{t("import.file")}</FieldLabel>
                    <Input
                        id="import-file"
                        ref={inputRef}
                        type="file"
                        accept=".hbk"
                        disabled={!empty || importing}
                        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                    />
                    {file ? <FieldDescription>{formatSize(file.size)}</FieldDescription> : null}
                </Field>
                <Field>
                    <FieldLabel htmlFor="import-password">{t("import.password")}</FieldLabel>
                    <Input
                        id="import-password"
                        type="password"
                        autoComplete="off"
                        disabled={!empty || importing}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                    />
                </Field>
                {importing ? (
                    <div className="space-y-1.5">
                        <Progress value={progress} />
                        <p className="text-muted-foreground text-xs">
                            {progress < 100 ? t("import.uploading", { progress }) : t("import.processing")}
                        </p>
                    </div>
                ) : null}
                <Button
                    variant="destructive"
                    disabled={!empty || importing || !parsed.success}
                    onClick={() => setConfirming(true)}
                >
                    <UploadIcon />
                    {importing ? t("import.busy") : t("import.submit")}
                </Button>
            </CardContent>
            <ConfirmDeleteDialog
                open={confirming}
                onOpenChange={setConfirming}
                title={t("import.confirmTitle")}
                description={t("import.confirmDescription")}
                confirmLabel={t("import.confirmLabel")}
                onConfirm={async () => {
                    if (!file) return false
                    const ok = await onImport(file, password)
                    if (ok) {
                        setFile(null)
                        setPassword("")
                        if (inputRef.current) inputRef.current.value = ""
                    }
                    return ok
                }}
            />
        </Card>
    )
}

export function BackupPanel() {
    const { t } = useTranslation("system")
    const { status } = useSystemStatus()
    const backup = useSystemBackup()

    if (backup.imported) {
        return (
            <Alert>
                <ShieldAlertIcon />
                <AlertTitle>{t("done.title")}</AlertTitle>
                <AlertDescription className="space-y-3">
                    <p>{backup.imported}</p>
                    <p>{t("done.restart")}</p>
                    <Button onClick={() => window.location.assign("/login")}>{t("done.login")}</Button>
                </AlertDescription>
            </Alert>
        )
    }

    return (
        <div className="grid gap-4 lg:grid-cols-2">
            <ExportCard busy={backup.exporting} onExport={backup.exportBackup} />
            <ImportCard
                empty={status?.empty ?? false}
                importing={backup.importing}
                progress={backup.progress}
                onImport={backup.importBackup}
            />
        </div>
    )
}
