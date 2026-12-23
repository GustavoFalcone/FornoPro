import React,{useState,useEffect,useRef} from 'react'
import {ChevronDown,ChevronUp,Camera,Trash2,FileSearch,Download} from 'lucide-react'
import {Dialog} from './main'
import {compactPhoto,ready} from './model'
import {request} from './storage'
import {art} from './draw'

export function Account({dev}){
 const [join,toggle]=useState(false),[error,fail]=useState(''),[busy,saving]=useState(false)
 return <form onSubmit={async e=>{e.preventDefault();saving(true)
 try{await request(join?'register':'login',Object.fromEntries(new FormData(e.target)));location.reload()}
 catch(e){fail(e.message);saving(false)}}}>
 <label>E-mail<input required type="email" name="email" autoComplete="email"/></label>
 <label>Senha<input required type="password" minLength="10" maxLength="128" name="password" placeholder="Pelo menos 10 caracteres" autoComplete={join?'new-password':'current-password'}/></label>
 {join&&!dev&&<label>Código do convite<input name="code" required/></label>}
 {error&&<small role="alert">{error}</small>}
 <button className="primary" disabled={busy}>{busy?'Aguarde…':join?'Criar minha conta':'Entrar'}</button>
 <button type="button" className="link" onClick={()=>{fail('');toggle(!join)}}>{join?'Já tenho uma conta':'Criar conta'}</button>
 {dev&&<small>Servidor local de teste. As fichas sem conta ficam neste navegador, separadas da sua conta.</small>}
 </form>
}

export function Upload({photo,apply,logo=false}){
 const [src,setSrc]=useState(''),[error,fail]=useState(''),[busy,loading]=useState(false)
 const [zoom,z]=useState(1),[x,h]=useState(50),[y,v]=useState(50)
 const canvas=useRef()
 useEffect(()=>{
 if(!src)return
 const im=new Image()
 im.onload=()=>{if(!canvas.current)return
 const side=Math.min(im.width,im.height)/zoom,c=canvas.current
 c.width=c.height=Math.min(1400,Math.ceil(side))
 c.getContext('2d').drawImage(im,(im.width-side)*x/100,(im.height-side)*y/100,side,side,0,0,c.width,c.height)}
 im.src=src
 return()=>{im.onload=null}
 },[src,zoom,x,y])
 async function read(e){
 const file=e.target.files[0];e.target.value='';if(!file)return
 loading(true);fail('')
 try{const data=await compactPhoto(file,logo);if(logo)apply(data);else{z(1);h(50);v(50);setSrc(data)}}catch{fail('Escolha um JPG, PNG ou WebP de até 12 MB.')}finally{loading(false)}
 }
 const pick=(name,capture)=><label className="outline upload"><Camera size={18}/>{name}<input type="file" capture={capture} accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={read}/></label>
 return <div><div className="line wrap">{logo&&photo&&<img width="52" src={photo} alt="Logo"/>}
 {pick(busy?'Abrindo…':(photo?'Trocar ':'Adicionar ')+(logo?'logo':'foto'))}
 {!logo&&<span className="camera">{pick('Câmera','environment')}</span>}
 {photo&&<button type="button" aria-label={logo?'Remover logo':'Remover foto'} className="icon" onClick={()=>apply(null)}><Trash2 size={18}/></button>}</div>
 {error&&<small role="alert">{error}</small>}
 {src&&<Dialog title="Enquadrar foto" close={()=>setSrc('')}><canvas ref={canvas} className="crop"/>
 {[[zoom,z,'Zoom',1,3,.05],[x,h,'Horizontal',0,100,1],[y,v,'Vertical',0,100,1]].map(([value,set,label,min,max,step])=><label key={label}>{label}<input type="range" {...{value,min,max,step}} onChange={e=>set(+e.target.value)}/></label>)}
 <button className="primary wide" onClick={()=>{apply(canvas.current.toDataURL('image/jpeg',.91));setSrc('')}}>Usar recorte</button>
 <button className="link wide" onClick={()=>{apply(src);setSrc('')}}>Usar foto inteira</button></Dialog>}
 </div>
}

