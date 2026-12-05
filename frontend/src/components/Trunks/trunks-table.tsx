// Tabela de troncos (presentacional): nome (link para as tarifas), autenticação, destino, formato do número, status e menu de ações.
import { Link } from "@tanstack/react-router"
import { CoinsIcon, NetworkIcon, PowerIcon } from "lucide-react"
import { ToneBadge } from "@/components/shared/badges/tone-badge"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { RowActions } from "@/components/shared/layout/row-actions"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { trunkAuthTypeLabels, trunkNumberFormatLabels, trunkStatusLabels } from "@/hooks/use-trunks"
import type { TrunksTableProps } from "./types"

const skeletonKeys = ["a", "b", "c", "d", "e"]

export function TrunksTable({ trunks, loading, hasFilters, onEdit, onDelete, onToggleStatus }: TrunksTableProps) {
    if (!loading && trunks.length === 0) {
        return (
            <TableEmpty
                icon={NetworkIcon}
                title="Nenhum tronco encontrado"
                hasFilters={hasFilters}
                emptyHint="Cadastre a primeira operadora."
            />
        )
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Autenticação</TableHead>
                    <TableHead>Destino</TableHead>
                    <TableHead>Formato do número</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-10" />
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading
                    ? skeletonKeys.map((rowKey) => (
                          <TableRow key={rowKey}>
                              {skeletonKeys.slice(0, 5).map((cellKey) => (
                                  <TableCell key={cellKey}>
                                      <Skeleton className="h-4 w-full max-w-32" />
                                  </TableCell>
                              ))}
                              <TableCell />
                          </TableRow>
                      ))
                    : trunks.map((trunk) => (
                          <TableRow key={trunk.id}>
                              <TableCell className="font-medium">{trunk.name}</TableCell>
                              <TableCell>{trunkAuthTypeLabels[trunk.authType]}</TableCell>
                              <TableCell className="font-mono text-xs">
                                  {trunk.host}:{trunk.port} {trunk.transport.toUpperCase()}
                              </TableCell>
                              <TableCell className="text-muted-foreground">
                                  {trunkNumberFormatLabels[trunk.numberFormat]}
                              </TableCell>
                              <TableCell>
                                  <ToneBadge tone={trunk.status === "active" ? "success" : "danger"}>
                                      {trunkStatusLabels[trunk.status]}
                                  </ToneBadge>
                              </TableCell>
                              <TableCell>
                                  <RowActions
                                      label={trunk.name}
                                      onEdit={() => onEdit(trunk)}
                                      onDelete={() => onDelete(trunk)}
                                  >
                                      <DropdownMenuItem render={<Link to="/rates" search={{ trunk: trunk.id }} />}>
                                          <CoinsIcon />
                                          Tarifas (custo do LCR)
                                      </DropdownMenuItem>
                                      <DropdownMenuItem onClick={() => onToggleStatus(trunk)}>
                                          <PowerIcon />
                                          {trunk.status === "active" ? "Inativar" : "Ativar"}
                                      </DropdownMenuItem>
                                  </RowActions>
                              </TableCell>
                          </TableRow>
                      ))}
            </TableBody>
        </Table>
    )
}
