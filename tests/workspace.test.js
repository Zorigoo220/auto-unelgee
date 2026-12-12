import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeVin, isStandardVin, nonNegative, csvText } from '../src/lib/workspace.js'

test('VIN format supports lower-case input and rejects forbidden letters and length', () => {
  assert.equal(normalizeVin(' 1hg cm82633a004352 '), '1HGCM82633A004352')
  assert.equal(isStandardVin('1HGCM82633A004352'), true)
  assert.equal(isStandardVin('1HGCM82633I004352'), false)
  assert.equal(isStandardVin('NHW20-1234567'), false)
})
test('non-negative numeric input rejects blank and non-finite values', () => {
  for (const value of ['',null,undefined,-1,'-1',Infinity,'abc']) assert.equal(nonNegative(value),false)
  for (const value of [0,'0',1,'1.5']) assert.equal(nonNegative(value),true)
})
test('CSV includes UTF-8 BOM, quotes, line endings, and formula protection', () => {
  assert.equal(csvText([['Тест','a"b','=1+1',-5],['x',' @x',null]]), '\uFEFF"Тест","a""b","\'=1+1","-5"\r\n"x","\' @x",""')
})
