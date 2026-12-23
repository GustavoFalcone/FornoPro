import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, createReadStream, statSync } from 'node:fs'
import { resolve, join, extname } from 'node:path'
import { homedir } from 'node:os'
import { createServer } from 'node:http'
import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { pathToFileURL } from 'node:url'

const derive=promisify(scrypt)
const digest=v=>createHash('sha256').update(v).digest('hex')
const random=()=>randomBytes(32).toString('hex')
const dir=resolve(process.env.FORNO_DATA||join(homedir(),'.forno-pro'))
mkdirSync(dir,{recursive:true,mode:0o700})
const sql=new DatabaseSync(join(dir,'app.sqlite'))
sql.exec(`
 PRAGMA journal_mode=WAL;
 PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE,salt TEXT,hash BLOB,active INTEGER DEFAULT 1);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS invites(code TEXT PRIMARY KEY,email TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS records(uid TEXT,k TEXT,rev INTEGER,data TEXT,PRIMARY KEY(uid,k));
`)
const query=s=>sql.prepare(s)
export function issueInvite(email){
 const code=random()
 query('INSERT INTO invites VALUES(?,?,?)').run(digest(code),email.trim().toLowerCase(),Date.now()+7*86400000)
 return code
}
function fail(status,message){throw Object.assign(new Error(message),{status})}
async function input(req,limit){
 const chunks=[];let bytes=0
 for await(const c of req){bytes+=c.length;if(bytes>limit)fail(413,'Arquivo muito grande.');chunks.push(c)}
 try{return JSON.parse(Buffer.concat(chunks).toString())}catch{fail(400,'Dados inválidos.')}
}
const attempts=new Map()
export function api(dev=false){
 return async(req,res,next)=>{
 const path=req.url.split('?')[0]
 if(!path.startsWith('/api/'))return next()
 res.setHeader('Content-Type','application/json; charset=utf-8')
 res.setHeader('Cache-Control','private, no-store')
 const send=data=>res.end(JSON.stringify(data))
 try{
 const now=Date.now(), post=req.method==='POST'
 if(!post&&req.method!=='GET')fail(405,'Método inválido.')
 if(post&&(req.headers.origin!==(dev?'http://'+req.headers.host:process.env.APP_ORIGIN)||req.headers['content-type']!=='application/json'))fail(403,'Origem inválida.')
 const token=digest(req.headers.cookie?.match(/(?:^|; *)forno=([a-f0-9]{64})\b/)?.[1]||'')
 const user=query('SELECT id,email FROM users JOIN sessions ON uid=id WHERE token=? AND expires>? AND active=1').get(token,now)
 const cookie=(s,age)=>res.setHeader('Set-Cookie','forno='+s+'; HttpOnly; Path=/; SameSite=Lax; Max-Age='+age+(dev?'':'; Secure'))
 if(path==='/api/session'&&!post)return send({user,dev})
 if(post&&path==='/api/logout'){query('DELETE FROM sessions WHERE token=?').run(token);cookie('',0);return send({})}
 if(post&&['/api/register','/api/login'].includes(path)){
 const body=await input(req,2048)
 const email=String(body.email||'').trim().toLowerCase(),pw=body.password
 if(!/^\S+@\S+\.\S+$/.test(email)||email.length>200||typeof pw!=='string'||pw.length<10||pw.length>128)fail(400,'Confira o e-mail e a senha (10 a 128 caracteres).')
 for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k)
 for(const k of [email,req.socket.remoteAddress]){
 const a=attempts.get(k)||{n:0,until:now+600000};attempts.set(k,a)
 if(++a.n>(k===email?12:120))fail(429,'Muitas tentativas. Aguarde 10 minutos.')
 }
 let row=query('SELECT * FROM users WHERE email=?').get(email)
 const registering=path==='/api/register',code=digest(String(body.code||'').trim())
 const salt=row?.salt||random()
 if(registering&&!dev&&!query('SELECT 1 FROM invites WHERE code=? AND email=? AND expires>?').get(code,email,now))fail(403,'Use o convite válido enviado para este e-mail.')
 const hash=await derive(pw,salt,64,{N:32768,r:8,p:1,maxmem:67108864})
 if(registering){
 if(row)fail(409,'Esta conta já existe. Entre com sua senha.')
 row={id:randomUUID()}
 if(!query('INSERT OR IGNORE INTO users(id,email,salt,hash) VALUES(?,?,?,?)').run(row.id,email,salt,hash).changes)fail(409,'Conta existente.')
 query('DELETE FROM invites WHERE email=?').run(email)
 }else if(!row?.active||!timingSafeEqual(hash,row.hash))fail(401,'E-mail ou senha inválidos.')
 const session=random()
 query('DELETE FROM sessions WHERE expires<=? OR token=?').run(now,token)
 query('INSERT INTO sessions VALUES(?,?,?)').run(digest(session),row.id,now+2592000000)
 cookie(session,2592000)
 return send({id:row.id,email})
 }
 if(!user||req.headers['x-forno-user']!==user.id)fail(401,'A sessão mudou. Reabra a página para entrar.')
 if(path==='/api/records'&&!post)return send(query('SELECT k,rev,data FROM records WHERE uid=? AND data IS NOT NULL').all(user.id))
 if(path==='/api/save'&&post){
 const {k,rev,data}=await input(req,6000000)
 if(!/^(f:[\da-f-]{36}|p:(shop|likes|settings|stock|book))$/.test(k)||!Number.isSafeInteger(rev)||data===undefined)fail(400,'Registro inválido.')
 const value=data===null?null:JSON.stringify(data)
 const result=rev===0?query('INSERT OR IGNORE INTO records VALUES(?,?,1,?)').run(user.id,k,value):query('UPDATE records SET data=?,rev=rev+1 WHERE uid=? AND k=? AND rev=?').run(value,user.id,k,rev)
 if(!result.changes)fail(409,'Outra sessão alterou esta ficha. Reabra a página antes de continuar.')
 return send({rev:rev+1})
 }
 fail(404,'Não encontrado.')
 }catch(e){res.statusCode=e.status||500;send({error:e.status?e.message:'Falha no servidor. Tente novamente.'})}
 }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.argv[2]==='invite'&&process.argv[3])console.log(issueInvite(process.argv[3]))
 else{
 if(!process.env.APP_ORIGIN?.startsWith('https://'))throw Error('Configure APP_ORIGIN com a origem HTTPS.')
 const handle=api(),mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.ttf':'font/ttf','.webp':'image/webp'}
 createServer((req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'")
 handle(req,res,()=>{
 const path=req.url.split('?')[0]
 const file=path==='/'?'index.html':path.slice(1)
 if(!/^[a-zA-Z0-9_./-]+$/.test(file)||file.includes('..')||!mime[extname(file)]||!statSync(join('dist',file),{throwIfNoEntry:false})?.isFile()){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',mime[extname(file)])
 createReadStream(join('dist',file)).pipe(res)
 })
 }).listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1')
 }
}
