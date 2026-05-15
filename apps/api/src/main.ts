import 'dotenv/config'
import { buildApp } from './app'

const PORT = parseInt(process.env.PORT ?? '3000', 10)

async function main() {
  const app = await buildApp()

  await app.listen({ port: PORT, host: '0.0.0.0' })
  app.log.info(`FlowForge API listening on port ${PORT}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
