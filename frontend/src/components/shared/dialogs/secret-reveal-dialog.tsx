// Dialog que mostra os dados de acesso gerados pelo servidor uma única vez: usuário e host (quando há), a senha em destaque,
// cada um com botão de copiar, "Copiar tudo" e o aviso de que a senha não volta.
import { CheckIcon, CopyIcon, TriangleAlertIcon } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import i18n from "@/lib/i18n"
import { cn } from "@/lib/utils"

type SecretRevealDialogProps = {
    open: boolean
    onOpenChange: (open: boolean) => void
    title: string
    // o que o segredo destrava (ex: a URI da conta), mostrado na descrição quando não há usuário e host
    subject: string
    secret: string
    // dados de registro do telefone: com os dois, o dialog vira um cartão de acesso completo
    username?: string
    host?: string
}

const writeClipboard = async (text: string) => {
    try {
        await navigator.clipboard.writeText(text)
        return true
    } catch {
        toast.error(i18n.t("shared:secret.copyFailed"))
        return false
    }
}

// `copyable` só quando não há o botão de copiar tudo (dialog só com a senha)
function CopyRow({
    label,
    value,
    strong,
    copyable,
}: {
    label: string
    value: string
    strong?: boolean
    copyable?: boolean
}) {
    const { t } = useTranslation("shared")
    const [copied, setCopied] = useState(false)
    const copy = async () => {
        if (!(await writeClipboard(value))) return
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }
    return (
        <div className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
                <p className="text-muted-foreground text-xs">{label}</p>
                <p className={cn("font-mono break-all", strong ? "text-base" : "text-sm")}>{value}</p>
            </div>
            {copyable ? (
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={copy}
                    aria-label={t("secret.copyField", { label: label.toLowerCase() })}
                >
                    {copied ? <CheckIcon /> : <CopyIcon />}
                    {copied ? t("secret.copied") : t("secret.copy")}
                </Button>
            ) : null}
        </div>
    )
}

export function SecretRevealDialog({
    open,
    onOpenChange,
    title,
    subject,
    secret,
    username,
    host,
}: SecretRevealDialogProps) {
    const { t } = useTranslation("shared")
    const [copiedAll, setCopiedAll] = useState(false)
    const hasAccess = Boolean(username && host)

    const copyAll = async () => {
        if (!(await writeClipboard(t("secret.copyAllText", { username, host, secret })))) return
        setCopiedAll(true)
        setTimeout(() => setCopiedAll(false), 2000)
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>
                        {hasAccess ? t("secret.useToRegister") : t("secret.sipPassword", { subject })}
                    </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col gap-2.5">
                    <div className="divide-y overflow-hidden rounded-xl border">
                        {hasAccess ? (
                            <>
                                <CopyRow label={t("secret.username")} value={username as string} />
                                <CopyRow label={t("secret.host")} value={host as string} />
                            </>
                        ) : null}
                        <CopyRow label={t("secret.password")} value={secret} strong copyable={!hasAccess} />
                    </div>
                    {hasAccess ? (
                        <Button type="button" onClick={copyAll} className="w-full">
                            {copiedAll ? <CheckIcon /> : <CopyIcon />}
                            {copiedAll ? t("secret.copiedAll") : t("secret.copyAll")}
                        </Button>
                    ) : null}
                    <Alert className="mt-1">
                        <TriangleAlertIcon />
                        <AlertDescription>{t("secret.warning")}</AlertDescription>
                    </Alert>
                </div>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        {t("secret.done")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
