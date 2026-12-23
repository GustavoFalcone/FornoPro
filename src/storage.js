import { openDB } from 'idb'
export async function request(route,data,user){
 const res=await fetch('/api/'+route,{method:data?'POST':'GET',headers:{'Content-Type':'application/json','X-Forno-User':user?.id||''},body:data?JSON.stringify(data):undefined,cache:'no-store'})
 if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Servidor indisponível. Tente novamente.')
 const result=await res.json()
 if(!res.ok)throw Error(result.error||'Não foi possível concluir a operação.')
 if(Array.isArray(result))result.after=res.headers.get('X-Forno-After')
 return result
}
export async function storage(user){
 if(!user)return openDB('forno-pro-preview',1,{upgrade(db){db.createObjectStore('fichas',{keyPath:'id'});db.createObjectStore('prefs')}})
 const rows=new Map()
 let after=''
 do{
   const page=await request(after?'records?after='+encodeURIComponent(after):'records',null,user)
   for(const {k,data,rev} of page)rows.set(k,{rev,data:JSON.parse(data)})
   after=page.after
 }while(after)
 const queue=new Map()
 function save(k,data){
 const next=(queue.get(k)||Promise.resolve()).catch(()=>{}).then(async()=>{
 const {rev}=await request('save',{k,data,rev:rows.get(k)?.rev||0},user)
 rows.set(k,{rev,data})
 })
 queue.set(k,next)
 return next
 }
 return {getAll:()=>Array.from(rows).filter(([k,v])=>k.startsWith('f:')&&v.data).map(([,v])=>v.data),get:(_,k)=>rows.get('p:'+k)?.data,put:(t,v,k)=>save(t==='prefs'?'p:'+k:'f:'+v.id,v),delete:(_,k)=>save('f:'+k,null)}
}
