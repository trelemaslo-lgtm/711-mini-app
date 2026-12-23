const test=require('node:test'),assert=require('node:assert/strict')
const {randomUUID,createHmac}=require('node:crypto')
process.env.DELIVERY_FEE='15000'
const {check,identity}=require('./server')
const b={cart:[1,1,0,0,0,0,0,0],key:randomUUID(),mode:'Yetkazish',phone:'+998900000000',place:'Test 1',total:71000}
test('delivery fee and required fields',()=>{
 assert.equal(check(b).total,71000)
 for(const patch of [{total:1},{phone:''},{place:''},{cart:[]},{cart:[-1,1,0,0,0,0,0,0]}])assert.ok(!check({...b,...patch}))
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
