import test from 'node:test'
import assert from 'node:assert/strict'
import {buildVehicleMesh,bodyAt,roofAt,cameraMatrix,VIEWS,FINISHES,meshFragment} from '../src/lib/vehicleMesh.js'
test('vehicle mesh contains finite vertices and all selectable body panels',()=>{
 const groups=buildVehicleMesh()
 const panels=new Set(groups.map(g=>g.panel))
 for(let id=1;id<=19;id++)assert.ok(panels.has(id),'missing panel '+id)
 assert.ok(groups.reduce((s,g)=>s+g.vertices.length/6,0)>10000)
 for(const g of groups){assert.equal(g.vertices.length%18,0);assert.ok(g.vertices.every(Number.isFinite))}
})
test('fastback roof and shoulder curves are continuous, with lower front and rear',()=>{
 assert.ok(roofAt(-.3).height>roofAt(1.18).height)
 assert.ok(bodyAt(1.46).width>bodyAt(2.38).width)
 for(let x=-2.35;x<2.35;x+=.01)assert.ok(Math.abs(bodyAt(x+.01).width-bodyAt(x).width)<.05)
})
test('all camera presets produce finite projection matrices',()=>{
 for(const view of Object.values(VIEWS))for(const aspect of [.8,1.5,2.2]){
  const {matrix,eye}=cameraMatrix(view,aspect)
  assert.equal(matrix.length,16);assert.ok(matrix.every(Number.isFinite));assert.ok(eye.every(Number.isFinite))
 }
 assert.equal(FINISHES.length,5);assert.match(meshFragment,/u_panel\/255\./)
})
