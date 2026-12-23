const {createServer}=require('node:http')
const {readFileSync:read}=require('node:fs')
const {createHmac,timingSafeEqual}=require('node:crypto')
const {prepPlan,modes,states,defaultPlan,resStates,validPlan,allowed,validBooking,nowMin,dayOf,minutes}=require('./menu')
const {BOT_TOKEN:rawToken,ADMIN_IDS='',DATABASE_URL,PORT=3000,DELIVERY_FEE='15000',LIVE}=process.env
const BOT_TOKEN=rawToken?.trim()
async function verifyBot(){
 if(!BOT_TOKEN)return
 const target='https://cafe-711-mini.onrender.com/'
 async function call(method,body={}){
  const res=await fetch('https://api.telegram.org/bot'+BOT_TOKEN+'/'+method,{
   method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(body),signal:AbortSignal.timeout(10000)
  })
  const data=await res.json()
  if(!data.ok)throw Object.assign(new Error(),{telegramCode:data.error_code})
  return data.result
 }
 try{
  const me=await call('getMe')
  console.log('Sezon bot verified @'+me.username)
  let button=await call('getChatMenuButton')
  if(me.username.toLowerCase()==='sezoncafebot'&&['default','commands'].includes(button.type)){
   const saved=await call('setChatMenuButton',{menu_button:{type:'web_app',text:'Menyu',web_app:{url:target}}})
   console.log('Sezon menu save',saved===true)
   await new Promise(resolve=>setTimeout(resolve,3000))
   button=await call('getChatMenuButton')
  }
  const matches=button.type==='web_app'&&new URL(button.web_app.url).href===target
  console.log('Sezon menu '+(matches?'verified':'check '+button.type))
 }catch(err){console.warn('Sezon bot check failed',Number(err.telegramCode)||'connection')}
}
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
function photoBytes(value){
 if(value===null||value===undefined)return null
 if(typeof value!=='string'||value.length>820000||!value.startsWith('data:image/jpeg;base64,'))return false
 const bytes=Buffer.from(value.slice(23),'base64')
 if(bytes.length<100||bytes.length>600000||bytes.readUIntBE(0,3)!==0xffd8ff||bytes.readUInt16BE(bytes.length-2)!==0xffd9)return false
 return bytes
}
function validProduct(p){
 const field=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max&&!/[\x00-\x1f]/.test(v)
 return !!p&&field(p.name,1,70)&&field(p.category,1,35)&&p.category.trim()!=='Barchasi'&&
 field(p.portion,0,40)&&field(p.description??'',0,360)&&Number.isInteger(p.prep_minutes??0)&&(p.prep_minutes??0)>=0&&(p.prep_minutes??0)<=240&&Number.isInteger(p.price)&&p.price>=1&&p.price<=100000000&&
 Number.isInteger(p.icon)&&p.icon>=0&&p.icon<8&&typeof p.active==='boolean'&&
 (p.id===undefined||[p.id,p.revision].every(v=>Number.isSafeInteger(v)&&v>0&&v<=2147483647))
}
function validSettings(b){
 return !!b&&Number.isInteger(b.fee)&&b.fee>=0&&b.fee<=1000000&&typeof b.paused==='boolean'&&
 Number.isInteger(b.revision)&&b.revision>0&&Object.entries({hours:80,address:180,contact:40}).every(([k,n])=>typeof b[k]==='string'&&b[k].length<=n&&!/[\x00-\x1f]/.test(b[k]))
}
function check(b,menu=[],deliveryFee=fee){
 if(b.note!==undefined&&(typeof b.note!=='string'||b.note.length>240||/[\x00-\x1f]/.test(b.note)))return
 if(!modes.includes(b.mode)||!Array.isArray(b.cart)||b.cart.length!==menu.length||
 !b.cart.every(n=>Number.isInteger(n)&&n>=0&&n<=20)||!b.cart.some(Boolean)||
 !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(String(b.key)))return
 const phone=String(b.phone||'').replace(/[ ()-]/g,''),place=String(b.place||'').trim()
 if(b.mode===modes[0]?!/^[1-9]\d{0,2}$/.test(place):!/^\+998\d{9}$/.test(phone))return
 if(b.mode===modes[2]&&(place.length<5||place.length>200))return
 const items=menu.map(([name,,,price,id],i)=>({id,name,price,n:b.cart[i]})).filter(x=>x.n)
 const delivery=b.mode===modes[2]?deliveryFee:0
 const total=items.reduce((a,x)=>a+x.price*x.n,delivery)
 if(total>2147483647||total!==b.total)return
 return {items,note:b.note?.trim()||'',delivery,mode:b.mode,phone:b.mode===modes[0]?'':phone,place:b.mode===modes[1]?'':place,total}
}
module.exports={photoBytes,validSettings,identity,check,validProduct}
if(require.main===module){
 const pool=DATABASE_URL?new(require('pg').Pool)({connectionString:DATABASE_URL,max:4,connectionTimeoutMillis:10000}):null
 const art=Buffer.from(read('icons.b64','utf8'),'base64')
 const html=read('index.html','utf8').replace('<script src="menu.js"></script>',()=>'<script>'+read('menu.js','utf8')+'</script>')
 const settings=async()=>pool?(await pool.query('SELECT fee,paused,hours,address,contact,revision FROM cafe_settings WHERE singleton')).rows[0]:{fee,paused:false,hours:'',address:'',contact:'',revision:1}
 const service=async()=>pool?(await pool.query('SELECT plan,revision FROM cafe_service WHERE singleton')).rows[0]:{plan:defaultPlan,revision:1}
 const recent=new Map()
 setInterval(()=>recent.clear(),60000).unref()
 const server=createServer(async(req,res)=>{
  const reply=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
  try{
   if(req.url==='/icons-v1.webp'){
    res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'public,max-age=604800','Content-Length':art.length});return res.end(art)
   }
   if(req.url==='/health')return reply({ok:true})
   if(req.url==='/'||req.url.startsWith('/?')){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
    return res.end(html)
   }
   const uid=identity(req.headers['x-telegram'],BOT_TOKEN),admin=!!uid&&admins.includes(uid)
   const image=req.url.match(/^\/photo\/(\d{1,9})\/(\d{1,9})$/)
   if(req.method==='GET'&&image&&pool){
    const {rows}=await pool.query('SELECT photo FROM cafe_menu WHERE id=$1 AND revision=$2 AND (active OR $3::boolean)',[image[1],image[2],admin])
    if(!rows[0]?.photo)return reply({},404)
    res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'private, max-age=300','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"})
    return res.end(rows[0].photo)
   }
   const catalog=async(all=false)=>pool?(await pool.query('SELECT id,name,category,portion,price,active,icon,revision,description,prep_minutes,(photo IS NOT NULL) AS has_photo FROM cafe_menu '+(all?'':'WHERE active')+' ORDER BY id')).rows:[]
   if(req.url==='/config'){
    if(admin)console.log('Sezon admin verified')
    const products=await catalog(admin)
    const options=await settings()
    return reply({live,admin,verified:!!uid,uid,products,...options,service:await service()})
   }
   const editing=req.url==='/menu'||req.url==='/settings'
   if(editing||req.url==='/staff'||req.url.startsWith('/admin/')){
    if(!admin||!pool)return reply({},403)
   }else if(!live||!uid)return reply({},403)
   if(req.url.startsWith('/busy?')&&req.method==='GET'){
    const from=Number(new URL(req.url,'https://cafe.local').searchParams.get('from'))
    if(!Number.isSafeInteger(from)||from<nowMin()-1500||from>nowMin()+44640)return reply({},400)
    return reply((await pool.query("SELECT desk,slot,until_slot FROM cafe_reservations WHERE slot<$1 AND until_slot>$2 AND status IN ('Kutilmoqda','Tasdiqlandi','Keldi')",[from+1440,from])).rows)
   }
   if(req.url==='/bookings'&&req.method==='GET'){
    return reply((await pool.query('SELECT id,desk,guests,customer,phone,slot,until_slot,status FROM cafe_reservations WHERE uid=$1 ORDER BY slot DESC LIMIT 80',[uid])).rows)
   }
   if(req.url==='/admin/bookings'&&req.method==='GET'){
    return reply((await pool.query("SELECT id,desk,guests,customer,phone,slot,until_slot,status FROM cafe_reservations WHERE until_slot>$1 ORDER BY (status IN ('Yakunlandi','Bekor qilindi')),slot LIMIT 500",[nowMin()-1440])).rows)
   }
   if(req.url==='/admin/report'&&req.method==='GET'){
    const start=minutes(dayOf(nowMin()))
    return reply((await pool.query(`SELECT count(*) AS orders,count(*) FILTER (WHERE details->>'mode'='Olib ketish') AS pickups,
     count(*) FILTER (WHERE status='Yakunlandi') AS done,
     coalesce(sum(total) FILTER (WHERE status='Yakunlandi'),0) AS amount,
     (SELECT count(*) FROM cafe_reservations WHERE slot >= $1 AND slot < $2 AND status<>'Bekor qilindi') AS bookings
     FROM cafe_orders WHERE created_at >= to_timestamp($1::bigint*60) AND created_at < to_timestamp($2::bigint*60)`,[start,start+1440])).rows[0])
   }
   if(req.url==='/orders'&&req.method==='GET')return reply((await pool.query('SELECT id,details,created_at,total,status FROM cafe_orders WHERE uid=$1 ORDER BY id DESC LIMIT 30',[uid])).rows)
   if(req.url==='/staff'&&admin&&req.method==='GET')return reply((await pool.query("SELECT id,details,created_at,total,status FROM cafe_orders ORDER BY (status IN ('Yakunlandi','Bekor qilindi')),id DESC LIMIT 100")).rows)
   if(req.method!=='POST')return reply({},404)
   let body=''
   req.setEncoding('utf8')
   for await(const part of req){body+=part;if(body.length>(req.url==='/menu'?830000:4096))return reply({},413)}
   let b
   try{b=JSON.parse(body)}catch{return reply({},400)}
   if(req.url==='/admin/plan'){
    if(!validPlan(b?.plan)||!Number.isInteger(b.revision))return reply({},400)
    const result=await pool.query('UPDATE cafe_service SET plan=$1,revision=revision+1 WHERE singleton AND revision=$2',[b.plan,b.revision])
    return reply({},result.rowCount?200:409)
   }
   if(req.url==='/bookings'){
    if((recent.get(uid)||0)>=5)return reply({},429)
    const {plan,revision}=await service()
    if(!validBooking(plan,b)||b.revision!==revision||(await settings()).paused)return reply({},409)
    recent.set(uid,(recent.get(uid)||0)+1)
    const result=await pool.query(`INSERT INTO cafe_reservations(uid,desk,guests,customer,phone,slot,until_slot)
     SELECT $1,$2,$3,$4,$5,$6,$7 FROM cafe_service WHERE revision=$8 AND singleton
     AND (SELECT count(*) FROM cafe_reservations WHERE uid=$1 AND until_slot>$9 AND status IN ('Kutilmoqda','Tasdiqlandi','Keldi'))<3
     ON CONFLICT DO NOTHING RETURNING id`,[uid,b.desk,b.guests,b.customer.trim(),b.phone,b.slot,b.slot+plan.duration,revision,nowMin()])
    return reply(result.rows[0]||{},result.rowCount?200:409)
   }
   if(req.url==='/booking-state'){
    if(!Number.isInteger(b?.id)||!resStates.includes(b.status)||!resStates.includes(b.before))return reply({},400)
    const choices=[[1,4],[2,4],[3],[],[]][resStates.indexOf(b.before)]
    if(!choices.includes(resStates.indexOf(b.status))||(!admin&&b.status!==resStates[4]))return reply({},403)
    const result=await pool.query('UPDATE cafe_reservations SET status=$1 WHERE id=$2 AND status=$3 AND ($4::boolean OR (uid=$5 AND slot>$6))',[b.status,b.id,b.before,admin,uid,nowMin()])
    return reply({},result.rowCount?200:409)
   }
   if(req.url==='/settings'){
    if(!validSettings(b))return reply({},400)
    const out=await pool.query('UPDATE cafe_settings SET fee=$1,paused=$2,hours=$3,address=$4,contact=$5,revision=revision+1 WHERE singleton AND revision=$6 RETURNING revision',[b.fee,b.paused,b.hours.trim(),b.address.trim(),b.contact.trim(),b.revision])
    return reply(out.rows[0]||{},out.rowCount?200:409)
   }
   if(editing){
    if(!validProduct(b))return reply({},400)
    const photo=photoBytes(b.photo)
    if(photo===false)return reply({},400)
    const values=[b.name.trim(),b.category.trim(),b.portion.trim(),b.price,b.active,b.icon]
    const result=b.id===undefined?
     await pool.query('INSERT INTO cafe_menu(name,category,portion,price,active,icon,photo,description,prep_minutes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id',[...values,photo,(b.description||'').trim(),b.prep_minutes||0]):
     await pool.query('UPDATE cafe_menu SET name=$1,category=$2,portion=$3,price=$4,active=$5,icon=$6,photo=CASE WHEN $9::boolean THEN $10::bytea ELSE photo END,description=coalesce($11,description),prep_minutes=coalesce($12,prep_minutes),revision=revision+1 WHERE id=$7 AND revision=$8 RETURNING id',[...values,b.id,b.revision,b.photo!==undefined,photo,b.description?.trim(),b.prep_minutes])
    return reply(result.rows[0]||{},result.rowCount?200:409)
   }
   if(req.url==='/staff'&&admin&&states.includes(b?.status)&&/^\d+$/.test(b.id)){
    const result=await pool.query('UPDATE cafe_orders SET status=$1 WHERE id=$2 AND status=$3 RETURNING id',[b.status,b.id,b.before])
    return reply({},result.rowCount?200:409)
   }
   if(req.url!=='/orders'||!b)return reply({},400)
   const options=await settings()
   if(options.paused||b.settingsRevision!==options.revision)return reply({},409)
   const rows=await catalog()
   if(b.version!==rows.map(p=>p.id+'.'+p.revision).join(','))return reply({},409)
   const d=check(b,rows.map(p=>[p.name,p.category,p.portion,p.price,p.id]),options.fee)
   if(req.url!=='/orders'||!d)return reply({},400)
   if(d.mode===modes[1]){
    const {plan}=await service()
    if(!allowed(prepPlan(plan,rows,b.cart),b.pickup,true)||typeof b.customer!=='string'||!b.customer.trim()||b.customer.length>60)return reply({},409)
    d.pickup=b.pickup;d.customer=b.customer.trim()
   }
   if((recent.get(uid)||0)>=5)return reply({},429)
   recent.set(uid,(recent.get(uid)||0)+1)
   const result=await pool.query('INSERT INTO cafe_orders(uid,request_id,details,total) VALUES($1,$2,$3,$4) ON CONFLICT(uid,request_id) DO UPDATE SET request_id=excluded.request_id RETURNING id',[uid,b.key,d,d.total])
   reply(result.rows[0])
  }catch(e){console.error('Request error',e.code);reply({},503)}
 })
 async function start(){
  if(pool){await pool.query(read('schema.sql','utf8'));await pool.query('INSERT INTO cafe_settings(fee) VALUES($1) ON CONFLICT DO NOTHING',[fee]);await pool.query('INSERT INTO cafe_service(plan) VALUES($1) ON CONFLICT DO NOTHING',[defaultPlan]);console.log('Cafe database ready')}
  server.listen(PORT,'0.0.0.0',()=>void verifyBot())
 }
 start().catch(e=>{console.error('Startup error',e.code);process.exit(1)})
}
