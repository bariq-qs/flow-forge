import type { Knex } from 'knex'
import 'dotenv/config'

const config: Record<string, Knex.Config> = {
  development: {
    client: 'pg',
    connection: {
      host: process.env.DB_HOST ?? 'localhost',
      port: Number(process.env.DB_PORT ?? 5432),
      database: process.env.DB_NAME ?? 'flowforge',
      user: process.env.DB_USER ?? 'postgres',
      password: process.env.DB_PASSWORD ?? 'postgres',
    },
    pool: { min: 2, max: 10 },
    migrations: {
      directory: './src/models/migrations',
      extension: 'ts',
    },
    seeds: {
      directory: './src/models/seeds',
      extension: 'ts',
    },
  },

  test: {
    client: 'better-sqlite3',
    connection: { filename: ':memory:' },
    useNullAsDefault: true,
    migrations: {
      directory: './src/models/migrations',
      extension: 'ts',
    },
    seeds: {
      directory: './src/models/seeds',
      extension: 'ts',
    },
  },

  production: {
    client: 'pg',
    connection: {
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT ?? 5432),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      ssl: { rejectUnauthorized: false },
    },
    pool: { min: 2, max: 10 },
    migrations: {
      directory: './src/models/migrations',
      extension: 'ts',
    },
  },
}

export default config
