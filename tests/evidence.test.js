import test from 'node:test'
import assert from 'node:assert/strict'
import {historicalComps,liveComps,catalogItem,qualityFlags,aiSummary,compKey} from '../src/lib/evidence.js'
const car={make:'Toyota',model:'Prius',manufacture_year:2015,mileage:100000}
const comp={description:'Prius',year:2015,mileage:95000,price:20000000,source:'Quote 1'}
const report={id:'a',report_no:'AU-2026-0001',status:'final',valuation_date:'2026-12-01',cases:car,comparables:[comp,comp,{...comp,source:'[ARCHIVE] old | Quote 1'},{...comp,price:-1}]}
test('historical evidence excludes duplicates, imported archive rows, unrelated and nonfinal reports',()=>{
  const result=historicalComps([report,{...report,id:'b',status:'draft'},{...report,id:'c',cases:{make:'Toyota',model:'Aqua'}},{...report,id:'d',valuation_date:'2025-01-01'}],car,'x','2026-12-12')
  assert.equal(result.length,1);assert.match(result[0].source,/AU-2026-0001/);assert.equal(compKey(result[0]),compKey(comp))
  assert.equal(historicalComps([report],car,'a','2026-12-12').length,0)
})
test('live listings require MNT, Mongolia, HTTPS, recent date and matching model',()=>{
  const valid={...comp,make:'Toyota',model:'Prius',market:'MN',currency:'MNT',source:'Dealer',url:'https://example.com/1',observed_at:'2026-12-10'}
  assert.equal(liveComps([valid,{...valid,currency:'USD'},{...valid,market:'US'},{...valid,url:'javascript:alert(1)'},{...valid,observed_at:'2025-01-01'},{...valid,model:'Aqua'}],car,Date.parse('2026-12-12')).length,1)
})
test('catalog validates positive cost or labor, source and observation date',()=>{
  const row={id:'p',name:'Part',unit_price:100,labor_hours:0,source:'quote',observed_at:'2026-12-01'}
  assert.equal(catalogItem(row).unit_price,100);assert.equal(catalogItem({...row,source:''}),null);assert.equal(catalogItem({...row,unit_price:-1}),null);assert.equal(catalogItem({...row,unit_price:0}),null)
})
test('AI aggregate omits identifiers, quality flags inadequate evidence',()=>{
  const data=aiSummary({...car,vin:'SECRET',owner_name:'PRIVATE'},{new_price:100},null,[comp])
  assert.equal(Object.hasOwn(data,'vin'),false);assert.equal(JSON.stringify(data).includes('PRIVATE'),false)
  assert.ok(qualityFlags(car,{new_price:100},[comp],null).includes('sample'))
})
