const menu=[]
const modes=['Stolda','Olib ketish','Yetkazish']
const states=['Yangi','Tayyorlanmoqda','Tayyor','Yo‘lda','Yakunlandi','Bekor qilindi']
const defaultPlan={open:540,close:1320,duration:90,prep:30,tables:[],book:true,take:true}
const resStates=['Kutilmoqda','Tasdiqlandi','Keldi','Yakunlandi','Bekor qilindi']
const integer=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b
function validPlan(p){
 return !!p&&integer(p.open,0,1410)&&integer(p.close,30,1440)&&p.open%30===0&&p.close%30===0&&p.close>p.open&&
 [30,60,90,120,150,180].includes(p.duration)&&(!p.book||p.duration<=p.close-p.open)&&integer(p.prep,5,240)&&
 typeof p.book==='boolean'&&typeof p.take==='boolean'&&Array.isArray(p.tables)&&p.tables.length<=100&&
 p.tables.every(t=>t&&integer(t.id,1,999)&&integer(t.seats,1,50))&&new Set(p.tables.map(t=>t.id)).size===p.tables.length
}
const nowMin=()=>Math.ceil(Date.now()/60000)
const dayOf=n=>new Date((n+300)*60000).toISOString().slice(0,10)
const minutes=s=>Date.parse(s+'T00:00:00+05:00')/60000
const fmtTime=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
const stamp=n=>dayOf(+n).split('-').reverse().join('.')+' · '+fmtTime((+n+300)%1440)
function allowed(p,slot,take,now=nowMin()){
 if(!Number.isSafeInteger(slot)||slot<now+(take?p.prep:15)||slot>=minutes(dayOf(now))+1440*(take?8:31))return false
 const m=(slot+300)%1440
 return (take?p.take:p.book)&&m>=p.open&&m+(take?0:p.duration)<=p.close&&m<1440&&m%(take?15:30)===0
}
function validBooking(p,b,now=nowMin()){
 return !!b&&allowed(p,b.slot,false,now)&&p.tables.some(t=>t.id===b.desk&&integer(b.guests,1,t.seats))&&
 typeof b.customer==='string'&&b.customer.trim().length>0&&b.customer.length<=60&&typeof b.phone==='string'&&/^\+998\d{9}$/.test(b.phone)
}
function prepPlan(plan,rows,quantities){
 return {...plan,prep:rows.reduce((n,p,i)=>quantities[i]?Math.max(n,p.prep_minutes||0):n,plan.prep)}
}
function repeatPreview(items,rows,cart){
 const quantities=cart.slice(),missing=[],repriced=[],limited=[]
 let added=0
 for(const item of items){
  const i=item.id!=null?rows.findIndex(p=>p.id===item.id):rows.findIndex(p=>p.name===item.name)
  if(i<0||(item.id==null&&rows.filter(p=>p.name===item.name).length!==1)){missing.push(item.name);continue}
  const q=Math.min(item.n,20-quantities[i])
  if(q<item.n)limited.push(item.name)
  if(q>0&&item.price!=null&&item.price!==rows[i].price)repriced.push(rows[i].name)
  quantities[i]+=q;added+=q
 }
 return {quantities,missing,repriced,limited,added}
}
if(typeof module!=='undefined')module.exports={prepPlan,repeatPreview,menu,modes,states,defaultPlan,resStates,validPlan,allowed,validBooking,nowMin,dayOf,minutes}
