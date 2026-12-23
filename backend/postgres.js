import postgres from 'postgres'
import {randomBytes,createHash} from 'node:crypto'

export const digest=value=>createHash('sha256').update(value).digest('hex')
export const random=()=>randomBytes(32).toString('hex')

export async function setup(query) {
  // A private schema keeps app data separate from provider-managed tables.
  const statements = [
    'CREATE SCHEMA IF NOT EXISTS forno',
    'CREATE TABLE IF NOT EXISTS forno.users(id uuid PRIMARY KEY,email text UNIQUE NOT NULL,salt text NOT NULL,hash text NOT NULL,active boolean NOT NULL DEFAULT true)',
    'CREATE TABLE IF NOT EXISTS forno.sessions(token text PRIMARY KEY,uid uuid REFERENCES forno.users,expires bigint NOT NULL)',
    'CREATE INDEX IF NOT EXISTS forno_session_expiry ON forno.sessions(expires)',
    'CREATE TABLE IF NOT EXISTS forno.invites(code text PRIMARY KEY,email text NOT NULL,expires bigint NOT NULL)',
    'CREATE TABLE IF NOT EXISTS forno.records(uid uuid REFERENCES forno.users,k text,rev integer NOT NULL,data text,PRIMARY KEY(uid,k))',
    'CREATE TABLE IF NOT EXISTS forno.attempts(key text PRIMARY KEY, hits integer NOT NULL,expires bigint NOT NULL)'
  ]
  for (const statement of statements) await query(statement)
}

let client,initialized
export function database() {
  const url = [process.env.DATABASE_URL_POOLED,process.env.DATABASE_URL,process.env.POSTGRES_URL].find(s=>/^postgres(ql)?:\/\//.test(s))
  if(!url) throw new Error('DATABASE_URL ausente')
  client ??= postgres(url,{max:3,prepare:false,idle_timeout:15,connect_timeout:10,ssl:'verify-full',onnotice:()=>{}})
  if(!initialized) {
    initialized=client.begin(async tx=>{
      await tx.unsafe("SELECT pg_advisory_xact_lock(278418209)")
      await setup(statement=>tx.unsafe(statement))
    }).catch(e=>{initialized=null;throw e})
  }
  return initialized.then(()=>async (statement,args=[])=>client.unsafe(statement,args))
}

export async function invite(email) {
  const query=await database()
  const code=random()
  await query('INSERT INTO forno.invites VALUES ($1,$2,$3)',[digest(code),email.trim().toLowerCase(),Date.now()+7*86400000])
  return code
}
