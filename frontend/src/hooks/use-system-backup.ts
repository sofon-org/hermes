// Backup do sistema (/system): export do banco inteiro cifrado com senha, import em sistema vazio e se o sistema está vazio.
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { toast } from "sonner"
import { z } from "zod"
import { api } from "@/lib/api"
import { apiBlobError, apiError } from "@/lib/api-error"
import type { ApiGet } from "@/lib/api-schema"
import { downloadBlob } from "@/lib/download-blob"

export type SystemStatus = ApiGet<"/api/v1/system/status">["status"]

export const MIN_BACKUP_PASSWORD = 12

const password = z.string().min(MIN_BACKUP_PASSWORD, `Use pelo menos ${MIN_BACKUP_PASSWORD} caracteres`).max(256)

// Export: a senha é digitada duas vezes, porque um erro de digitação aqui deixa o backup sem como abrir.
export const exportFormSchema = z
    .object({ password, confirm: z.string() })
    .refine((value) => value.password === value.confirm, { path: ["confirm"], message: "As senhas não conferem" })

export const importFormSchema = z.object({ password, file: z.instanceof(File, { message: "Escolha o arquivo .hbk" }) })

export const formatSize = (bytes: number) =>
    bytes >= 1024 ** 3
        ? `${(bytes / 1024 ** 3).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} GB`
        : `${(bytes / 1024 ** 2).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`

const filenameOf = (disposition: unknown) =>
    /filename="([^"]+)"/.exec(String(disposition ?? ""))?.[1] ?? "hermes-backup.hbk"

export function useSystemStatus() {
    const { data, isLoading } = useQuery({
        queryKey: ["system", "status"],
        queryFn: async () => (await api.get<{ status: SystemStatus }>("/system/status")).data.status,
    })
    return { status: data ?? null, loading: isLoading }
}

export function useSystemBackup() {
    const queryClient = useQueryClient()
    const [exporting, setExporting] = useState(false)
    const [importing, setImporting] = useState(false)
    // 0 a 100 enquanto o arquivo sobe; depois de 100 o servidor ainda decifra e restaura (sem progresso)
    const [progress, setProgress] = useState(0)
    const [imported, setImported] = useState<string | null>(null)

    const exportBackup = async (secret: string) => {
        setExporting(true)
        const id = toast.loading("Gerando o backup. Em bancos grandes isso leva alguns minutos...")
        try {
            const response = await api.post<Blob>(
                "/system/export",
                { password: secret },
                { responseType: "blob", timeout: 0 },
            )
            downloadBlob(response.data, filenameOf(response.headers["content-disposition"]))
            toast.success("Backup baixado. Guarde o arquivo e a senha em lugares separados.", { id })
            return true
        } catch (err) {
            toast.error(await apiBlobError(err, "Não foi possível gerar o backup"), { id })
            return false
        } finally {
            setExporting(false)
        }
    }

    const importBackup = async (file: File, secret: string) => {
        setImporting(true)
        setProgress(0)
        try {
            const response = await api.post<{ message: string }>("/system/import", file, {
                headers: { "content-type": "application/octet-stream", "x-backup-password": secret },
                timeout: 0,
                // a sessão cai com o restore: a resposta de sucesso não pode disparar renovação de login
                skipRefresh: true,
                onUploadProgress: (event) =>
                    setProgress(event.total ? Math.round((event.loaded / event.total) * 100) : 0),
            })
            setImported(response.data.message)
            return true
        } catch (err) {
            toast.error(apiError(err, "Não foi possível restaurar o backup"))
            return false
        } finally {
            setImporting(false)
            await queryClient.invalidateQueries({ queryKey: ["system", "status"] })
        }
    }

    return { exporting, importing, progress, imported, exportBackup, importBackup }
}
