import test from 'node:test';
import assert from 'node:assert/strict';
import {BitmapCache,cacheKey} from '../cache-manager.js';
import {layoutArtboards,fitView,artboardTitleBox,zoomAt} from '../renderer.js';
import {planVisible,resolutionLevels} from '../resolution-manager.js';

for (const count of [1,5,12,20,50,100,200]) {
  test(`Layout, resolution plan and cache admission for ${count} boards`,()=>{
    const boards=Array.from({length:count},(_,i)=>({id:String(i),src:'board.html',version:i,width:260+i%3,height:330+i%7}));
    const {items,bounds}=layoutArtboards(boards,4);
    const fit=fitView(bounds,1200,465);
    for(const item of items){
      const title=artboardTitleBox(item,fit);
      assert.ok(title.x>=-1e-7 && title.y>=-1e-7);
      assert.ok((item.y+item.height+item.labelHeight)*fit.zoom+fit.panY<=465+1e-7);
    }
    const cache=new BitmapCache(4*1024*1024),nodes=boards.map(board=>({board}));
    const targets=planVisible(nodes,boards.at(-1).id,resolutionLevels(),fit.zoom,cache.budget,()=>undefined);
    const images=[];
    for(const [node,size] of targets){
      const key=cacheKey(node.board,'https://example.test/fixture/',1,size.width,size.height,size.scale);
      assert.ok(cache.reserve(size.bytes*2));cache.release(size.bytes*2);
      const image={width:size.width,height:size.height,closed:false,close(){this.closed=true;}};
      images.push(image);assert.ok(cache.put(key,image,()=>2));assert.equal(cache.get(key),image);
    }
    assert.equal(cache.entries.size,count);assert.ok(cache.peakBytes<=cache.budget);
    cache.clear();assert.ok(images.every(i=>i.closed));assert.equal(cache.bytes,0);
  });
}

test('Extreme finite coordinates keep view bounds and zoom pivot finite',()=>{
  const {bounds}=layoutArtboards([{id:'a',x:-1e8,y:-1e8,width:400,height:800},{id:'b',x:1e8,y:1e8,width:800,height:400}]);
  const fitted=fitView(bounds,350,600);
  for(const next of [1e-12,1e6]){
    const v=zoomAt(fitted,175,300,next,fitted.zoom);
    assert.ok(Object.values(v).every(Number.isFinite));
    assert.ok(Math.abs((175-v.panX)/v.zoom-(175-fitted.panX)/fitted.zoom)<1e-6);
  }
});

import {indexRows,viewportRange} from '../virtualizer.js';

test('Directional overscan uses adjacent layout rows, including below mixed-height boards',()=>{
  const data=Array.from({length:12},(_,i)=>({id:String(i),width:250,height:i===2?350:200}));
  const {items}=layoutArtboards(data,3,35,12);
  assert.deepEqual(items.slice(0,4).map(({x,y})=>[x,y]),[[0,0],[262,0],[524,0],[0,419]]);
  const rows=indexRows(items.map(item=>({item})));const view={panX:0,panY:-419,zoom:1};
  const run=(buffer,direction)=>viewportRange(rows,view,800,180,34,buffer,direction);
  const ids=list=>[...list].map(n=>n.item.id);
  assert.deepEqual(ids(run(0,1).visible),['3','4','5']);assert.equal(run(0,1).adjacent.length,0);
  assert.deepEqual(ids(run(1,1).adjacent).slice(0,3),['6','7','8']);
  assert.deepEqual(ids(run(1,-1).adjacent).slice(0,3).sort(),['0','1','2']);
});

test('A description footer stays mounted while its fixed caption still intersects the viewport',()=>{
  const nodes=[{item:{id:'a',x:0,y:0,width:390,height:800,labelHeight:34,footerHeight:44}}];
  const rows=indexRows(nodes);
  const zoomed=viewportRange(rows,{panX:0,panY:-450,zoom:0.5},800,200,34,0,1);
  assert.equal(zoomed.visible.size,1);
  const gone=viewportRange(rows,{panX:0,panY:-900,zoom:1},800,200,34,0,1);
  assert.equal(gone.visible.size,0);
});

test('Indexed visibility agrees with geometric intersection for arbitrary absolute coordinates and zoom',()=>{
  const nodes=Array.from({length:200},(_,i)=>({item:{id:i,x:(i%5)*135-220,y:(i%41)*123-560,width:110+i%50,height:i%31?181:3500,labelHeight:34}}));
  const rows=indexRows(nodes);
  for(const zoom of [.06,.25,.8,1,2,3])for(const panY of [-2800,-495,0,850]){
    const panX=-203;const width=600,height=245;
    const expected=nodes.filter(({item:b})=>panX+b.x*zoom<width && panX+(b.x+b.width)*zoom>0 && panY+(b.y+34)*zoom-34<height && panY+(b.y+34+b.height)*zoom>0);
    assert.deepEqual(viewportRange(rows,{panX,panY,zoom},width,height,34,1,1).visible,new Set(expected));
  }
});
