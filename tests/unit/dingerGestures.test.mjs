import test from 'node:test'
import assert from 'node:assert/strict'
import { createTimeGesture } from '../../src/components/DingerChart/gestures.mjs'
const point=(pointerId,clientX,clientY=0)=>({pointerId,clientX,clientY})
function setup(){const pans=[],zooms=[],taps=[];const gesture=createTimeGesture({pan:dx=>pans.push(dx),zoom:scale=>zooms.push(scale),select:event=>taps.push(event)});return {gesture,pans,zooms,taps}}
test('horizontal drag pans time, vertical movement scrolls without panning',()=>{
 const {gesture,pans,taps}=setup()
 gesture.down(point(1,10));gesture.move(point(1,30),true);gesture.move(point(1,10),true);gesture.up(point(1,10))
 assert.deepEqual(pans,[20,-20]);assert.equal(taps.length,0)
 gesture.down(point(1,10));gesture.move(point(1,11,30),true);gesture.up(point(1,11,30))
 assert.equal(pans.length,2);assert.equal(taps.length,0)
})
test('pinch zooms both ways and cannot become a tap after releasing one finger',()=>{
 const {gesture,zooms,taps}=setup()
 gesture.down(point(1,0));gesture.down(point(2,100));gesture.move(point(2,150),true);gesture.move(point(2,90),true)
 assert.equal(zooms[0],1.5);assert.equal(zooms[1],0.6)
 gesture.up(point(2,90));gesture.up(point(1,0));assert.equal(taps.length,0)
})
test('cancellation and rotation never move the native time window',()=>{
 const {gesture,pans,zooms,taps}=setup()
 gesture.down(point(1,0));gesture.move(point(1,100),false);gesture.cancel(point(1,100));gesture.up(point(1,100))
 assert.deepEqual([pans.length,zooms.length,taps.length],[0,0,0])
 gesture.down(point(1,30));gesture.up(point(1,31));assert.equal(taps.length,1)
 gesture.reset();assert.equal(gesture.move(point(1,50),true),false)
})
