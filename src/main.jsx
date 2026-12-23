import React,{useState as state,useEffect as effect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {House,BookOpen,Calculator,Settings2,Store,Plus,Heart,Search,ChevronDown,ChevronUp,X,Trash2,Download,Camera,Check,Layers3,Pizza,NotebookTabs,FileText,Clock3,PenLine,Utensils,Save} from 'lucide-react'
import {request,storage} from './storage'
import {Account,Upload,PdfViewer,Book} from './Extras'
import './finish.css'
import {fresh,examples,totals,money,normalize,ready as complete} from './model'
import {drawPizza,art} from './draw'
import './style.css'
import Editor from './Editor'
export {Field,Drawing,Dialog,steps}
requestAnimationFrame(()=>createRoot(document.getElementById('root')).render(<App/>))

function Drawing({p,mode='top'}){
 const ref=useRef()
 effect(()=>{let current=true;drawPizza(p,mode,720).then(pic=>{if(current){const ctx=ref.current.getContext('2d');ctx.clearRect(0,0,720,720);ctx.drawImage(pic,0,0)}});return()=>{current=false}},[p.items,p.parts,mode])
 return <canvas className="drawing" ref={ref} width="720" height="720" role="img" aria-label={'Ilustração de montagem: '+p.name}/>
}
const actions=[['criar','Criar nova pizza','Monte uma ficha do zero.'],['biblioteca','Minhas pizzas','Consulte e edite suas fichas.'],['custos','Calculadora de custos','Simule custos e preços.'],['atlas','Meu Atlas','Reúna suas fichas em PDF.']]
const nav=[['home','Início',House],['biblioteca','Minhas pizzas',NotebookTabs],['custos','Custos',Calculator],['atlas','Meu Atlas',BookOpen]]
const steps=['Identificação','Ingredientes','Montagem','Custos','Revisão']
function Dialog({title,close,children}){
 const ref=useRef();effect(()=>{const el=ref.current;el.showModal();return()=>el.close()},[])
 return <dialog ref={ref} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}><div className="pad"><div className="bar"><h2>{title}</h2><button className="icon" onClick={close} aria-label="Fechar"><X/></button></div>{children}</div></dialog>
}
function Field({label,value,onChange,num=false,max=999999,...rest}){
 return <label>{label}<input {...rest} type={num?'number':'text'} min={num?0:undefined} max={num?max:undefined} step="any" inputMode={num?'decimal':undefined} value={value} onChange={e=>{let v=e.target.value;onChange(num&&v!==''?Math.min(max,Math.max(0,Number(v))):v)}}/></label>
}
function App(){
 const [session,start]=state(null),[error,fail]=state('')
 effect(()=>{request('session').then(async s=>{
 if(!s.dev&&!s.user){start(s);return}
 start({...s,db:await storage(s.user)})
 }).catch(()=>fail('Sem conexão com o servidor.'))},[])
 if(!session?.db)return <main className="shell gate"><div className="panel"><div className="brand"><img src="/forno.svg" alt=""/>Forno<span>Pro</span></div><img src={art('criar')} width="200" alt=""/>{error?<><p>{error}</p><button className="primary" onClick={()=>location.reload()}>Tentar novamente</button></>:session?<Account/>:'Abrindo sua bancada…'}</div></main>
 return <Workspace {...session}/>
}
function Workspace({db,user,dev}){
 const [settings,brand]=state({}),[stock,inventory]=state([]),[book,bind]=state({}),[file,preview]=state(null),[filter,category]=state(''),[sort,order]=state('recent'),[remove,confirm]=state(null),[layout,model]=state({model:'technical'})
 const chosen=book.ids||[]
 function pref(k,data){return db.put('prefs',data,k).catch(e=>notify(e.message||'Falha ao salvar.'))}
 function setBook(v){const next={...book,...v};bind(next);pref('book',next)}
 function choose(ids){setBook({ids})}
 function setStock(rows){inventory(rows);pref('stock',rows)}
 const stamp=user?'Salvo na conta':'Salvo neste aparelho'

 const [screen,go]=state('home'),[stored,setStored]=state([]),[shop,setShop]=state(''),[edit,setEdit]=state(null),[step,at]=state(0),[modal,show]=state(''),[query,search]=state(''),[busy,loading]=state(false),[msg,notify]=state(''),[saved,status]=state(''),[likes,like]=state([]),[onlyFav,fav]=state(false),[ready,init]=state(false)
 const records=[...stored,...examples],home=screen==='home',atlas=screen==='atlas'
 const write=useRef(Promise.resolve())
 effect(()=>{(async()=>{
 setStored((await db.getAll('fichas')).sort((a,b)=>b.updated-a.updated))
 const config=await db.get('prefs','settings')||{}
 brand(config);setShop(config.shop||await db.get('prefs','shop')||'')
 like(await db.get('prefs','likes')||[]);bind(await db.get('prefs','book')||{});inventory(await db.get('prefs','stock')||[]);init(true)
 })().catch(()=>notify('Falha ao carregar a biblioteca. Reabra a página.'))},[])
 effect(()=>{const warn=()=>notify('Sem conexão. Salve a ficha quando a conexão voltar.');window.addEventListener('offline',warn);return()=>window.removeEventListener('offline',warn)},[])
 effect(()=>{if(!msg)return;let timer=setTimeout(()=>notify(''),4400);return()=>clearTimeout(timer)},[msg])
 effect(()=>{window.scrollTo(0,0)},[screen,step])
 function persist(p){
 const record={...p,updated:Date.now()}
 setStored(rows=>[record,...rows.filter(r=>r.id!==p.id)])
 status('Salvando…')
 write.current=write.current.then(async()=>{await db.put('fichas',record);status(stamp);return true}).catch(e=>{status('Falha ao salvar');notify(e.message||'Falha de conexão. Salve novamente.')});return write.current
 }
 function change(patch){const next={...edit,...patch};setEdit(next);persist(next)}
 function move(page){search('');fav(false);category('');show('');if(page==='criar'){open();return}go(page)}
 function open(p,st=0){const base=p||fresh();setEdit({...base,shop:base.shop??shop,id:base.example?crypto.randomUUID():base.id,example:false});at(st);status(base.example?'Cópia de demonstração':p?stamp:'Nova ficha');go('editor');model({model:'technical'});show('')}
 async function exportDoc(rows,withCost=false,atlasMode=false,view=false,options={model:'technical'}){
 loading(true)
 try{const {generate}=await import('./pdf');const pdf=await generate(rows.map(r=>({...r,shop:r.shop??shop})),withCost,atlasMode,shop,{...options,book,settings})
 const name=atlasMode?'Meu-Atlas.pdf':'Ficha-'+rows[0].name.replace(/[^a-z0-9á-ú]+/gi,'-')+'.pdf'
 if(view)preview({pdf,name});else{pdf.save(name);notify('PDF gerado. Confira os downloads.')}
 }
 catch(e){console.error(e);notify('Não foi possível exportar. Confira a ficha e tente novamente.')}finally{loading(false)}
 }
 const selected=chosen.map(id=>records.find(r=>r.id===id)).filter(Boolean)
 const navItems=nav.map(([k,label,I])=><button key={k} className={screen===k?'active':''} onClick={()=>move(k)}><I size={19}/>{label}</button>)
 function cards(rows){return <div className="cards">{rows.map(p=>{
 const liked=likes.includes(p.id),picked=chosen.includes(p.id)
 const activate=()=>atlas?choose(picked?chosen.filter(id=>id!==p.id):[...chosen,p.id]):open(p,screen==='custos'?3:0)
 return <article className={'pizzaCard '+(picked&&atlas?'picked':'')} key={p.id}>
 <button className="cardOpen" onClick={activate}><div className="food">{p.photo?<img src={p.photo} alt=""/>:<Drawing p={p}/>}</div>
 <div className="cardText"><h3>{p.name||'Rascunho sem nome'}</h3><small>{p.diameter||'—'} cm <b>·</b> {p.slices||'—'} fatias <b>·</b> {p.items.length} ingredientes</small>
 {!complete(p)&&<strong>Rascunho</strong>}{screen==='custos'&&<strong>Ingredientes: {money(totals(p).food)}</strong>}</div></button>
 {p.example&&<span className="demo">Demonstração</span>}
 {atlas?<span className="selectMark">{picked?chosen.indexOf(p.id)+1:<Plus size={18}/>}</span>:<button aria-label={'Favoritar '+p.name} aria-pressed={liked} className="heart" onClick={async()=>{const next=liked?likes.filter(id=>id!==p.id):[...likes,p.id];like(next);await pref('likes',next)}}><Heart size={19} fill={liked?'currentColor':'none'}/></button>}
 {screen==='biblioteca'&&<div className="cardActions line"><button className="outline" aria-label={'Duplicar '+p.name} onClick={()=>{const copy={...p,id:crypto.randomUUID(),name:((p.name||'Pizza').slice(0,67)+' · cópia'),example:false,shop:p.shop??shop};persist(copy);open(copy)}}><Plus/>Duplicar</button>
 <button className="icon" disabled={!complete(p)||busy} aria-label={'Exportar '+p.name} onClick={()=>exportDoc([p])}><Download/></button>
 {!p.example&&<button className="icon" aria-label={'Excluir '+p.name} onClick={()=>confirm(p)}><Trash2/></button>}</div>}
 </article>})}</div>}
 const matches=records.filter(p=>(!filter||p.category===filter)&&(!onlyFav||likes.includes(p.id))&&normalize([p.name,...p.items.map(i=>i.name)].join(' ')).includes(normalize(query)))
 if(sort==='name')matches.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))
 if(sort==='size')matches.sort((a,b)=>b.diameter-a.diameter)
 const hour=new Date().getHours()
 return <><header><div className="shell"><button className="brand" onClick={()=>move('home')}><img src="/forno.svg" alt=""/>Forno<span>Pro</span></button><nav>{navItems}</nav><button className="shop" onClick={()=>show('shop')} aria-label="Configurar pizzaria"><Store size={19}/><span>{shop||'Minha pizzaria'}</span><Settings2 size={19}/></button></div></header>
 <main className="shell">{!ready?<p>Carregando fichas…</p>:home?<><section className="welcome"><div><p>{hour<12?'Bom dia':hour<18?'Boa tarde':'Boa noite'}{shop?', '+shop:''}!</p><h1>Sua bancada<span>.</span></h1></div><span className="saved"><span/>{stored.length===1?'1 ficha criada':stored.length+' fichas criadas'}</span></section>
 <div className="actions">{actions.map(([k,title,sub],i)=><button key={k} className={'action a'+i} onClick={()=>move(k)}><img src={art(k)} alt=""/><div><h3>{title}</h3><p>{sub}</p></div></button>)}</div>
 <div className="bar recent"><h2>{stored.length?'Pizzas recentes':'Pizzas de exemplo'}</h2><button className="link" onClick={()=>move('biblioteca')}>Ver todas</button></div>{cards(stored.length?stored.slice(0,3):examples)}
 </>:screen==='editor'?<Editor {...{edit,step,at,change,move,busy,notify,layout,model,stock,setStock,saved}} save={async()=>{if(await persist(edit))move('biblioteca')}} download={view=>exportDoc([edit],layout.model==='cost',false,view,layout)}/>:<>
 <div className="bar pageHead"><h1>{actions.find(x=>x[0]===screen)[1]}</h1><button className="primary" onClick={()=>open()}><Plus/>Nova pizza</button></div>
 {atlas?<p>Selecione as fichas na ordem desejada para o PDF.</p>:screen==='custos'?<p>Escolha uma pizza para ajustar os valores e simular o preço de venda.</p>:<p>Abra uma ficha para editar. Os exemplos geram cópias ao editar.</p>}
 <div className="tools"><label className="search"><Search size={18}/><input aria-label="Buscar pizza" placeholder="Pizza ou ingrediente" value={query} onChange={e=>search(e.target.value)}/></label><button className={'outline '+(onlyFav?'on':'')} onClick={()=>fav(!onlyFav)} aria-label="Apenas favoritas" aria-pressed={onlyFav}><Heart/></button></div>
 <div className="pair book"><select aria-label="Categoria da biblioteca" value={filter} onChange={e=>category(e.target.value)}><option value="">Todas as categorias</option>{[...new Set(records.map(r=>r.category))].map(c=><option key={c}>{c}</option>)}</select>
 <select aria-label="Ordenar" value={sort} onChange={e=>order(e.target.value)}><option value="recent">Mais recentes</option><option value="name">Nome A–Z</option><option value="size">Maior diâmetro</option></select></div>
 {atlas&&<Book {...{book,set:setBook,selected,choose,busy,exportDoc,settings:{...settings,shop}}}/>}
 {matches.length?cards(matches):<p>Nenhuma ficha encontrada com esses filtros.</p>}</>}
 </main><nav className="bottom">{navItems}</nav>
 {file&&<PdfViewer file={file} close={()=>preview(null)}/>}
 {remove&&<Dialog title="Excluir ficha?" close={()=>confirm(null)}><p>Excluir “{remove.name||'Rascunho'}” da biblioteca? Essa ação não pode ser desfeita.</p>
 <div className="bar"><button className="outline" onClick={()=>confirm(null)}>Cancelar</button><button className="primary" onClick={async()=>{try{
 await write.current;await db.delete('fichas',remove.id);setStored(old=>old.filter(r=>r.id!==remove.id));choose(chosen.filter(id=>id!==remove.id));const next=likes.filter(id=>id!==remove.id);like(next);pref('likes',next);confirm(null)
 }catch{confirm(null);notify('Não foi possível excluir. Recarregue e tente novamente.')}}}>Excluir ficha</button></div></Dialog>}
 {modal==='shop'&&<Dialog title="Minha pizzaria" close={()=>show('')}><Profile {...{shop,settings,user,db,write,show}} save={data=>{brand(data);setShop(data.shop);show('');notify('Configurações salvas.')}}/></Dialog>}
 {modal==='account'&&<Dialog title="Minha conta" close={()=>show('')}><Account dev={dev}/></Dialog>}
 {msg&&<div role="status" className="toast">{msg}</div>}</>
}
function Profile({shop,settings,user,db,write,show,save}){
 const [logo,apply]=state(settings.logo),[error,fail]=state('')
 return <form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.target),data={shop:f.get('shop').trim(),logo,accent:f.get('accent')};try{await db.put('prefs',data,'settings');save(data)}catch(e){fail(e.message)}}}>
 <label>Nome da pizzaria<input name="shop" defaultValue={shop} maxLength={65} placeholder="Ex.: Bella Massa"/></label>
 <Upload logo photo={logo} apply={apply}/>
 <label>Cor de destaque do PDF<select name="accent" defaultValue={settings.accent||'#C72E1D'}><option value="#C72E1D">Tomate</option><option value="#285B41">Manjericão</option><option value="#402E26">Café</option></select></label>
 <button className="primary">Salvar</button>
 {error&&<small role="alert">{error}</small>}
 <small>{user?user.email:'Modo local · fichas salvas neste navegador'}</small>
 <button type="button" className="outline" onClick={async()=>{if(!user)return show('account');try{await write.current;await request('logout',{});location.reload()}catch{fail('Sem conexão. Tente sair novamente.')}}}>{user?'Sair da conta':'Entrar ou criar conta'}</button>
 </form>
}
