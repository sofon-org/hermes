// Erro do refresh quando o backend recusou a sessão de verdade (401/403). Rede caída ou API reiniciando (5xx) não é
// sessão encerrada: quem chama mantém o usuário logado e tenta de novo depois.
export class SessionEndedError extends Error {
    constructor() {
        super("Sessão encerrada")
        this.name = "SessionEndedError"
    }
}
