import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawn,execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const env={...process.env,APP_ORIGIN:'https://forno.example.invalid',FORNO_DATA:mkdtempSync(join(tmpdir(),'forno-qa-prod-')),HOST:'127.0.0.1',PORT:'5296'}
const email='qa@example.invalid',password=crypto.randomUUID()
const code=execFileSync(process.execPath,['server.mjs','invite',email],{env,encoding:'utf8'}).trim()
const server=spawn(process.execPath,['server.mjs'],{env,stdio:'inherit'})
const call=(route,data,origin=env.APP_ORIGIN)=>fetch('http://127.0.0.1:'+env.PORT+route,{method:data?'POST':'GET',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)})
try{
 for(let i=0;i<40;i++){try{await call('/');break}catch{await wait(150)}}
 assert.equal((await call('/')).status,200)
 assert.equal((await call('/api/records')).status,401)
 assert.equal((await call('/api/register',{email,password})).status,403)
 assert.equal((await call('/api/register',{email,password,code},'https://example.invalid')).status,403)
 const response=await call('/api/register',{email,password,code})
 assert.equal(response.status,200)
 assert.match(response.headers.get('set-cookie'),/HttpOnly.*Secure/)
 assert.equal((await call('/api/register',{email,password,code})).status,403)
 console.log('OK: build servido, convite obrigatório e de uso único, origem, cookie, acesso sem sessão')
}finally{server.kill()}