export function PdfViewer({file,close}){
 const ref=useRef(),[error,fail]=useState('')
 useEffect(()=>{let stopped=false,task
 async function draw(){
 const pdfjs=await import('pdfjs-dist')
 const worker=await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
 if(stopped)return
 pdfjs.GlobalWorkerOptions.workerSrc=worker.default
 task=pdfjs.getDocument({data:new Uint8Array(file.pdf.output('arraybuffer'))})
 const doc=await task.promise
 for(let i=1;i<=doc.numPages&&!stopped;i++){
 const page=await doc.getPage(i),viewport=page.getViewport({scale:1.5})
 if(stopped)return
 const c=document.createElement('canvas');c.width=viewport.width;c.height=viewport.height
 c.setAttribute('aria-label','Página '+i)
 await page.render({canvasContext:c.getContext('2d'),viewport}).promise
 if(!stopped)ref.current.appendChild(c)
 page.cleanup()
 }
 }
 draw().catch(()=>{if(!stopped)fail('Não foi possível exibir. Use o botão de download.')})
 return()=>{stopped=true;task?.destroy()}
 },[file])
 return <Dialog title="Prévia do PDF" close={close}><button className="primary wide" onClick={()=>file.pdf.save(file.name)}><Download/>Baixar PDF</button>
 {error||<div ref={ref} className="pages"/>}</Dialog>
}

export function LayoutOptions({value,set}){
 return <div className="form options"><label>Modelo da ficha<select value={value.model} onChange={e=>set({model:e.target.value})}>
 <option value="visual">Montagem visual</option><option value="technical">Técnica com quantidades</option><option value="cost">Técnica com custos</option></select></label>
 <div className="line wrap">{[['photo','Foto'],['notes','Observações'],['logo','Logo']].map(([k,label])=><label className="line" key={k}><input type="checkbox" checked={value[k]!==false} onChange={e=>set({[k]:e.target.checked})}/>{label}</label>)}</div></div>
}

export function Book({book,set,selected,choose,busy,exportDoc,settings}){
 const good=selected.length>0&&selected.every(ready)
 return <section className="bookBuilder panel"><div className="cover"><strong>{book.title||'Meu Atlas'}</strong><img src={art(book.cover||'atlas')} alt="Capa"/><span>{settings.shop}</span></div>
 <div className="form"><label>Título da capa<input maxLength="80" value={book.title??'Meu Atlas'} onChange={e=>set({title:e.target.value})}/></label>
 <label>Ilustração<select value={book.cover||'atlas'} onChange={e=>set({cover:e.target.value})}><option value="atlas">Livro de receitas</option><option value="criar">Pizza na pá</option><option value="biblioteca">Fichário</option></select></label>
 {selected.map((r,i)=><div key={r.id} className="line"><strong>{i+1}. {r.name||'Rascunho'}</strong>
 {[-1,1].map(d=><button key={d} className="icon" aria-label={(d<0?'Subir ':'Descer ')+r.name} disabled={!selected[i+d]} onClick={()=>{const ids=selected.map(x=>x.id);ids.splice(i+d,0,...ids.splice(i,1));choose(ids)}}>{d<0?<ChevronUp/>:<ChevronDown/>}</button>)}</div>)}
 {selected.length>0&&!good&&<small>Complete os rascunhos antes de exportar.</small>}
 <div className="line wrap"><button className="outline" disabled={!good||busy} onClick={()=>exportDoc(selected,false,true,true)}><FileSearch/>Prévia</button>
 <button className="primary book" disabled={!good||busy} onClick={()=>exportDoc(selected,false,true)}><Download/>{busy?'Gerando…':'Exportar Atlas ('+selected.length+')'}</button></div></div></section>
}
