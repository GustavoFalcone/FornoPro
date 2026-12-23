const images=new Map()
export function img(src){
 if(src.startsWith("data:"))return new Promise((ok,fail)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=fail;i.src=src})
 if(!images.has(src))images.set(src,new Promise((ok,fail)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>fail(Error('Não foi possível carregar a ilustração.'));i.src=src}))
 return images.get(src)
}
export const art=k=>'/art/'+k+'.webp'
const tau=Math.PI*2
export async function drawPizza(p,mode='top',size=920){
 const layers=p.items, expanded=mode==='layers'
 const c=document.createElement('canvas');c.width=c.height=size
 const ctx=c.getContext('2d');ctx.scale(size/1000,size/1000)
 const assets=await Promise.all(layers.map(i=>i.key==='custom'?null:img(art(i.key))))
 const step=expanded?Math.min(192,640/Math.max(1,layers.length-1)):0
 const center=500+(layers.length-1)*step/2
 function disk(r){ctx.beginPath();ctx.arc(0,0,r,0,tau)}
 function wedge(part){const start=(part-1)*tau/p.parts-Math.PI/2;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,478,start,start+tau/p.parts);ctx.closePath()}
 function sliceLines(){
 if(p.parts===1)return
 for(let n=0;n<p.parts;n++){ctx.save();ctx.rotate(tau*n/p.parts);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-469);ctx.strokeStyle='#501b0f9c';ctx.lineWidth=12;ctx.stroke();ctx.strokeStyle='#fffdf6';ctx.lineWidth=7;ctx.stroke();ctx.restore()}
 }
 if(!layers.length){
 ctx.save();ctx.translate(500,500);disk(463);ctx.fillStyle='#faebce';ctx.fill();ctx.strokeStyle='#d7b380';ctx.lineWidth=5;ctx.setLineDash([14,11]);ctx.stroke();ctx.setLineDash([]);sliceLines();ctx.restore()
 }
 layers.forEach((it,i)=>{
 ctx.save();ctx.translate(500,center-step*i);if(expanded)ctx.scale(.91,.355)
 if(it.part){wedge(it.part);ctx.clip()}
 const src=assets[i]
 const place=(x,y,w,a=0)=>{ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.drawImage(src,-w/2,-w/2,w,w);ctx.restore()}
 if(expanded){ctx.shadowColor='#3a190f29';ctx.shadowBlur=12;ctx.shadowOffsetY=10}
 if(['massa','molho','queijo','chocolate'].includes(it.key))place(0,0,({massa:996,molho:863,queijo:795,chocolate:804})[it.key])
 else{
 const r=({folha:135,cebola:160,azeitona:85,azeite:62,oregano:96,frango:180,bacon:110})[it.key]||157
 const count=({folha:7,tomate:9,custom:12,frango:28,azeitona:9,oregano:38})[it.key]||14
 for(let j=0;j<count;j++){
 const angle=j*2.39996+i*.55,rad=310*Math.sqrt((j+.4)/count),x=rad*Math.cos(angle),y=rad*Math.sin(angle)
 if(src)place(x,y,r*(.9+.11*Math.sin(j)),angle)
 else{ctx.fillStyle='#893622';ctx.beginPath();ctx.arc(x,y,40,0,tau);ctx.fill();ctx.font='bold 42px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText(it.name[0].toUpperCase(),x,y+14)}
 }
 }
 ctx.restore()
 })
 if(!expanded&&layers.length){ctx.save();ctx.translate(500,500);sliceLines();ctx.restore()}
 return c
}
