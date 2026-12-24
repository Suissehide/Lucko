import pg from 'pg'

// Repart d'une base vide : les tests créent des comptes, des rooms et des inscriptions
const url = new URL(process.env.DATABASE_URL)
const name = url.pathname.slice(1)
if (!/^\w+_e2e$/.test(name))
  throw new Error(`Base « ${name} » refusée : son nom doit finir par _e2e`)

url.pathname = '/postgres'
url.search = ''
const client = new pg.Client({ connectionString: url.href })
await client.connect()
await client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
await client.query(`CREATE DATABASE ${name}`)
await client.end()
