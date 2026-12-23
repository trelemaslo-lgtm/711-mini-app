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
