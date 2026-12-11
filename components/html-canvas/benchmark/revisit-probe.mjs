// Standalone localhost experiment invoked after the historical LOD replay, outside its timing window.
export async function measureRevisits(page,impl) {
  let navigations=0;
  const onRequest=r=>{if(r.isNavigationRequest()&&r.url().includes('/fixtures/board-'))navigations++;};
  page.on('request',onRequest);
  try{
    await page.evaluate(async impl=>{
      const {createHtmlCanvas}=await import(`/${impl}/index.js`);
      const data=Array.from({length:100},(_,i)=>({id:String(i),src:`fixtures/board-${i}.html`,width:260,height:340,x:i%4*300,y:Math.floor(i/4)*438}));
      const host=document.querySelector('#stage');
      let view;
      const viewer=createHtmlCanvas(host,data,{mode:'cached',onViewChange:v=>view=v});
      viewer.resetView();
      const frame=()=>new Promise(requestAnimationFrame);
      async function settle(){
        const until=performance.now()+10000;
        let stable=0;
        while(stable<4){
          await frame();const s=viewer.getStats();
          stable=s.pending||s.interacting||s.qualityJobs||host.querySelector('iframe')?0:stable+1;
          if(performance.now()>until)throw Error('Revisit did not settle');
        }
      }
      await settle();
      window.visit={
        async away(cold){
          const dy=48-24*438-view.panY;
          if(viewer.panBy)viewer.panBy(0,dy);
          else viewer.canvas.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-dy}));
          await settle();
          if(Math.abs(view.panY-(48-24*438))>1)throw Error('Wrong departure row');
          if(cold)for(let i=0;i<4;i++)viewer.refreshArtboard(String(i));
          await settle();
        },
        async back(){
          const before=viewer.getStats(),start=performance.now();
          viewer.resetView();
          let pixelMs=null,visibleReadyMs=null;
          while(pixelMs===null||visibleReadyMs===null){
            await frame();
            const color=viewer.canvas.getContext('2d').getImageData(55*devicePixelRatio,85*devicePixelRatio,1,1).data;
            if(view.panY===48 && pixelMs===null && color.join()==='35,73,99,255')pixelMs=performance.now()-start;
            if(view.panY===48 && visibleReadyMs===null && viewer.getArtboards().slice(0,4).every(b=>b.status==='ready'))visibleReadyMs=performance.now()-start;
            if(performance.now()-start>10000)throw Error('Revisit never painted');
          }
          await settle();const s=viewer.getStats();
          return {pixelMs,visibleReadyMs,settledMs:performance.now()-start,captures:s.captures-before.captures,mounts:s.mounts-before.mounts};
        },
        destroy:()=>viewer.destroy(),
      };
    },impl);
    const result={};
    for(const mode of ['cold','hot']){
      await page.evaluate(cold=>visit.away(cold),mode==='cold');
      const before=navigations;
      const sample=await page.evaluate(()=>visit.back());
      result[mode]={...sample,requests:navigations-before};
    }
    await page.evaluate(()=>visit.destroy());
    return result;
  }finally{page.off('request',onRequest);}
}
