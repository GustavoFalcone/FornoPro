import {randomUUID, scrypt, timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {database,digest,random} from './postgres.js'

const derive=promisify(scrypt)
const origin=process.env.APP_ORIGIN||'https://forno-pro.vercel.app'
const maxBytes=4000000
function fail(status,message){throw Object.assign(Error(message),{status})}

async function read(req,limit){
  if(Number(req.headers['content-length'])>limit)fail(413,'Arquivo muito grande.')
  let raw=req.body
  if(raw===undefined){
    const chunks=[]
    let n=0
    for await(const chunk of req){
      n+=chunk.length
      if(n>limit)fail(413,'Arquivo muito grande.')
      chunks.push(chunk)
    }
    raw=Buffer.concat(chunks)
  }
  if(Buffer.isBuffer(raw))raw=raw.toString('utf8')
  if(typeof raw!=='string')raw=JSON.stringify(raw)
  if(!raw||Buffer.byteLength(raw)>limit)fail(413,'Arquivo muito grande.')
  let result
  try{result=JSON.parse(raw)}catch{fail(400,'Dados inválidos.')}
  if(!result||typeof result!=='object'||Array.isArray(result))fail(400,'Dados inválidos.')
  return result
}

async function authenticate(query,req,register,token,now){
  const body=await read(req,2048)
  const email=String(body.email||'').trim().toLowerCase(),pw=body.password
  if(!/^\S+@\S+\.\S+$/.test(email)||email.length>200||typeof pw!=='string'||pw.length<10||pw.length>128)fail(400,'Confira o e-mail e a senha (10 a 128 caracteres).')
  const ip=req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown'
  await query('DELETE FROM forno.attempts WHERE expires<=$1',[now])
  for(const [key,limit] of [[ip,120],[email,12]]){
    const [row]=await query(`INSERT INTO forno.attempts VALUES ($1,1,$2)
      ON CONFLICT(key) DO UPDATE SET hits=forno.attempts.hits+1 RETURNING hits`,[digest(key),now+600000])
    if(row.hits>limit)fail(429,'Muitas tentativas. Aguarde 10 minutos.')
  }
  const [row]=await query('SELECT * FROM forno.users WHERE email=$1',[email])
  const salt=row?.salt||random()
  const hash=await derive(pw,salt,64,{N:32768,r:8,p:1,maxmem:67108864})
  let id=row?.id
  if(register){
    id=randomUUID()
    const [created]=await query(`WITH used AS (
      DELETE FROM forno.invites WHERE email=$1 AND expires>$2 AND code=$3 RETURNING email
    ) INSERT INTO forno.users(id,email,salt,hash)
      SELECT $4,email,$5,$6 FROM used ON CONFLICT(email) DO NOTHING RETURNING id`,
      [email,now,digest(String(body.code||'').trim()),id,salt,hash.toString('hex')])
    if(!created)fail(403,'Confira seu convite e e-mail. Se já tem uma conta, entre com sua senha.')
    await query('DELETE FROM forno.invites WHERE email=$1',[email])
  }else if(!row?.active||!timingSafeEqual(hash,Buffer.from(row.hash,'hex')))fail(401,'E-mail ou senha inválidos.')
  const session=random()
  await query('DELETE FROM forno.sessions WHERE expires<=$1 OR token=$2',[now,token])
  await query('INSERT INTO forno.sessions VALUES ($1,$2,$3)',[digest(session),id,now+2592000000])
  return {id,email,session}
}

export function handler(connect=database){
 return async function forno(req,res){
  res.setHeader('Content-Type','application/json; charset=utf-8')
  res.setHeader('Cache-Control','private, no-store')
  const send=data=>res.end(JSON.stringify(data))
  const cookie=(s,age)=>res.setHeader('Set-Cookie','forno='+s+'; HttpOnly; Path=/; SameSite=Lax; Max-Age='+age+'; Secure')
  try{
    const url=new URL(req.url,origin),path=url.pathname,post=req.method==='POST'
    if(!post&&req.method!=='GET')fail(405,'Método inválido.')
    if(post&&(req.headers.origin!==origin||req.headers['content-type']?.split(';')[0]!=='application/json'))fail(403,'Origem inválida.')
    const session=req.headers.cookie?.match(/(?:^|; *)forno=([a-f0-9]{64})\b/)?.[1]
    const token=digest(session||''),now=Date.now()
    if(path==='/api/session'&&!post&&!session)return send({dev:false})
    const query=await connect()
    if(path==='/api/logout'&&post){
      await query('DELETE FROM forno.sessions WHERE token=$1',[token])
      cookie('',0)
      return send({})
    }
    if(post&&(path==='/api/register'||path==='/api/login')){
      const result=await authenticate(query,req,path==='/api/register',token,now)
      cookie(result.session,2592000)
      return send({id:result.id,email:result.email})
    }
    const [user]=await query('SELECT id,email FROM forno.users JOIN forno.sessions ON uid=id WHERE token=$1 AND expires>$2 AND active',[token,now])
    if(path==='/api/session'&&!post)return send({user,dev:false})
    if(!user||req.headers['x-forno-user']!==user.id)fail(401,'A sessão mudou. Reabra a página para entrar.')
    if(path==='/api/records'&&!post){
      const cursor=url.searchParams.get('after')||''
      const rows=await query(`WITH sizes AS (
        SELECT k,rev,octet_length(data)+128 AS bytes FROM forno.records
        WHERE uid=$1 AND k>$2 AND data IS NOT NULL
      ), bounded AS (
        SELECT k,sum(bytes) OVER (ORDER BY k) AS total FROM sizes
      ) SELECT r.k,r.rev,r.data FROM bounded b JOIN forno.records r ON r.k=b.k
      WHERE r.uid=$1 AND b.total<=$3 ORDER BY r.k LIMIT 100`,[user.id,cursor,maxBytes+1024])
      const result=[]
      let size=2
      for(const row of rows){
        size+=Buffer.byteLength(JSON.stringify(row))+1
        if(size>4200000)break
        result.push(row)
      }
      if(!result.length&&rows.length)fail(413,'Ficha muito grande para carregar.')
      if(result.length)res.setHeader('X-Forno-After',result.at(-1).k)
      return send(result)
    }
    if(path==='/api/save'&&post){
      const {k,rev,data}=await read(req,maxBytes)
      if(typeof k!=='string'||!/^(f:[\da-f-]{36}|p:(shop|likes|settings|stock|book))$/.test(k)||!Number.isSafeInteger(rev)||rev<0||data===undefined)fail(400,'Registro inválido.')
      const value=data===null?null:JSON.stringify(data)
      const [updated]=rev===0
       ?await query('INSERT INTO forno.records VALUES ($1,$2,1,$3) ON CONFLICT DO NOTHING RETURNING rev',[user.id,k,value])
       :await query('UPDATE forno.records SET data=$3,rev=rev+1 WHERE uid=$1 AND k=$2 AND rev=$4 RETURNING rev',[user.id,k,value,rev])
      if(!updated)fail(409,'Outra sessão alterou esta ficha. Reabra a página antes de continuar.')
      return send(updated)
    }
    fail(404,'Não encontrado.')
  }catch(e){
    if(!e.status)console.error('Forno API:',e.code||e.name)
    res.statusCode=e.status||503
    send({error:e.status?e.message:'Banco de dados indisponível. Tente novamente.'})
  }
 }
}
