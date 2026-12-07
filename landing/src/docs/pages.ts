// Páginas da documentação: Markdown em src/docs/<idioma>, carregado como texto no build. Mesmos slugs nos dois idiomas.
import type { Lang } from "@/lib/i18n"
import enAdrs from "./en/adrs.md?raw"
import enCdr from "./en/cdr.md?raw"
import enComecando from "./en/comecando.md?raw"
import enDeploy from "./en/deploy.md?raw"
import enDesenvolvimento from "./en/desenvolvimento.md?raw"
import enDominiosSip from "./en/dominios-sip.md?raw"
import enNumerosEContas from "./en/numeros-e-contas.md?raw"
import enOperacao from "./en/operacao.md?raw"
import enRoteamento from "./en/roteamento.md?raw"
import ptAdrs from "./pt-BR/adrs.md?raw"
import ptCdr from "./pt-BR/cdr.md?raw"
import ptComecando from "./pt-BR/comecando.md?raw"
import ptDeploy from "./pt-BR/deploy.md?raw"
import ptDesenvolvimento from "./pt-BR/desenvolvimento.md?raw"
import ptDominiosSip from "./pt-BR/dominios-sip.md?raw"
import ptNumerosEContas from "./pt-BR/numeros-e-contas.md?raw"
import ptOperacao from "./pt-BR/operacao.md?raw"
import ptRoteamento from "./pt-BR/roteamento.md?raw"

export type DocPage = { slug: string; title: string; group: string; body: string }

export const docPages: Record<Lang, DocPage[]> = {
    "pt-BR": [
        { slug: "comecando", title: "O que é o Hermes", group: "Início", body: ptComecando },
        { slug: "desenvolvimento", title: "Subir em desenvolvimento", group: "Instalação", body: ptDesenvolvimento },
        { slug: "deploy", title: "Deploy em produção", group: "Instalação", body: ptDeploy },
        { slug: "dominios-sip", title: "DNS e domínio SIP", group: "Instalação", body: ptDominiosSip },
        { slug: "numeros-e-contas", title: "DIDs e contas SIP", group: "Uso", body: ptNumerosEContas },
        { slug: "roteamento", title: "Rotas, grupos e tarifas", group: "Uso", body: ptRoteamento },
        { slug: "cdr", title: "Chamadas (CDR) e erros SIP", group: "Uso", body: ptCdr },
        { slug: "operacao", title: "Monitoramento, backup e operação", group: "Operação", body: ptOperacao },
        { slug: "adrs", title: "Decisões (ADRs)", group: "Referência", body: ptAdrs },
    ],
    en: [
        { slug: "comecando", title: "What Hermes is", group: "Start", body: enComecando },
        { slug: "desenvolvimento", title: "Run in development", group: "Setup", body: enDesenvolvimento },
        { slug: "deploy", title: "Production deploy", group: "Setup", body: enDeploy },
        { slug: "dominios-sip", title: "DNS and SIP domain", group: "Setup", body: enDominiosSip },
        { slug: "numeros-e-contas", title: "DIDs and SIP accounts", group: "Usage", body: enNumerosEContas },
        { slug: "roteamento", title: "Routes, groups and rates", group: "Usage", body: enRoteamento },
        { slug: "cdr", title: "Calls (CDR) and SIP errors", group: "Usage", body: enCdr },
        { slug: "operacao", title: "Monitoring, backup and operation", group: "Operation", body: enOperacao },
        { slug: "adrs", title: "Decisions (ADRs)", group: "Reference", body: enAdrs },
    ],
}
