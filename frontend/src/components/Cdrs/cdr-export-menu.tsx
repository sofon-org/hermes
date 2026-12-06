// Botão "Exportar" do CDR com o formato à escolha: CSV (sistemas), Excel (planilha) e PDF (imprimir).
import { ChevronDownIcon, DownloadIcon, FileSpreadsheetIcon, FileTextIcon, TableIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { type CdrExportFormat, cdrExportLabels } from "@/hooks/use-cdrs"

const icons = { csv: TableIcon, xlsx: FileSpreadsheetIcon, pdf: FileTextIcon } as const

type CdrExportMenuProps = { disabled: boolean; exporting: boolean; onExport: (format: CdrExportFormat) => void }

export function CdrExportMenu({ disabled, exporting, onExport }: CdrExportMenuProps) {
    const { t } = useTranslation("cdrs")
    const labels = cdrExportLabels()
    return (
        <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" disabled={disabled || exporting} />}>
                <DownloadIcon />
                {exporting ? t("export.exporting") : t("export.button")}
                <ChevronDownIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {(Object.keys(labels) as CdrExportFormat[]).map((format) => {
                    const Icon = icons[format]
                    return (
                        <DropdownMenuItem key={format} onClick={() => onExport(format)}>
                            <Icon />
                            {labels[format]}
                        </DropdownMenuItem>
                    )
                })}
            </DropdownMenuContent>
        </DropdownMenu>
    )
}
