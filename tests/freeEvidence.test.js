import test from 'node:test'
import assert from 'node:assert/strict'
import {validDate,quoteItem,findQuotes,parseCsv,makeDraft} from '../src/lib/freeEvidence.js'
const q={id:'a',make:'Toyota',model:'Prius',year:2015,mileage:90000,price:18000000,source:'quote A',observed_at:'2026-12-01'}
test('market bank validates date, vehicle, positive price and mileage',()=>{
 assert.equal(validDate('2026-02-30'),'')
 assert.equal(quoteItem(q,'2026-12-12').price,18000000)
 for(const row of [{...q,price:-1},{...q,source:''},{...q,observed_at:'2026-12-13'},{...q,mileage:'bad'},{...q,year:2015.5}])assert.equal(quoteItem(row,'2026-12-12'),null)
})
test('market bank only offers matching evidence within the past 90 days',()=>{
 const result=findQuotes([q,{...q,id:'b'},{...q,id:'c',model:'Aqua'},{...q,id:'d',observed_at:'2026-08-01'},{...q,id:'e',observed_at:'2026-12-13'}],q,'2026-12-12')
 assert.equal(result.length,1);assert.match(result[0].source,/^\[BANK\]/)
})
test('CSV supports quoted commas, newline, escaped quotes and BOM',()=>{
 assert.deepEqual(parseCsv('\uFEFFmake,source\r\nToyota,"A, B"\r\nHonda,"x""y"\nFord,"a\nb"'),[{make:'Toyota',source:'A, B'},{make:'Honda',source:'x"y'},{make:'Ford',source:'a\nb'}])
 assert.throws(()=>parseCsv('a,b\nx'));assert.throws(()=>parseCsv('a,a\n1,2'));assert.throws(()=>parseCsv('a\n"bad'))
})
test('local draft uses computed value, flags and never requires an API',()=>{
 const v={finalValue:12300000,costValue:null,marketValue:14000000,repair:{total:1700000},params:{deduct_repairs:true},stats:{adjusted:{n:1,median:14000000}}}
 const draft=makeDraft({make:'Toyota',model:'Prius',manufacture_year:2015,mileage:90000},{valuation_date:'2026-12-12'},[q],v,'mn')
 assert.match(draft,/12,300,000/);assert.match(draft,/НООРОГ/);assert.match(draft,/жишгийн тоо цөөн/)
 assert.equal(makeDraft({}, {}, [], null),'')
})
