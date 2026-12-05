// Dialog que mostra um segredo gerado pelo servidor (senha) uma única vez, com botão de copiar e o aviso de que não volta.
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
import { Input } from "@/components/ui/input"

type SecretRevealDialogProps = {
    open: boolean
    onOpenChange: (open: boolean) => void
    title: string
    // o que o segredo destrava (ex: a URI da conta), mostrado na descrição
    subject: string
    secret: string
}

export function SecretRevealDialog({ open, onOpenChange, title, subject, secret }: SecretRevealDialogProps) {
    const [copied, setCopied] = useState(false)

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(secret)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        } catch {
            toast.error("Não foi possível copiar, selecione e copie na mão")
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>Senha SIP de {subject}.</DialogDescription>
                </DialogHeader>
                <div className="flex flex-col gap-3">
                    <div className="flex gap-2">
                        <Input
                            readOnly
                            value={secret}
                            aria-label="Senha gerada"
                            className="font-mono"
                            onFocus={(e) => e.target.select()}
                        />
                        <Button type="button" variant="outline" onClick={copy}>
                            {copied ? <CheckIcon /> : <CopyIcon />}
                            {copied ? "Copiada" : "Copiar"}
                        </Button>
                    </div>
                    <Alert>
                        <TriangleAlertIcon />
                        <AlertDescription>
                            Esta senha não aparece de novo. Copie agora; se perder, gere uma nova.
                        </AlertDescription>
                    </Alert>
                </div>
                <DialogFooter>
                    <Button type="button" onClick={() => onOpenChange(false)}>
                        Já copiei
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
