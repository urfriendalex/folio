import assert from 'node:assert/strict';
import test from 'node:test';
import { SwipeReader } from '../lib/gallery/swipeReader.ts';

const FRAME=8;
/* A swipe as a Mac sends it: the fingers speed up for `ms`, lift, and the momentum fades until `until`. */
function swipe(at,{peak=2,ms=100,direction=1,until=Infinity}={}) {
 const events=[]; let speed=0, left=0;
 const move=(time)=>{ left+=speed*FRAME; const px=Math.trunc(left); left-=px; if(px) events.push([0,px*direction,time]); };
 let time=at;
 for(;time<at+ms;time+=FRAME) { speed=peak*Math.sin((time-at)/ms*Math.PI/2); move(time); }
 for(;time<until&&speed*FRAME>0.45;time+=FRAME) { speed*=Math.exp(-FRAME/340); move(time); }
 return events;
}
const begins=(events)=>{ const reader=new SwipeReader(); return events.filter((event)=>reader.read(...event)).map((event)=>event[2]); };
const near=(times,expected)=>{ assert.equal(times.length,expected.length,`began at ${times}`); expected.forEach((time,i)=>assert.ok(times[i]>=time&&times[i]<time+80,`${times[i]} for ${time}`)); };

test('one swipe is one, all through its momentum',()=>{
 for(const peak of [0.3,1,2,4,10]) near(begins(swipe(0,{peak})),[0]);
});
test('a softer swipe during the momentum of a harder one counts, with or without a pause',()=>{
 for(const rest of [0,20,70]) near(begins([...swipe(0,{peak:4,until:500}),...swipe(500+rest,{peak:1.6})]),[0,500+rest]);
});
test('so does one straight back',()=>{
 near(begins([...swipe(0,{peak:4,until:400}),...swipe(400,{peak:1,direction:-1})]),[0,400]);
});
test('momentum that arrives late and in one piece is still momentum',()=>{
 const all=swipe(0,{peak:4}); const late=all.filter(([,,time])=>time>200&&time<=300);
 const merged=[0,late.reduce((sum,[,dy])=>sum+dy,0),late.at(-1)[2]];
 near(begins([...all.filter(([,,time])=>time<=200),merged,...all.filter(([,,time])=>time>300)]),[0]);
});
test('a mouse wheel counts each slow notch, and a spin only now and then',()=>{
 const notches=(count,gap)=>Array.from({length:count},(_,i)=>[0,120,i*gap]);
 assert.equal(begins(notches(4,250)).length,4);
 assert.equal(begins(notches(12,60)).length,2);
 assert.equal(begins([[0,2,0],[0,120,3000]]).length,2);
});
