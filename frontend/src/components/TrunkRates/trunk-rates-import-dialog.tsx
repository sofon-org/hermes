// Dialog de importar tarifas por CSV: texto ou arquivo, modo Mesclar ou Substituir e o resultado com as linhas recusadas.
// Substituir apaga o que não veio no arquivo e pede confirmação num ConfirmDeleteDialog irmão: o dialog de importação
// some enquanto a confirmação está aberta (um por vez) e volta com o texto como estava.
import { useRef, useState } from "react"
import { Trans, useTranslation } from "react-i18next"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { DialogScrollArea } from "@/components/shared/dialogs/dialog-scroll-area"
import { FilterSelect } from "@/components/shared/pickers/filter-select"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import {
    type ImportMode,
    type ImportResult,
    importCsvExample,
    importModeHint,
    importModeLabels,
    parseRatesCsv,
} from "@/hooks/use-trunk-rates"
import i18n from "@/lib/i18n"
import type { TrunkRatesImportDialogProps } from "./types"

export function TrunkRatesImportDialog({ open, onOpenChange, onImport }: TrunkRatesImportDialogProps) {
    const { t } = useTranslation("rates")
    const [text, setText] = useState("")
    const [mode, setMode] = useState<ImportMode>("merge")
    const [error, setError] = useState<string | null>(null)
    const [busy, setBusy] = useState(false)
    const [confirming, setConfirming] = useState(false)
    const [result, setResult] = useState<ImportResult | null>(null)
    const fileRef = useRef<HTMLInputElement>(null)

    const run = async () => {
        const parsed = parseRatesCsv(text)
        if (parsed.error) {
            setError(parsed.error)
            return false
        }
        setError(null)
        setBusy(true)
        const done = await onImport(parsed.rows, mode)
        setBusy(false)
        if (done) setResult(done)
        return done !== null
    }

    const submit = () => {
        const parsed = parseRatesCsv(text)
        if (parsed.error) return setError(parsed.error)
        setError(null)
        if (mode === "replace") setConfirming(true)
        else void run()
    }

    const onFile = async (file: File | undefined) => {
        if (!file) return
        setText(await file.text())
        setResult(null)
        setError(null)
        if (fileRef.current) fileRef.current.value = ""
    }

    return (
        <>
            <Dialog open={open && !confirming} onOpenChange={onOpenChange}>
                <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden! sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>{t("import.title")}</DialogTitle>
                        <DialogDescription>{t("import.description")}</DialogDescription>
                    </DialogHeader>
                    <DialogScrollArea>
                        <FieldGroup className="in-data-[has-overflow-y]:pr-3">
                            <Field data-invalid={error !== null}>
                                <FieldLabel htmlFor="rates-csv">{t("import.csv")}</FieldLabel>
                                <Textarea
                                    id="rates-csv"
                                    value={text}
                                    onChange={(event) => {
                                        setText(event.target.value)
                                        setResult(null)
                                    }}
                                    placeholder={importCsvExample()}
                                    rows={8}
                                    className="max-h-60 overflow-auto font-mono text-xs"
                                    aria-invalid={error !== null}
                                    spellCheck={false}
                                />
                                <FieldDescription>
                                    <Trans t={t} i18nKey="import.csvHelp" components={{ code: <code /> }} />
                                </FieldDescription>
                                <pre className="bg-muted/50 rounded-md border px-3 py-2 font-mono text-xs">
                                    {importCsvExample()}
                                </pre>
                                {error ? <FieldError errors={[{ message: error }]} /> : null}
                                <div>
                                    <input
                                        ref={fileRef}
                                        type="file"
                                        accept=".csv,.txt,text/csv,text/plain"
                                        className="hidden"
                                        onChange={(event) => void onFile(event.target.files?.[0])}
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fileRef.current?.click()}
                                    >
                                        {t("import.chooseFile")}
                                    </Button>
                                </div>
                                <FieldDescription className="flex flex-wrap items-center gap-x-1">
                                    {t("import.template")}
                                    <a className="underline" href="/modelos/tarifas-brasil.xlsx" download>
                                        XLSX
                                    </a>
                                    {t("import.templateOr")}
                                    <a className="underline" href="/modelos/tarifas-brasil.csv" download>
                                        CSV
                                    </a>
                                </FieldDescription>
                            </Field>
                            <Field>
                                <FieldLabel>{t("import.mode")}</FieldLabel>
                                <FilterSelect
                                    label={t("import.modeLabel")}
                                    value={mode}
                                    onValueChange={setMode}
                                    items={importModeLabels()}
                                    className="w-full"
                                />
                                <FieldDescription>{importModeHint(mode)}</FieldDescription>
                            </Field>
                            {result ? <ImportResultView result={result} /> : null}
                        </FieldGroup>
                    </DialogScrollArea>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
                            {result ? t("import.close") : t("import.cancel")}
                        </Button>
                        <Button type="button" onClick={submit} disabled={busy}>
                            {busy ? t("import.importing") : t("import.submit")}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <ConfirmDeleteDialog
                open={open && confirming}
                onOpenChange={(next) => !next && setConfirming(false)}
                title={t("import.replaceTitle")}
                description={t("import.replaceDescription")}
                confirmLabel={t("import.replaceConfirm")}
                onConfirm={run}
            />
        </>
    )
}

function ImportResultView({ result }: { result: ImportResult }) {
    const { t } = useTranslation("rates")
    return (
        <div className="flex flex-col gap-2 rounded-md border px-3 py-2 text-sm" role="status">
            <p>
                <Trans
                    t={t}
                    i18nKey="import.summary"
                    values={{
                        created: result.created,
                        updated: result.updated,
                        removed: result.removed,
                        rejected: result.rejected.length,
                    }}
                    components={{ strong: <strong /> }}
                />
            </p>
            {result.rejected.length > 0 ? (
                <ul className="text-muted-foreground flex max-h-40 flex-col gap-1 overflow-auto text-xs">
                    {result.rejected.map((item) => (
                        <li key={`${item.row}-${item.prefix}`}>
                            {t(item.prefix ? "import.rejectedRowPrefix" : "import.rejectedRow", {
                                row: item.row,
                                prefix: item.prefix,
                                reason: i18n.t(`errors:${item.reason}`, { defaultValue: item.reason }),
                            })}
                        </li>
                    ))}
                </ul>
            ) : null}
        </div>
    )
}
