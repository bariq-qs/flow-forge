// Registers tsx as a CommonJS require hook so Knex can require .ts migration files
import { register } from 'tsx/cjs/api'
register()
