// Textos da landing em português. É a fonte do tipo `Content`: o inglês (`en.ts`) precisa ter as mesmas chaves.
export const ptBR = {
    meta: {
        title: "Hermes: SIP trunking para provedores",
        description:
            "Hermes é uma plataforma de SIP trunking para provedores: Kamailio e RTPengine com painel para empresas, rotas, tarifas, CDR e monitoramento.",
    },
    nav: {
        aria: "Principal",
        home: "Hermes, ir para o topo",
        links: { features: "Recursos", architecture: "Arquitetura", performance: "Desempenho", panel: "Painel" },
        cta: "Ver o painel",
        switchTo: "Mudar o idioma para inglês",
        switchLabel: "EN",
    },
    hero: {
        title: "Do cadastro da empresa à chamada, num só painel",
        lead: "Kamailio roteia a sinalização, RTPengine repassa a mídia e um painel só cuida das empresas clientes, rotas, tarifas, CDR e monitoramento.",
        primary: "Ver o painel",
        secondary: "Ver o que faz",
        alt: "Painel do Hermes com tentativas, taxa de atendimento, chamadas recentes e operadora",
    },
    features: {
        title: "Tudo que uma operação de SIP trunking pede, num só lugar",
        lead: "Um proxy SIP com painel, feito para a equipe do provedor e para o portal das empresas clientes.",
        tenants: ["contas por senha e por IP", "DIDs em estoque", "limite de canais"],
        groups: ["Grupo nacional", "Grupo São Paulo", "Grupo celular SP"],
        monitoring: {
            trunkA: "Tronco operadora A",
            trunkB: "Tronco operadora B",
            extension: "Ramal 1000@acme",
            queue: "Fila de CDR",
            up: "no ar",
            registered: "registrado",
            clear: "sem acúmulo",
        },
        cards: {
            multitenant: {
                name: "Multiempresa de verdade",
                description:
                    "Cada empresa cliente é um tenant isolado, com domínio SIP próprio, contas SIP por senha ou IP, DIDs em estoque e limite de canais.",
                cta: "Ver a arquitetura",
            },
            lcr: {
                name: "Rotas com LCR por custo",
                description:
                    "Prefixo para grupo de tronco, com failover em ordem e escolha pelo menor custo. Tarifa com mínimo e incremento.",
                cta: "Ver a arquitetura",
            },
            cdr: {
                name: "CDR que não se perde",
                description:
                    "O Kamailio publica no RabbitMQ e o worker grava. Worker parado: o CDR espera na fila. Exporta CSV, Excel e PDF.",
                cta: "Ver as medições",
            },
            monitoring: {
                name: "Monitoramento com aviso",
                description: "Troncos, ramais e infraestrutura vigiados, com aviso por webhook quando algo cai.",
                cta: "Ver o diagnóstico",
            },
            portal: {
                name: "Portal da empresa",
                description:
                    "Cada empresa entra no próprio portal. O admin gerencia usuários, o user lê só o que foi atribuído a ele.",
                cta: "Ver o painel",
            },
            backup: {
                name: "Backup e primeiro acesso",
                description:
                    "Backup e restauração cifrados. O primeiro acesso guiado cria o super_admin, o domínio base e o plano padrão.",
                cta: "Ver o painel",
            },
            caller: {
                name: "BINA aberta e fuso por empresa",
                description:
                    "Identidade de origem em P-Asserted-Identity, Remote-Party-ID e From. CDR e exportação no fuso de cada empresa.",
                cta: "Ver o diagnóstico",
            },
        },
    },
    showcase: {
        title: "O painel, funcionando",
        lead: "Telas reais do Hermes, com dados de demonstração: três empresas, sete contas SIP e 802 chamadas de exemplo.",
        tablist: "Telas do painel",
        screens: {
            chamadas: {
                title: "Chamadas (CDR)",
                text: "Cada chamada com origem, destino, empresa, operadora, duração, código SIP e causa Q.850. Filtro por período e exportação.",
                alt: "Tela de chamadas do Hermes com filtros e a lista de CDR",
            },
            contas: {
                title: "Empresa e contas SIP",
                text: "Domínio SIP próprio, limite de canais, plano de rotas e as contas SIP de cada empresa num lugar só.",
                alt: "Tela de uma empresa no Hermes com a lista de contas SIP",
            },
            empresas: {
                title: "Empresas clientes",
                text: "Todas as empresas do provedor com domínio, canais, plano e status. Cadastro em poucos passos.",
                alt: "Tela de empresas clientes do Hermes",
            },
        },
    },
    diagnosis: {
        title: "Erro de SIP explicado em português",
        lead: "A equipe entende por que a chamada não completou sem abrir log: cada código vem com o motivo e a próxima ação.",
        sip: [
            ["SIP 486", "Ocupado"],
            ["SIP 404", "Número inexistente"],
            ["SIP 408", "Sem resposta do destino"],
            ["SIP 480", "Destino indisponível"],
            ["SIP 503", "Serviço indisponível"],
            ["SIP 603", "Recusada pelo destino"],
        ],
        q850: [
            ["Q.850 16", "Chamada encerrada normalmente"],
            ["Q.850 17", "Usuário ocupado"],
            ["Q.850 19", "Sem resposta do usuário"],
            ["Q.850 21", "Chamada rejeitada"],
            ["Q.850 28", "Formato de número inválido"],
            ["Q.850 34", "Sem circuito disponível"],
        ],
    },
    architecture: {
        title: "Quatro peças, cada uma no seu papel",
        lead: "Só o proxy e o repasse de mídia ficam no caminho da chamada. O resto cuida de cadastro, tarifa e relatório.",
        layers: [
            {
                title: "Sinalização",
                tech: "Kamailio 6.0",
                text: "Proxy SIP: recebe e origina as chamadas das empresas e escolhe a operadora. Configurado só por variáveis de ambiente.",
            },
            {
                title: "Mídia",
                tech: "RTPengine",
                text: "Repassa o áudio sem transcodificar. Roda em userspace e, na VPS, pode usar o modo kernel.",
            },
            {
                title: "Controle",
                tech: "API Fastify, worker e painel",
                text: "Cadastros, rotas, tarifas e relatórios. O worker grava o CDR, recarrega o Kamailio e monitora.",
            },
            {
                title: "Dados",
                tech: "PostgreSQL, Redis e RabbitMQ",
                text: "O Kamailio lê views kam_* no Postgres. O CDR passa por uma fila durável antes de virar linha.",
            },
        ],
    },
    performance: {
        title: "Medido, não prometido",
        lead: "Resultados de testes de carga com sipp, rodados no pior cenário que tínhamos à mão.",
        stats: [
            { unit: "chamadas", text: "a 50 por segundo, pico de 1001 canais: 0 falhas e 3000 CDRs gravados." },
            { unit: "canais", text: "na rampa até 300 chamadas por segundo, com um CDR por chamada completa." },
            { unit: "ms", text: "para listar o CDR com 2 milhões de linhas. Antes, cerca de 300 ms." },
            { unit: "views", text: "kam_* que o Kamailio consulta, todas respondendo em menos de 10 ms." },
        ],
        environment:
            "Ambiente: Mac com Apple M4, Docker limitado a 2 vCPUs e 2 GB, Kamailio emulado (amd64 sobre ARM) e o gerador de carga na mesma máquina. Numa VPS Linux o Kamailio roda nativo e o limite deve subir, mas isso ainda não foi medido.",
    },
    footer: { tagline: "Plataforma de SIP trunking para provedores." },
}

export type Content = typeof ptBR
