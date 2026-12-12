import test from 'node:test'
import assert from 'node:assert/strict'
import {PANELS,DEFAULT_ORBIT,orbitBy,zoomBy,panelById,fragmentShader} from '../src/lib/studio.js'
test('all panel picking IDs are distinct, nonzero and byte-safe',()=>{
 assert.equal(new Set(PANELS.map(p=>p.id)).size,PANELS.length)
 assert.ok(PANELS.every(p=>p.id>0&&p.id<256&&p.mn&&p.en))
 assert.equal(panelById(0),null)
 assert.equal(panelById(1).en,'Hood')
})
test('orbit and zoom clamp at limits',()=>{
 assert.equal(orbitBy(DEFAULT_ORBIT,0,100000).pitch,1.42)
 assert.equal(orbitBy(DEFAULT_ORBIT,0,-100000).pitch,.06)
 assert.equal(zoomBy(DEFAULT_ORBIT,100).zoom,1.65)
 assert.equal(zoomBy(DEFAULT_ORBIT,-100).zoom,.78)
 assert.notEqual(orbitBy(DEFAULT_ORBIT,20,0).yaw,DEFAULT_ORBIT.yaw)
})
test('studio shader contains local scene, surface rendering and picking',()=>{
 assert.match(fragmentShader,/float ribbon\(/)
 assert.match(fragmentShader,/vec2 car\(/)
 assert.match(fragmentShader,/vec3 glass\(/)
 assert.match(fragmentShader,/panel\/255\./)
})
