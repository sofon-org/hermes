// Backup do sistema: baixar o banco inteiro cifrado e restaurar um backup num sistema vazio (migração de servidor).
import { DownloadIcon, ShieldAlertIcon, UploadIcon } from "lucide-react"
import { useRef, useState } from "react"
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

function ExportCard({ busy, onExport }: { busy: boolean; onExport: (password: string) => Promise<boolean> }) {
    const [password, setPassword] = useState("")
    const [confirm, setConfirm] = useState("")
    const parsed = exportFormSchema.safeParse({ password, confirm })
    const error = !parsed.success && confirm ? parsed.error.issues[0]?.message : null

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
                <CardTitle>Exportar backup</CardTitle>
                <CardDescription>
                    Baixa o banco inteiro (empresas, contas SIP, DIDs, troncos, tarifas, usuários e CDRs) num arquivo
                    cifrado. Serve para backup e para migrar de servidor.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <Field>
                    <FieldLabel htmlFor="export-password">Senha do arquivo</FieldLabel>
                    <Input
                        id="export-password"
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                    />
                    <FieldDescription>
                        Mínimo de {MIN_BACKUP_PASSWORD} caracteres. Sem ela o arquivo não abre, e não há como recuperar.
                    </FieldDescription>
                </Field>
                <Field data-invalid={error ? true : undefined}>
                    <FieldLabel htmlFor="export-confirm">Repita a senha</FieldLabel>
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
                    {busy ? "Gerando..." : "Baixar backup"}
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
    const inputRef = useRef<HTMLInputElement>(null)
    const [file, setFile] = useState<File | null>(null)
    const [password, setPassword] = useState("")
    const [confirming, setConfirming] = useState(false)
    const parsed = importFormSchema.safeParse({ password, file })

    return (
        <Card>
            <CardHeader>
                <CardTitle>Importar backup</CardTitle>
                <CardDescription>
                    Restaura um arquivo exportado por aqui. Só funciona em sistema vazio (sem empresas), por exemplo num
                    servidor novo que acabou de rodar as migrations.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {empty ? null : (
                    <Alert>
                        <ShieldAlertIcon />
                        <AlertTitle>Este sistema já tem dados</AlertTitle>
                        <AlertDescription>
                            Para não apagar nada por engano, a importação só roda quando não existe nenhuma empresa. Use
                            um servidor novo, ou restaure com <code>pg_restore</code> (veja o deploy/README).
                        </AlertDescription>
                    </Alert>
                )}
                <Field>
                    <FieldLabel htmlFor="import-file">Arquivo (.hbk)</FieldLabel>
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
                    <FieldLabel htmlFor="import-password">Senha do arquivo</FieldLabel>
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
                            {progress < 100
                                ? `Enviando o arquivo: ${progress}%`
                                : "Arquivo recebido. O servidor está decifrando e restaurando, não feche esta página."}
                        </p>
                    </div>
                ) : null}
                <Button
                    variant="destructive"
                    disabled={!empty || importing || !parsed.success}
                    onClick={() => setConfirming(true)}
                >
                    <UploadIcon />
                    {importing ? "Restaurando..." : "Restaurar backup"}
                </Button>
            </CardContent>
            <ConfirmDeleteDialog
                open={confirming}
                onOpenChange={setConfirming}
                title="Restaurar este backup?"
                description="O banco será substituído pelo conteúdo do arquivo, inclusive os usuários do painel: depois você entra com o login que estava no backup. Se algo falhar, o banco fica como estava."
                confirmLabel="Restaurar"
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
    const { status } = useSystemStatus()
    const backup = useSystemBackup()

    if (backup.imported) {
        return (
            <Alert>
                <ShieldAlertIcon />
                <AlertTitle>Backup restaurado</AlertTitle>
                <AlertDescription className="space-y-3">
                    <p>{backup.imported}</p>
                    <p>Reinicie a API e o worker para limpar conexões antigas do banco, e depois entre de novo.</p>
                    <Button onClick={() => window.location.assign("/login")}>Ir para o login</Button>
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
