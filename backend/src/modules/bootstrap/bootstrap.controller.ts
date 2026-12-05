// Controllers do primeiro acesso. Depois de criar o super_admin a sessão já nasce aberta (cookies), sem passar pelo login.
import { withErrorHandling } from '../../lib/errors'
import { setAuthCookies } from '../auth/auth.cookies'
import * as AuthService from '../auth/auth.service'
import * as BootstrapService from './bootstrap.service'
import { bootstrapSchema } from './schemas/bootstrap.schema'

export const status = withErrorHandling(async (_req, reply) =>
    reply.send({ success: true, message: 'Situação do primeiro acesso', status: await BootstrapService.getStatus() }),
)

export const run = withErrorHandling(async (req, reply) => {
    const input = bootstrapSchema.parse(req.body)
    const token = req.headers['x-bootstrap-token']
    await BootstrapService.runBootstrap(input, typeof token === 'string' ? token : undefined)
    const { user, tokens } = await AuthService.login({ email: input.email, password: input.password })
    setAuthCookies(reply, tokens)
    return reply.status(201).send({ success: true, message: 'Servidor configurado', user })
})
