import {jsPDF} from 'jspdf'
import {drawPizza,img,art} from './draw'
import {money,cost,totals,fmt,partLabel} from './model'
const ink='#271D17',muted='#6F6259',gold='#E8A442',line='#E9DCCD',cream='#FFF5E5'
export async function generate(rows,withCost,book,shop,options={}){
 const visual=options.model==='visual',red=options.settings?.accent||'#C72E1D',logo=options.logo!==false&&options.settings?.logo
 const title=withCost?'FICHA TÉCNICA   /   CUSTOS':visual?'GUIA VISUAL   /   MONTAGEM':'FICHA TÉCNICA   /   MONTAGEM'
 let brand
 if(logo){
 const im=await img(logo),c=document.createElement('canvas')
 c.width=im.width;c.height=im.height;c.getContext('2d').drawImage(im,0,0)
 const scale=Math.min(38/im.width,14/im.height)
 brand={c,w:im.width*scale,h:im.height*scale}
 }
 const d=new jsPDF({unit:'mm',format:'a4',compress:true})
 for(const weight of ['Regular','Bold']){
 const file='Poppins-'+weight+'.ttf'
 const response=await fetch('/fonts/'+file)
 if(!response.ok)throw Error('Fonte indisponível')
 const bytes=new Uint8Array(await response.arrayBuffer())
 let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192))
 d.addFileToVFS(file,btoa(str));d.addFont(file,'Poppins',weight==='Bold'?'bold':'normal')
 }
 const font=(size,bold,color)=>d.setFont('Poppins',bold?'bold':'normal').setFontSize(size).setTextColor(color)
 function text(s,x,y,size=10,bold=false,color=ink,align='left'){font(size,bold,color);d.text(String(s),x,y,{align})}
 function wrap(s,w,size=10,bold=false){font(size,bold,ink);return d.splitTextToSize(String(s),w)}
 function rule(y){d.setDrawColor(line);d.setLineWidth(.3);d.line(16,y,194,y)}
 const box=(x,y,w,h,c)=>d.setFillColor(c).roundedRect(x,y,w,h,3,3,'F')
 function frame(name){
 d.setFillColor(red);d.rect(0,0,210,3,'F')
 if(brand)d.addImage(brand.c,'PNG',16,12-brand.h/2,brand.w,brand.h,'logo','FAST')
 else text('Forno Pro',16,16,15,true,red)
 text(title,194,15,9,true,muted,'right');rule(21)
 let y=30
 if(name)for(const s of wrap(name,176,10,true)){text(s,16,y,10,true,muted);y+=5}
 return y+6
 }
 const photo=async(src,x,y,w,h)=>{
 const im=await img(src),s=Math.min(w/im.width,h/im.height),iw=im.width*s,ih=im.height*s
 const canvas=document.createElement('canvas')
 canvas.width=Math.max(1,Math.min(im.width,Math.ceil(iw*12)))
 canvas.height=Math.max(1,Math.min(im.height,Math.ceil(ih*12)))
 const ctx=canvas.getContext('2d')
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(im,0,0,canvas.width,canvas.height)
 d.addImage(canvas,'PNG',x+(w-iw)/2,y+(h-ih)/2,iw,ih,undefined,'FAST')
 }
 if(book){
 frame(shop)
 const lines=wrap(options.book?.title?.trim()||'Meu Atlas',174,25,true)
 lines.forEach((s,i)=>text(s,105,57+i*11,25,true,red,'center'))
 const base=60+lines.length*11
 text('Fichas de montagem de pizzas',105,base,14,true,ink,'center')
 box(16,base+9,178,240-base,cream)
 await photo(art(options.book?.cover||'atlas'),32,base+15,146,225-base)
 text(rows.length===1?'1 ficha':rows.length+' fichas',105,266,12,true,red,'center');d.addPage()
 }
 for(const [index,p] of rows.entries()){
 if(index)d.addPage()
 let y=frame(p.shop)
 for(const s of wrap(p.name,176,24,true)){text(s,16,y+2,24,true);y+=10}
 text([p.category,p.diameter+' cm',p.slices+' fatias',p.parts===1?'Inteira':p.parts+' sabores'].join('    /    '),16,y+1,10,true,red);y+=8
 const shrink=withCost?16:0
 box(16,y,86,80-shrink,cream);box(106,y,88,80-shrink,'#FAF7F0')
 const anatomy=await drawPizza(p,'layers',800)
 d.addImage(anatomy,'PNG',118+shrink/2,y+2,64-shrink,64-shrink,undefined,'FAST')
 if(p.photo&&options.photo!==false)await photo(p.photo,28+shrink/2,y+4,62-shrink,62-shrink)
 else d.addImage(await drawPizza(p),'PNG',28+shrink/2,y+4,62-shrink,62-shrink,undefined,'FAST')
 text(p.photo&&options.photo!==false?'FOTO DE REFERÊNCIA':'VISTA SUPERIOR',59,y+74-shrink,9,true,muted,'center')
 text('MONTAGEM EM CAMADAS',150,y+74-shrink,9,true,muted,'center');y+=94-shrink
 function head(){
 text('Ordem de montagem',16,y,15,true);y+=5
 box(16,y,178,10,red)
 for(const [s,x] of [['Nº',19],['Ingrediente',32],['Porção',96],['Aplicação',122],...(visual?[]:[['Qtd.',157]]),...(withCost?[['Custo',177]]:[])])text(s,x,y+6.6,8.3,true,'#FFFFFF')
 y+=10
 }
 function more(){d.addPage();y=frame(p.shop);for(const s of wrap(p.name,174,14,true)){text(s,16,y,14,true);y+=7}y+=6}
 if(y+31>274)more()
 head()
 for(const [i,it] of p.items.entries()){
 const lines=wrap(it.name,50,9,true),qtyLines=wrap(fmt(it.qty)+' '+it.unit,withCost?18:36,8.5),costLines=withCost?wrap(money(cost(it)),17,8):[]
 const height=Math.max(13,5+4.5*Math.max(lines.length,qtyLines.length,costLines.length))
 if(y+height>274){more();head()}
 text(String(i+1).padStart(2,'0'),19,y+8,9,true,red)
 if(it.key!=='custom')await photo(art(it.key),31,y+1.5,10,10)
 lines.forEach((s,j)=>text(s,44,y+8+j*4.5,9,true))
 text(partLabel(it,p),96,y+8,8.5);text(it.after?'Após o forno':'Antes do forno',122,y+8,8.5)
 if(!visual)qtyLines.forEach((s,j)=>text(s,157,y+8+j*4.5,8.5))
 costLines.forEach((s,j)=>text(s,177,y+8+j*4.5,8))
 y+=height;rule(y)
 }
 if(options.notes!==false&&p.notes.trim()){
 if(y>249)more()
 y+=10;text('Observações da bancada',16,y,11,true,red);y+=7
 for(const s of wrap(p.notes,176,10)){if(y>274)more();text(s,16,y);y+=5}
 }
 if(withCost){
 const t=totals(p)
 const margin=Number.isFinite(t.percent)?fmt(+t.percent.toFixed(1))+'%':'—'
 const stats=[['Ingredientes',money(t.food)],['Venda',p.price!==''?money(+p.price):'—'],['Embalagem',money(+p.box)],['Delivery ('+fmt(p.fees)+'%)',p.price!==''?money(t.fee):'—'],['Outros custos',money(+p.extra)],['Contribuição',money(t.margin)],['Custo de produção',money(t.base)],['Margem de contribuição',margin]]
 const wide=stats.some(([k,v])=>wrap(v,32,9,true).length>1||wrap(k,45,9).length>1)
 const height=wide?66:34
 if(y+height+5>278)more()
 y+=5;box(16,y,178,height,cream)
 stats.forEach(([k,v],i)=>{
 const x=wide?20:20+89*(i%2),row=y+7+(wide?i:Math.floor(i/2))*7.4
 text(k,x,row,9,false,ink);text(v,x+(wide?170:81),row,9,true,i>=6?red:ink,'right')
 })
 }
 }
 const total=d.getNumberOfPages()
 for(let n=1;n<=total;n++){d.setPage(n);rule(281);text('FORNO PRO    /    FICHAS DE PIZZA',16,288,8,true,muted);text(n+' / '+total,194,288,9,true,red,'right')}
 return d
}
