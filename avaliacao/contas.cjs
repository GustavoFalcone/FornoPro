const {chromium}=require('C:/Users/gusta/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
const assert=require('node:assert/strict')
const crypto=require('node:crypto')
const url=process.env.TEST_ORIGIN||'http://127.0.0.1:5193'
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 const accounts=[crypto.randomUUID(),crypto.randomUUID()].map(x=>x+'@example.invalid'), password=crypto.randomUUID()
 const errors=[]
 try{
 async function login(n,create){
 const p=await b.newPage()
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000)
 await p.goto(url)
 await p.locator('.shop').click()
 await p.getByText('Entrar ou criar conta').click()
 if(create)await p.getByText('Criar conta',{exact:true}).click()
 await p.locator('input[name=email]').fill(accounts[n])
 await p.locator('input[name=password]').fill(password)
 await p.getByText(create?'Criar minha conta':'Entrar',{exact:true}).click()
 await p.locator('dialog').waitFor({state:'hidden'})
 await p.locator('.actions').waitFor()
 return p
 }
 const a=await login(0,true)
 await a.locator('.cardOpen').first().click()
 await a.getByLabel('Nome da pizza').fill('Ficha privada A')
 await a.getByText('Salvo na conta').waitFor()
 const bpage=await login(1,true)
 assert.equal(await bpage.getByText('Ficha privada A').count(),0)
 const a2=await login(0,false)
 await a2.getByText('Ficha privada A').click()
 await a2.getByLabel('Nome da pizza').fill('Segunda versão')
 await a2.getByText('Salvo na conta').waitFor()
 await a.getByLabel('Nome da pizza').fill('Edição conflitante')
 await a.getByText('Falha ao salvar').waitFor()
 await a.reload();await a.getByText('Segunda versão').waitFor()
 await a.locator('.shop').click();await a.getByText('Sair da conta').click()
 await a.locator('dialog').waitFor({state:'hidden'})
 await a.locator('.actions').waitFor();assert.equal(await a.getByText('Segunda versão').count(),0)
 assert.deepEqual(errors,[])
 console.log('OK · cadastro, login, isolamento, persistência, conflito, logout')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
