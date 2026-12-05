// Dialog que mostra os dados de acesso gerados pelo servidor uma única vez: usuário e host (quando há), a senha em destaque,
// cada um com botão de copiar, "Copiar tudo" e o aviso de que a senha não volta.
import { CheckIcon, CopyIcon, TriangleAlertIcon } from "lucide-react"
import { useState } from "react"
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
        toast.error("Não foi possível copiar, selecione e copie na mão")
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
                    aria-label={`Copiar ${label.toLowerCase()}`}
                >
                    {copied ? <CheckIcon /> : <CopyIcon />}
                    {copied ? "Copiado" : "Copiar"}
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
    const [copiedAll, setCopiedAll] = useState(false)
    const hasAccess = Boolean(username && host)

    const copyAll = async () => {
        if (!(await writeClipboard(`Usuário: ${username}\nHost: ${host}\nSenha: ${secret}`))) return
        setCopiedAll(true)
        setTimeout(() => setCopiedAll(false), 2000)
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>
                        {hasAccess ? "Use estes dados para registrar o telefone." : `Senha SIP de ${subject}.`}
                    </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col gap-2.5">
                    <div className="divide-y overflow-hidden rounded-xl border">
                        {hasAccess ? (
                            <>
                                <CopyRow label="Usuário" value={username as string} />
                                <CopyRow label="Host" value={host as string} />
                            </>
                        ) : null}
                        <CopyRow label="Senha" value={secret} strong copyable={!hasAccess} />
                    </div>
                    {hasAccess ? (
                        <Button type="button" onClick={copyAll} className="w-full">
                            {copiedAll ? <CheckIcon /> : <CopyIcon />}
                            {copiedAll ? "Tudo copiado" : "Copiar usuário, host e senha"}
                        </Button>
                    ) : null}
                    <Alert className="mt-1">
                        <TriangleAlertIcon />
                        <AlertDescription>
                            Esta senha não aparece de novo. Copie agora; se perder, gere uma nova.
                        </AlertDescription>
                    </Alert>
                </div>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        Já copiei
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
