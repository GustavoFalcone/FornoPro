export const catalog=[
 ['massa','Massa de pizza',300,7],['molho','Molho de tomate',85,12],['queijo','Muçarela',200,40],['calabresa','Calabresa',120,32],['cebola','Cebola roxa',35,8],['tomate','Tomate',70,9],['folha','Manjericão',5,80],['chocolate','Chocolate',150,48],['morango','Morango',100,25],
 ['frango','Frango desfiado',150,28],['requeijao','Requeijão',90,42],['bacon','Bacon',60,38],['oregano','Orégano',2,60],['azeitona','Azeitona preta',25,36],['azeite','Azeite',8,55]
].map(([key,name,qty,buy],i)=>({key,name,qty,buy,group:['Massas','Molhos','Queijos','Embutidos','Vegetais','Vegetais','Temperos','Recheios','Finalizações','Carnes','Queijos','Carnes','Temperos','Vegetais','Finalizações'][i],unit:key==='azeite'?'ml':'g',pack:1000,part:0,after:['folha','morango','azeite'].includes(key)}))
export const fresh=()=>({id:crypto.randomUUID(),name:'',category:'Salgada',diameter:35,slices:8,parts:1,notes:'',items:[],price:'',box:0,fees:0,extra:0,updated:Date.now()})
export const examples=[
 ['Margherita','margherita',[0,1,2,6],48,'Distribua a muçarela de maneira uniforme. Finalize com as folhas frescas de manjericão após o forno.'],
 ['Calabresa da Casa','calabresa',[0,1,2,3,4],52,'Distribua a calabresa até perto da borda e finalize com os anéis de cebola.'],
 ['Chocolate com Morango','chocolate-morango',[0,7,8],54,'Finalize com os morangos frescos, lavados e bem secos.']
].map(([name,img,items,price,notes],i)=>({...fresh(),id:img,name,photo:'/demo/'+img+'.webp',category:i===2?'Doce':'Salgada',items:items.map(j=>({...catalog[j],id:crypto.randomUUID()})),price,box:2.5,notes,example:true,diameter:i===2?30:35,slices:i===2?6:8}))
export const money=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'—'
export const fmt=n=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:3})
export const units=u=>u==='un'?['un']:['ml','L'].includes(u)?['ml','L']:['g','kg']
export const factor=u=>['kg','L'].includes(u)?1000:1
export const cost=i=>{
 const u=i.packUnit||i.unit
 if(!units(i.unit).includes(u)||!(+i.pack>0)||i.buy===''||i.buy<0||!(+i.qty>0))return NaN
 const c=i.qty*factor(i.unit)*i.buy/(i.pack*factor(u))
 return Number.isFinite(c)?c:NaN
}
export const normalize=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
export const ready=p=>valid(p)&&p.items.length>0&&p.items.every(i=>i.qty>0)
export function totals(p){
 const food=p.items.reduce((s,i)=>s+cost(i),0), base=food+Number(p.box)+Number(p.extra), fee=p.price*p.fees/100, margin=Number(p.price)>0?p.price-base-fee:NaN
 return {food,base,fee,margin,percent:margin/p.price*100}
}
export const partLabel=(i,p)=>!i.part||p.parts===1?'Inteira':'Sabor '+i.part
export const valid=p=>p.name.trim()&&p.diameter>=10&&p.diameter<=100&&Number.isInteger(+p.slices)&&p.slices>=1&&p.slices<=48
export function compactPhoto(file,logo=false){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12000000)throw Error('Use uma imagem JPG, PNG ou WebP de até 12 MB.')
 return createImageBitmap(file).then(b=>{const c=document.createElement('canvas'),s=Math.min(1,(logo?380:1500)/Math.max(b.width,b.height));c.width=b.width*s;c.height=b.height*s;c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();return logo?c.toDataURL('image/png'):c.toDataURL('image/jpeg',.89)})
}
