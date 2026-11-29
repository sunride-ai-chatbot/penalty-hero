import test from 'node:test';
import assert from 'node:assert/strict';
import {createStandFx,FX} from '../src/ui/stand-fx.js';

const fakeDoc=()=>{const body={kids:[],append(v){this.kids.push(v)}};
  const doc={body,createElement(){const v={style:{},attrs:{},handlers:{},paused:true,duration:6,currentTime:0,
    setAttribute(k,x){this.attrs[k]=x},addEventListener(n,f){this.handlers[n]=f},play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true},
    remove(){const i=body.kids.indexOf(this);if(i>=0)body.kids.splice(i,1)}};return v}};return doc};
const win=(o={})=>({matchMedia:()=>({matches:!!o.calm}),CSS:{supports:()=>o.blend!==false},fetch:()=>Promise.resolve()});
const make=o=>{const doc=fakeDoc();return {doc,fx:createStandFx({asset:p=>'/assets/'+p,root:null,doc,win:win(o),enabled:o?.enabled||(()=>true)})}};

test('the clips are on black, laid over the screen and gone after one play',async()=>{
  const {doc,fx}=make();const end=fx.play('fireworks');assert.equal(typeof end,'function');await Promise.resolve();
  assert.equal(doc.body.kids.length,1);const v=doc.body.kids[0];assert.equal(v.src,'/assets/fx/fireworks.mp4');assert.equal(v.muted,true);assert.equal(v.attrs.playsinline,'');assert.equal(v.attrs['aria-hidden'],'true');assert.equal(v.className,'stand-fx');
  v.handlers.ended();assert.equal(doc.body.kids.length,0,'removed when it ends');assert.equal(fx.count,0);
});

test('a title can play twice, and stopAll ends everything at once',async()=>{
  const {doc,fx}=make();fx.play('fireworks',{repeat:1});await Promise.resolve();const v=doc.body.kids[0];
  v.handlers.ended();assert.equal(doc.body.kids.length,1,'the second pass');assert.equal(v.currentTime,0);v.handlers.ended();assert.equal(doc.body.kids.length,0);
  fx.play('confetti');fx.play('flashes');assert.equal(fx.count,2);fx.stopAll();assert.equal(fx.count,0);assert.equal(doc.body.kids.length,0);
});

test('nothing plays on the economy level, with reduced motion, without blending, or for an unknown clip',()=>{
  assert.equal(make({enabled:()=>false}).fx.play('fireworks'),null);
  assert.equal(make({calm:true}).fx.play('fireworks'),null);
  assert.equal(make({blend:false}).fx.play('fireworks'),null);
  assert.equal(make().fx.play('nope'),null);
});

test('the three clips the game ships',()=>{assert.deepEqual(Object.keys(FX).sort(),['confetti','fireworks','flashes'])});
