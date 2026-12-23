import React,{useState} from 'react'
import {Plus,ChevronDown,ChevronUp,X,Download,Camera,Save,Layers3,Trash2,Check} from 'lucide-react'
import {catalog,totals,money,valid,normalize,units,factor,cost,fmt,partLabel} from './model'
import {art} from './draw'
import {Field,Drawing,Dialog,steps} from './main'

import {Upload,LayoutOptions} from './Extras'
export default function Editor({edit:p,step,at,change,move,busy,notify,layout,model,stock,setStock,saved,save,download}){
 const [mode,view]=useState('top'),[query,search]=useState(''),[custom,create]=useState(false),[uploading,upload]=useState(false)
 const [group,setGroup]=useState(''),prices=layout.model==='cost'
 const options=[...catalog,...stock.filter(it=>it.key==='custom')].map(it=>stock.find(x=>x.name===it.name&&x.unit===it.unit)||it)
 const list=options.filter(i=>(!group||i.group===group)&&normalize(i.name).includes(normalize(query)))
 const {items}=p,t=totals(p)
 const field=(label,k,num=false,props={})=><Field label={label} num={num} value={p[k]} onChange={v=>change({[k]:v})} {...props}/>
 function update(n,patch){change({items:items.map((it,i)=>i===n?{...it,...patch}:it)})}
 function remove(n){change({items:items.filter((_,i)=>i!==n)})}
 function reorder(n,d){const copy=[...items];copy.splice(n+d,0,...copy.splice(n,1));change({items:copy})}
 function add(it){change({items:[...items,{...it,id:crypto.randomUUID()}]})}
 const ready=valid(p)&&items.length>0&&items.every(i=>+i.qty>0)
 function next(s){if(s>0&&!valid(p)){notify('Informe nome, diâmetro de 10 a 100 cm e 1 a 48 fatias.');return}if(s>1&&!ready){notify('Inclua ingredientes com quantidades maiores que zero.');return}at(s);if(s===2)view('layers')}
 const rowImg=i=>i.key==='custom'?<span className="letter">{i.name[0]}</span>:<img src={art(i.key)} alt=""/>
 return <>
 <div className="bar pageHead"><button className="link" onClick={()=>move('home')}>Início</button><small>{saved}</small></div>
 <h1 className="editorTitle">{p.name||'Nova pizza'}</h1>
 <div className="steps">{steps.map((s,i)=><button key={s} aria-current={step===i?'step':undefined} aria-label={s} className={step===i?'current':step>i?'past':''} onClick={()=>next(i)}><b>{step>i?<Check size={16}/>:i+1}</b><span>{s}</span></button>)}</div>
 <div className="editor"><aside><div className="bar"><h3>Prévia da pizza</h3><small>{p.diameter} cm</small></div>
 <div className="stage">{mode==='photo'&&p.photo?<img src={p.photo} alt="Foto da pizza"/>:<Drawing p={p} mode={mode}/>}</div>
 <div className="tabs">{[['top','Vista superior'],['layers','Camadas'],...(p.photo?[['photo','Foto']]:[])].map(([k,v])=><button key={k} className={k===mode?'selected':''} onClick={()=>view(k)}>{v}</button>)}</div>
 <div className="facts"><span>{p.slices} fatias</span><span>{p.parts===1?'Inteira':p.parts+' sabores'}</span><span>{items.length} itens</span></div></aside>
 <section className="panel"><h2>{steps[step]}</h2>
 {step===0&&<div className="form">
 {field('Nome da pizza','name',false,{placeholder:'Ex.: Calabresa da Casa',maxLength:75})}
 <div className="pair"><label>Categoria<select value={p.category} onChange={e=>change({category:e.target.value})}>{['Salgada','Doce','Especial','Vegetariana','Vegana'].map(k=><option key={k}>{k}</option>)}</select></label>{field('Diâmetro (cm)','diameter',true,{max:100})}</div>
 <div className="pair">{field('Fatias','slices',true,{max:48})}<label>Sabores<select value={p.parts} onChange={e=>{const parts=+e.target.value;change({parts,items:items.map(it=>({...it,part:it.part>parts||parts===1?0:it.part}))})}}>{[1,2,3,4].map(n=><option key={n} value={n}>{n===1?'Inteira':n===2?'Meio a meio':n+' sabores'}</option>)}</select></label></div>
 {field('Pizzaria (opcional)','shop',false,{maxLength:65})}
 <label>Observações<textarea rows={2} maxLength={450} value={p.notes} onChange={e=>change({notes:e.target.value})} placeholder="Cuidados na montagem e finalização"/></label>
 <Upload photo={p.photo} apply={photo=>{change({photo});view(photo?'photo':'top')}}/></div>}
 {step===1&&<><div className="pair"><input type="search" placeholder="Buscar ingrediente" aria-label="Buscar ingrediente" value={query} onChange={e=>search(e.target.value)}/><select value={group} aria-label="Grupo" onChange={e=>setGroup(e.target.value)}><option value="">Todos os grupos</option>{[...new Set(options.map(i=>i.group))].map(g=><option key={g}>{g}</option>)}</select></div>
 {!list.length&&<p>Nenhum ingrediente encontrado.</p>}<div className="ingredients">{list.map(i=><button key={i.key+i.name+i.unit} onClick={()=>add(i)}>{rowImg(i)}{i.name}<Plus size={15}/></button>)}</div><button className="link" onClick={()=>create(true)}>+ Ingrediente personalizado</button>
 <h3 className="sub">Na pizza ({items.length})</h3>{!items.length&&<p>Toque em um ingrediente para começar a montagem.</p>}
 {items.map((it,n)=><div className="line item" key={it.id}>{rowImg(it)}<strong>{it.name}</strong><input type="number" inputMode="decimal" min="0" max="99999" aria-label={'Quantidade de '+it.name} value={it.qty} onChange={e=>update(n,{qty:e.target.value===''?'':Math.max(0,Math.min(99999,+e.target.value))})}/><small>{it.unit}</small><button className="icon" aria-label={'Excluir '+it.name} onClick={()=>remove(n)}><X size={18}/></button></div>)}</>}
 {step===2&&<><p>A primeira camada fica na base. Use os controles para mudar a ordem.</p>{items.map((it,n)=><div className="layer" key={it.id}><div className="line">{rowImg(it)}<strong>{n+1}. {it.name}</strong>{[-1,1].map(d=><button key={d} className="icon" aria-label={(d<0?'Subir ':'Descer ')+it.name} disabled={!items[n+d]} onClick={()=>reorder(n,d)}>{d<0?<ChevronUp/>:<ChevronDown/>}</button>)}</div><div className="pair"><select aria-label={'Setor de '+it.name} value={it.part} onChange={e=>update(n,{part:+e.target.value})}><option value={0}>Pizza inteira</option>{p.parts>1&&Array.from({length:p.parts},(_,i)=><option key={i} value={i+1}>Sabor {i+1}</option>)}</select><select aria-label={'Forno: '+it.name} value={+it.after} onChange={e=>update(n,{after:!!+e.target.value})}><option value={0}>Antes do forno</option><option value={1}>Após o forno</option></select></div></div>)}<button className="link" onClick={()=>next(1)}>Editar ingredientes</button></>}
 {step===3&&<><p>Valores iniciais ilustrativos. Use os preços de compra da sua pizzaria.</p>
 {items.map((it,n)=><div key={it.id} className="layer"><div className="bar"><strong>{it.name} · {fmt(it.qty)} {it.unit}</strong><strong>{money(cost(it))}</strong></div><div className="pair three"><Field num label="Pacote" value={it.pack} onChange={pack=>update(n,{pack})}/><label>Unid.<select aria-label={"Unidade de compra de "+it.name} value={it.packUnit||it.unit} onChange={e=>{const packUnit=e.target.value;update(n,{packUnit,pack:it.pack===''?'':it.pack*factor(it.packUnit||it.unit)/factor(packUnit)})}}>{units(it.unit).map(u=><option key={u}>{u}</option>)}</select></label><Field num label="Compra (R$)" value={it.buy} onChange={buy=>update(n,{buy})}/></div></div>)}
 <button className="link" disabled={!Number.isFinite(t.food)} onClick={()=>{const next=[...stock];for(const it of items){const idx=next.findIndex(r=>r.name===it.name&&r.unit===it.unit);next[idx<0?next.length:idx]={...it,part:0,group:it.group||catalog.find(c=>c.key===it.key)?.group||'Meus ingredientes'}}setStock(next);notify('Preços definidos para novas montagens.') }}>Usar estes preços nas próximas pizzas</button>
 <div className="pair">{field('Embalagem (R$)','box',true)}{field('Outros custos (R$)','extra',true)}{field('Delivery (%)','fees',true,{max:100})}{field('Venda (R$)','price',true)}</div>
 <div className="totals"><div className="bar">Ingredientes <b>{money(t.food)}</b></div><div className="bar">Produção <b>{money(t.base)}</b></div><div className="bar">Taxa <b>{money(t.fee)}</b></div><div className="bar">Margem de contribuição <b>{money(t.margin)} {Number.isFinite(t.percent)&&' · '+fmt(+t.percent.toFixed(1))+'%'}</b></div></div>{!Number.isFinite(t.food)&&<p>Revise os preços e o tamanho dos pacotes.</p>}</>}
 {step===4&&<><p>{p.shop||'Ficha de montagem'} · {p.category}</p><h3 className="sub">Sequência de montagem</h3>{items.map((it,n)=><div className="line item" key={it.id}>{rowImg(it)}<strong>{n+1}. {it.name}<small>{partLabel(it,p)} · {it.after?'Após o forno':'Antes do forno'}</small></strong><strong>{fmt(it.qty)} {it.unit}</strong></div>)}<p className="notes">{p.notes}</p>
 <LayoutOptions value={layout} set={v=>model({...layout,...v})}/>{prices&&<p>Produção: {money(t.base)} · Venda: {p.price?money(+p.price):'não informada'}</p>}
 <button className="outline wide" disabled={busy||!ready||(prices&&!Number.isFinite(t.food))} onClick={()=>download(true)}>Visualizar PDF</button><button className="primary wide" disabled={busy||!ready||(prices&&!Number.isFinite(t.food))} onClick={()=>download(false)}><Download size={18}/>{busy?'Gerando PDF…':'Baixar ficha em PDF'}</button></>}
 {step===4&&prices&&!Number.isFinite(t.food)&&<p>Complete a etapa Custos antes de exportar este modelo.</p>}<div className="bar foot"><button className="outline" onClick={()=>step?at(step-1):move('home')}>Voltar</button>{step===3&&<button className="link" onClick={()=>next(4)}>Pular</button>}<button className="primary" disabled={uploading} onClick={()=>step===4?save():next(step+1)}>{step===4?'Salvar ficha':'Continuar'}</button></div>
 </section></div>
 {custom&&<Dialog title="Novo ingrediente" close={()=>create(false)}><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.target),name=f.get('name').trim();if(!name)return;const value={name,key:'custom',group:'Meus ingredientes',unit:f.get('unit'),qty:1,pack:1,buy:'',after:false,part:0};const match=options.find(i=>normalize(i.name)===normalize(name)&&i.unit===value.unit);if(!match)setStock([...stock,value]);add(match||value);create(false)}}><label>Ingrediente<input name="name" required maxLength={45}/></label><label>Unidade<select name="unit"><option>g</option><option>ml</option><option>un</option></select></label><p>Na ilustração, este ingrediente será marcado pela inicial.</p><button className="primary">Adicionar</button></form></Dialog>}
 </>
}
