import assert from 'node:assert/strict';
import test from 'node:test';
import { BitmapCache, cacheKey } from '../../components/html-canvas/cache-manager.js';
import { layoutArtboards } from '../../components/html-canvas/renderer.js';

import { planVisible, preferredScale, rasterSize, resolutionLevels } from '../../components/html-canvas/resolution-manager.js';

const bitmap = (width = 1) => ({ width, height: 1, closed: 0, close() { this.closed++; } });

test('admission evicts cold LRU before nearby entries and preserves visible bitmaps', () => {
  const cache = new BitmapCache(16);
  const visible = bitmap(), nearby = bitmap(), first = bitmap(), second = bitmap();
  const priority = key => ({ visible: 2, nearby: 1 })[key] || 0;
  for (const [key, image] of Object.entries({ visible, nearby, first, second })) cache.put(key, image, priority);
  cache.get('first');
  cache.put('new', bitmap(), priority);
  assert.equal(second.closed, 1);
  assert.equal(first.closed + nearby.closed + visible.closed, 0);
  assert.equal(cache.bytes, 16);
  assert.equal(cache.put('nearby', bitmap(4), priority), false);
  assert.equal(cache.get('nearby'), nearby);
  assert.equal(cache.put('oversize', bitmap(5), priority), false);
  cache.put('nearby', bitmap(), priority);
  assert.equal(nearby.closed, 1);
  cache.clear(); cache.clear();
  assert.equal(cache.bytes, 0);
  assert.equal(visible.closed, 1);
});

test('keys include project-relative URL, ID, content version, CSS and raster dimensions and DPR', () => {
  const board = {id:'a', src:'home.html', width:320, height:500, version:'2'};
  const key = (data=board, base='https://example.test/p/', dpr=2, w=640, h=1000) => cacheKey(data,base,dpr,w,h);
  for (const other of [key({...board,id:'b'}), key({...board,src:'v2.html'}), key({...board,version:'3'}), key({...board,width:400}), key(board,'https://example.test/q/'), key(board,undefined,1), key(board,undefined,2,320,500)]) assert.notEqual(key(),other);
});

test('four-column layout keeps fixed coordinates and uses the tallest board in each row', () => {
  const boards = Array.from({length:9}, (_,id)=>({id,width:390,height:id===2?900:844}));
  boards.splice(2,0,{id:'fixed',width:300,height:200,x:-100,y:75});
  const {items} = layoutArtboards(boards,4);
  assert.deepEqual([items[2].x,items[2].y],[-100,75]);
  assert.deepEqual(items.filter(i=>i.x===0).map(i=>[i.id,i.y]),[[0,0],[4,998],[8,1940]]);
});


test('cold maximum LOD, custom caps and hysteresis select physical raster sizes', () => {
  const levels = resolutionLevels();
  assert.equal(preferredScale(levels, 2), 2);
  assert.equal(preferredScale(levels, 0.24, 0.5), 0.5);
  assert.equal(preferredScale(levels, 0.22, 0.5), 0.25);
  assert.deepEqual(resolutionLevels([2,-1,0.5,1,2],1.5), [0.5,1,1.5]);
  assert.deepEqual(rasterSize({width:390,height:844},0.25), {scale:0.25,width:98,height:211,bytes:82712});
});

test('working set includes scratch space and preserves focus within a constrained budget', () => {
  const nodes = Array.from({length:40}, (_,i)=>({board:{id:String(i),width:390,height:844}}));
  for (const budget of [0,1000,4*1048576,64*1048576]) {
    const plan = planVisible(nodes,'39',resolutionLevels(),2,budget,()=>undefined);
    const sizes = [...plan.values()].map(size=>size.bytes);
    if (!budget) assert.equal(plan.size,0);
    else {
      assert.equal(plan.size,40);
      assert.ok(sizes.reduce((a,b)=>a+b,0)+2*Math.max(...sizes)<=budget);
      assert.equal(plan.get(nodes.at(-1)).bytes,Math.max(...sizes));
    }
  }
});

test('in-flight raster reservations share the same ceiling as resident bitmaps', () => {
  const cache = new BitmapCache(16);
  cache.put('old', bitmap(2), () => 2);
  assert.ok(cache.reserve(8));
  assert.equal(cache.reserve(4), false);
  assert.equal(cache.put('other', bitmap(), () => 2), false);
  assert.equal(cache.get('old').width, 2);
  assert.equal(cache.peakBytes, 16);
  cache.release(8);
  assert.ok(cache.put('other', bitmap(), () => 2));
  cache.clear();
  assert.equal(cache.bytes + cache.reserved, 0);
});
