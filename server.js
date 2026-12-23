const {createServer}=require('node:http')
const {readFileSync:read}=require('node:fs')
const {createHmac,timingSafeEqual}=require('node:crypto')
const {menu,modes,states}=require('./menu')
const {BOT_TOKEN,ADMIN_IDS='',DATABASE_URL,PORT=3000,DELIVERY_FEE='15000',LIVE}=process.env
const admins=ADMIN_IDS.split(',').map(s=>s.trim()).filter(s=>/^[1-9]\d+$/.test(s))
const fee=Number(DELIVERY_FEE)
const live=!!(BOT_TOKEN&&DATABASE_URL&&admins.length&&LIVE==='yes'&&Number.isSafeInteger(fee)&&fee>=0&&fee<=1000000)
function identity(raw,token){
 try{
  if(!token||!raw)return null
  const params=new URLSearchParams(raw),hash=params.get('hash')
  if(!/^[a-f0-9]{64}$/.test(hash)||new Set(params.keys()).size!==params.size)return null
  params.delete('hash')
  const age=Date.now()/1000-Number(params.get('auth_date'))
  if(!(age>=-30&&age<3600))return null
  params.sort()
  const key=createHmac('sha256','WebAppData').update(token).digest()
  const expected=createHmac('sha256',key).update([...params].map(pair=>pair.join('=')).join('\n')).digest()
  if(!timingSafeEqual(expected,Buffer.from(hash,'hex')))return null
  const user=JSON.parse(params.get('user'))
  return Number.isSafeInteger(user.id)&&user.id>0?String(user.id):null
 }catch{return null}
}
function check(b){
 if(!modes.includes(b.mode)||!Array.isArray(b.cart)||b.cart.length!==menu.length||
 !b.cart.every(n=>Number.isInteger(n)&&n>=0&&n<=20)||!b.cart.some(Boolean)||
 !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(String(b.key)))return
 const phone=String(b.phone||'').replace(/[ ()-]/g,''),place=String(b.place||'').trim()
 if(b.mode===modes[0]?!/^[1-9]\d{0,2}$/.test(place):!/^\+998\d{9}$/.test(phone))return
 if(b.mode===modes[2]&&(place.length<5||place.length>200))return
 const items=menu.map(([name,,,price],i)=>({name,price,n:b.cart[i]})).filter(x=>x.n)
 const delivery=b.mode===modes[2]?fee:0
 const total=items.reduce((a,x)=>a+x.price*x.n,delivery)
 if(total!==b.total)return
 return {items,delivery,mode:b.mode,phone:b.mode===modes[0]?'':phone,place:b.mode===modes[1]?'':place,total}
}
module.exports={identity,check}
if(require.main===module){
 const pool=DATABASE_URL?new(require('pg').Pool)({connectionString:DATABASE_URL,max:4,connectionTimeoutMillis:10000}):null
 const html=read('index.html','utf8').replace('<script src="menu.js"></script>',()=>'<script>'+read('menu.js','utf8')+'</script>')
 const recent=new Map()
 setInterval(()=>recent.clear(),60000).unref()
 const server=createServer(async(req,res)=>{
  const reply=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
  try{
   if(req.url==='/health')return reply({ok:true})
   if(req.url==='/'||req.url.startsWith('/?')){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
    return res.end(html)
   }
   const uid=identity(req.headers['x-telegram'],BOT_TOKEN),admin=!!uid&&admins.includes(uid)
   if(req.url==='/config')return reply({live,admin,verified:!!uid,fee})
   if(!live||!uid)return reply({},403)
   if(req.url==='/orders'&&req.method==='GET')return reply((await pool.query('SELECT id,details,created_at,total,status FROM cafe_orders WHERE uid=$1 ORDER BY id DESC LIMIT 30',[uid])).rows)
   if(req.url==='/staff'&&admin&&req.method==='GET')return reply((await pool.query("SELECT id,details,created_at,total,status FROM cafe_orders ORDER BY (status IN ('Yakunlandi','Bekor qilindi')),id DESC LIMIT 100")).rows)
   if(req.method!=='POST')return reply({},404)
   let body=''
   req.setEncoding('utf8')
   for await(const part of req){body+=part;if(body.length>4096)return reply({},413)}
   let b
   try{b=JSON.parse(body)}catch{return reply({},400)}
   if(req.url==='/staff'&&admin&&states.includes(b?.status)&&/^\d+$/.test(b.id)){
    const result=await pool.query('UPDATE cafe_orders SET status=$1 WHERE id=$2 AND status=$3 RETURNING id',[b.status,b.id,b.before])
    return reply({},result.rowCount?200:409)
   }
   const d=b&&check(b)
   if(req.url!=='/orders'||!d)return reply({},400)
   if((recent.get(uid)||0)>=5)return reply({},429)
   recent.set(uid,(recent.get(uid)||0)+1)
   const result=await pool.query('INSERT INTO cafe_orders(uid,request_id,details,total) VALUES($1,$2,$3,$4) ON CONFLICT(uid,request_id) DO UPDATE SET request_id=excluded.request_id RETURNING id',[uid,b.key,d,d.total])
   reply(result.rows[0])
  }catch(e){console.error('Request error',e.code);reply({},503)}
 })
 async function start(){
  if(pool){await pool.query(read('schema.sql','utf8'));console.log('Cafe database ready')}
  server.listen(PORT,'0.0.0.0')
 }
 start().catch(e=>{console.error('Startup error',e.code);process.exit(1)})
}
