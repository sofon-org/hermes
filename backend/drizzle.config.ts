// Config do drizzle-kit: onde ficam os schemas e pra onde vão as migrations geradas.
import 'dotenv/config'
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
    out: './drizzle',
    schema: './src/db/schema/index.ts',
    dialect: 'postgresql',
    dbCredentials: {
        url: process.env.DATABASE_URL as string,
    },
    strict: true,
    verbose: true,
})
