import {PGlite} from '@electric-sql/pglite'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import {handler} from '../backend/handler.js'
import {setup,random,digest} from '../backend/postgres.js'
const db=new PGlite()
const query=async(s,args)=>(await db.query(s,args)).rows
await setup(query)
await setup(query)
const app=createServer(handler(async()=>query))
await new Promise(ok=>app.listen(0,'127.0.0.1',ok))
const origin='https://forno-pro.vercel.app'
async function call(path,data,user={},status=200){
 const res=await fetch('http://127.0.0.1:'+app.address().port+'/api/'+path,{method:data?'POST':'GET',headers:{origin,'content-type':'application/json',cookie:user.cookie||'','x-forno-user':user.id||''},body:data?JSON.stringify(data):undefined})
 const json=await res.json()
 assert.equal(res.status,status,path+': '+res.status+' '+(json.error||''))
 return {json,cookie:res.headers.get('set-cookie')?.split(';')[0],after:res.headers.get('x-forno-after')}
}
async function account(){
 const code=random(),email=random()+'@example.invalid',password=random()
 await query('INSERT INTO forno.invites VALUES ($1,$2,$3)',[digest(code),email,Date.now()+50000])
 const {json,cookie}=await call('register',{email,password,code})
 await call('register',{email,password,code},{},403)
 assert.equal((await call('session',null,{cookie})).json.user.id,json.id)
 await call('logout',{}, {cookie})
 assert.equal((await call('session',null,{cookie})).json.user,undefined)
 const login=await call('login',{email,password})
 assert.equal(login.json.id,json.id)
 return {id:json.id,cookie:login.cookie}
}
try{
 const a=await account(),b=await account()
 assert.deepEqual((await call('session')).json,{dev:false})
 await call('records',null,{},401)
 await call('records',null,{id:a.id,cookie:b.cookie},401)
 for(let i=0;i<5;i++){
   const k='f:'+crypto.randomUUID()
   await call('save',{k,data:{photo:'a'.repeat(1250000)},rev:0},a)
   assert.equal((await call('save',{k,data:{photo:'a'.repeat(1250000)},rev:1},a)).json.rev,2)
   await call('save',{k,data:{},rev:1},a,409)
 }
 let results=[],cursor=''
 do{const {json,after}=await call('records?after='+cursor,null,a);results.push(...json);cursor=after}while(cursor)
 assert.equal(results.length,5)
 assert.equal((await call('records',null,b)).json.length,0)
 console.log('OK: PostgreSQL, convite, login, logout, conflito, contas isoladas, 6.25 MB em páginas')
} finally{app.close();await db.close()}
