import Knex from 'knex'
import { config } from './index'

function createKnexInstance() {
  if (config.isTest) {
    return Knex({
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
    })
  }

  return Knex({
    client: 'pg',
    connection: {
      host: config.db.host,
      port: config.db.port,
      database: config.db.name,
      user: config.db.user,
      password: config.db.password,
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
  })
}

export const db = createKnexInstance()
