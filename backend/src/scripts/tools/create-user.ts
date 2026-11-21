// Bootstrap do primeiro super_admin direto no banco; depois dele o cadastro é por POST /users.
// Uso: NEW_USER_PASSWORD='...' bun run user:create <email> "<nome>"
// A senha vem por env e não por argumento para não ficar no histórico do shell nem na lista de processos.
import { z } from 'zod'
import { db } from '../../db/client'
import { users } from '../../db/schema'
import { hashPassword } from '../../lib/security/password'

const [rawEmail, name] = process.argv.slice(2)
const email = rawEmail?.trim().toLowerCase()
const password = process.env.NEW_USER_PASSWORD

if (!email || !name || !z.email().safeParse(email).success) {
    console.error(`Uso: NEW_USER_PASSWORD='...' bun run user:create <email> "<nome>"`)
    process.exit(1)
}
if (!password || password.length < 12) {
    console.error('✖ Defina NEW_USER_PASSWORD com no mínimo 12 caracteres')
    process.exit(1)
}

const [created] = await db
    .insert(users)
    .values({ email, name, role: 'super_admin', password: await hashPassword(password) })
    .returning({ id: users.id, email: users.email })

console.log(`✔ super_admin criado: ${created?.email} id=${created?.id}`)
process.exit(0)
