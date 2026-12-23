const test=require('node:test'),assert=require('node:assert/strict')
const {randomUUID,createHmac}=require('node:crypto')
process.env.DELIVERY_FEE='15000'
const fixture=[['A','','',24000],['B','','',32000]]
const check=(b,m=fixture)=>require('./server').check(b,m)
const {identity}=require('./server')
const b={cart:[1,1],key:randomUUID(),mode:'Yetkazish',phone:'+998900000000',place:'Test 1',total:71000}
test('delivery fee and required fields',()=>{
 assert.equal(check(b).total,71000)
 for(const patch of [{total:1},{phone:''},{place:''},{cart:[]},{cart:[-1,1]}])assert.ok(!check({...b,...patch}))
})
test('table and pickup',()=>{
 assert.equal(check({...b,mode:'Stolda',total:56000,place:'2'}).phone,'')
 assert.equal(check({...b,mode:'Olib ketish',total:56000}).place,'')
})
test('verified Telegram user, tampering, expiry',()=>{
 const sign=t=>{
 const p=new URLSearchParams({auth_date:String(t),user:'{"id":32}'})
 const secret=createHmac('sha256','WebAppData').update('test').digest()
 p.set('hash',createHmac('sha256',secret).update('auth_date='+t+'\nuser={"id":32}').digest('hex'))
 return p.toString()
 }
 const raw=sign(Math.floor(Date.now()/1000))
 assert.equal(identity(raw,'test'),'32')
 assert.equal(identity(raw+'&user=fake','test'),null)
 assert.equal(identity(raw,'wrong'),null)
 assert.equal(identity(sign(1),'test'),null)
})
const {validProduct}=require('./server')
test('menu product validation',()=>{
 const p={name:'Osh',category:'Taomlar',portion:'300 g',price:35000,active:true,icon:0}
 assert.ok(validProduct(p))
 assert.ok(validProduct({...p,id:3,revision:1,active:false}))
 for(const patch of [{name:' '},{price:0},{price:-1},{price:2.5},{category:''},{id:2},{active:'false'}])assert.ok(!validProduct({...p,...patch}))
})
test('order uses updated menu price',()=>{
 const order={...b,cart:[1],total:50000}
 assert.equal(check(order,[['Osh','','',35000]]).total,50000)
 assert.ok(!check(order,[['Osh','','',40000]]))
})
test('settings, empty catalog and changed delivery fee',()=>{
 const api=require('./server')
 const settings={fee:7000,paused:true,revision:1,hours:'',contact:'',address:''}
 assert.ok(api.validSettings(settings))
 for(const v of [{fee:-1},{fee:1000001},{paused:'no'},{revision:0},{hours:'x'.repeat(81)}])assert.ok(!api.validSettings({...settings,...v}))
 assert.equal(api.check(b),undefined)
 assert.equal(api.check({...b,total:63000},fixture,7000).delivery,7000)
})
const {defaultPlan,allowed,minutes,validPlan,validBooking}=require('./menu')
test('Tashkent schedule, closing time and lead time',()=>{
 const t=minutes('2026-12-23')+540
 assert.ok(allowed(defaultPlan,t,false,t-15))
 assert.ok(!allowed(defaultPlan,t,false,t-14))
 assert.ok(!allowed(defaultPlan,t,true,t-29))
 assert.ok(allowed(defaultPlan,t+30,true,t))
 assert.ok(!allowed(defaultPlan,t+720,false,t))
 assert.ok(!allowed({...defaultPlan,take:false},t+45,true,t))
})
test('table capacity and duplicate tables',()=>{
 const slot=minutes('2026-12-24')+600
 const p={...defaultPlan,tables:[{id:4,seats:2}]}
 const data={customer:'Demo',phone:'+998000000000',slot,desk:4,guests:2}
 assert.ok(validPlan(p))
 assert.ok(!validPlan({...p,tables:p.tables.concat(p.tables)}))
 assert.ok(validBooking(p,data,slot-60))
 assert.ok(!validBooking(p,{...data,guests:3},slot-60))
 assert.ok(!validBooking(p,{...data,desk:2},slot-60))
})
test('photo updates reject invalid formats and enforce size limit',()=>{
 const {photoBytes}=require('./server')
 assert.equal(photoBytes(undefined),null)
 assert.equal(photoBytes(null),null)
 for(const invalid of ['data:image/svg+xml;base64,AAAA','data:image/jpeg;base64,AA==','http://example.com',{},'x'.repeat(820001)])assert.equal(photoBytes(invalid),false)
})
test('date limits and disabled pickup',()=>{
 const now=minutes('2026-12-23')+600
 assert.ok(!allowed(defaultPlan,now+1440*8,true,now))
 assert.ok(allowed(defaultPlan,now+1440*7,true,now))
 assert.ok(!allowed(defaultPlan,now+1440*31,false,now))
 assert.ok(!allowed({...defaultPlan,book:false},now+60,false,now))
 assert.ok(!allowed({...defaultPlan,take:false},now+60,true,now))
})
test('cart quantity, totals and delivery address',()=>{
 assert.equal(check({...b,cart:[21,0],total:519000}),undefined)
 assert.equal(check({...b,cart:[0,0],total:15000}),undefined)
 assert.equal(check({...b,place:'    '}),undefined)
 assert.equal(check({...b,phone:'+998 90 000-00-00'}).phone,'+998900000000')
})
const {repeatPreview,prepPlan}=require('./menu')
test('notes and stable product references',()=>{
 const o=check({...b,note:'  Tuzsiz '},[['Osh','','',24000,8],['Choy','','',32000,3]])
 assert.equal(o.note,'Tuzsiz')
 assert.equal(o.items[0].id,8)
 for(const note of [true,'A'.repeat(241),'x\ny'])assert.equal(check({...b,note}),undefined)
})
test('repeat uses active items, new prices, quantities and stock limits',()=>{
 const row={id:4,name:'Osh',price:42000}
 const old=[{...row,price:40000,n:2},{id:7,name:'Choy',n:2}]
 const cart=[19]
 assert.deepEqual(repeatPreview(old,[row],cart),{added:1,quantities:[20],limited:['Osh'],repriced:['Osh'],missing:['Choy']})
 assert.deepEqual(cart,[19])
 assert.equal(repeatPreview([{name:'Osh',n:1}],[row,row],[0,0]).added,0)
})
test('pickup allows time for longest selected dish only',()=>{
 const p=prepPlan(defaultPlan,[{prep_minutes:90},{prep_minutes:120}],[2,0])
 assert.equal(p.prep,90)
 assert.equal(prepPlan(defaultPlan,[{prep_minutes:10}],[1]).prep,30)
 assert.equal(defaultPlan.prep,30)
})
test('menu descriptions and preparation time validation',()=>{
 const p={name:'Osh',category:'Milliy',portion:'1',price:35000,active:true,icon:0,description:'Guruch',prep_minutes:45}
 assert.ok(validProduct(p))
 for(const patch of [{description:'X'.repeat(361)},{prep_minutes:241},{prep_minutes:-1}])assert.ok(!validProduct({...p,...patch}))
})
