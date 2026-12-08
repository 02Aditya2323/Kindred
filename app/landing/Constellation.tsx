"use client";
// Hero visual: the real 360-day behavioral map. It cycles between categories that move
// together and well-known categories that do not, drawing each member's link to the group centre.
import { useEffect, useRef, useState } from "react";
import type { HeroGroup, HeroPoint } from "../lib/showcase";

const HOLD = 4200;

export default function Constellation({points,groups}:{points:HeroPoint[];groups:HeroGroup[]}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const [active,setActive]=useState(0);
  const [paused,setPaused]=useState(false);
  const group=groups[active];

  useEffect(()=>{
    if(paused||groups.length<2) return;
    const timer=window.setInterval(()=>setActive(i=>(i+1)%groups.length),HOLD);
    return ()=>window.clearInterval(timer);
  },[paused,groups.length]);

  useEffect(()=>{
    const el=canvas.current, ctx=el?.getContext("2d");
    if(!el||!ctx) return;
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame=0, start=performance.now(), raf=0;
    const members=new Set(group?.members??[]);
    const real=group?.verdict==="Real sector";
    const draw=(now:number)=>{
      const {width,height}=el.getBoundingClientRect();
      const dpr=window.devicePixelRatio||1;
      if(el.width!==Math.round(width*dpr)){el.width=Math.round(width*dpr);el.height=Math.round(height*dpr);}
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,width,height);
      const t=reduced?1:Math.min(1,(now-start)/900), ease=1-Math.pow(1-t,3);
      const drift=(i:number,axis:number)=>reduced?0:Math.sin(now/2600+i*1.7+axis)*1.6;
      const pos=points.map((p,i)=>[p.x*width*.92+width*.04+drift(i,0),p.y*height*.9+height*.05+drift(i,2)]);
      let cx=0,cy=0;
      for(const i of members){cx+=pos[i][0];cy+=pos[i][1];}
      cx/=Math.max(1,members.size);cy/=Math.max(1,members.size);
      if(members.size){
        ctx.lineWidth=1;
        ctx.strokeStyle=real?"rgba(198,243,107,.55)":"rgba(255,140,120,.42)";
        ctx.globalAlpha=ease;
        for(const i of members){
          const [x,y]=pos[i];
          ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+(x-cx)*ease,cy+(y-cy)*ease);ctx.stroke();
        }
        ctx.globalAlpha=1;
        ctx.beginPath();ctx.arc(cx,cy,5,0,Math.PI*2);ctx.fillStyle=real?"#c6f36b":"#ff8c78";ctx.fill();
      }
      points.forEach((p,i)=>{
        const [x,y]=pos[i], on=members.has(i);
        ctx.globalAlpha=members.size?(on?1:.16):.75;
        ctx.beginPath();ctx.arc(x,y,on?p.r+1.4:p.r,0,Math.PI*2);
        ctx.fillStyle=on?(real?"#c6f36b":"#ff8c78"):p.color;ctx.fill();
        if(p.label&&!members.size||p.label&&on){
          ctx.globalAlpha=on?1:.7;ctx.font="600 10px 'SF Mono',Menlo,monospace";ctx.fillStyle="#e9edf3";
          ctx.fillText(p.label,x+p.r+4,y-3);
        }
      });
      ctx.globalAlpha=1;
      if(!reduced&&++frame) raf=requestAnimationFrame(draw);
    };
    raf=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(raf);
  },[points,group]);

  return <figure className="constellation" onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)}>
    <canvas ref={canvas} role="img" aria-label={`Behavioral map of ${points.length} assets. Highlighted: ${group?.name}.`}/>
    {group&&<figcaption className={group.verdict==="Real sector"?"hero-verdict real":"hero-verdict label"} aria-live="polite">
      <span className="eyebrow">{group.verdict==="Real sector"?"MOVES TOGETHER":"JUST A LABEL"}</span>
      <b>{group.name}</b>
      <small>{group.members.length} assets · lift {group.lift>0?"+":""}{group.lift.toFixed(3)}</small>
    </figcaption>}
    <div className="hero-dots" role="tablist" aria-label="Highlighted category">
      {groups.map((g,i)=><button key={g.name} role="tab" aria-selected={i===active} aria-label={g.name}
        className={g.verdict==="Real sector"?"real":"label"} onClick={()=>{setActive(i);setPaused(true);}}/>)}
    </div>
  </figure>;
}
