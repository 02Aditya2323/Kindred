"use client";
// Hero: the whole Kindred method as one animation, drawn from the real snapshot.
// 1 raw prices move with Bitcoin -> 2 Bitcoin's pull is removed -> 3 what is left forms
// behavior groups -> 4 each label is tested: members of a real sector sit together.
import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { HeroGroup, HeroPoint } from "../lib/showcase";

type Cluster = {name:string; color:string; size:number};
const STEPS = [
  {key:"raw", title:"Raw prices", ms:3600},
  {key:"own", title:"Remove Bitcoin", ms:3000},
  {key:"form", title:"Groups form", ms:3200},
  {key:"test", title:"Test the labels", ms:0},
] as const;
const GROUP_MS = 3600;
const START = STEPS.reduce<number[]>((acc,_,i)=>[...acc,(acc[i-1]??0)+(i?STEPS[i-1].ms:0)],[]);
const ease = (t:number) => t<=0?0:t>=1?1:1-Math.pow(1-t,3);
const clamp = (t:number) => Math.max(0,Math.min(1,t));
const mix = (a:number,b:number,t:number) => a+(b-a)*t;

function hexA(hex:string, a:number) {
  const n=parseInt(hex.slice(1),16);
  return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`;
}

export default function Story({points,groups,clusters,btc}:{points:HeroPoint[];groups:HeroGroup[];clusters:Cluster[];btc:number}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const wrap=useRef<HTMLDivElement>(null);
  const clock=useRef<{origin:number;pausedAt:number|null}>({origin:0,pausedAt:null});
  const [playing,setPlaying]=useState(true);
  const [step,setStep]=useState(0);
  const [progress,setProgress]=useState(0);
  const [group,setGroup]=useState(-1);
  const total=START[3]+GROUP_MS*groups.length;
  const btcMove=btc>=0?(Math.pow(10,points[btc].raw.at(-1)!)-1)*100:null;
  const clusterOf=points.map(p=>clusters.findIndex(c=>c.color===p.color));

  useEffect(()=>{
    const el=canvas.current, ctx=el?.getContext("2d"), box=wrap.current;
    if(!el||!ctx||!box) return;
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if(reduced){clock.current.origin=performance.now()-START[3]-10;clock.current.pausedAt=performance.now();setPlaying(false);}
    else clock.current.origin=performance.now();
    let visible=true, raf=0, last=-1;
    const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;});
    io.observe(box);
    // Shared y-scales in log10 units; both start at 0 (= price on day one).
    const pct=(values:number[],q:number)=>{const s=[...values].sort((a,b)=>a-b);return s[Math.floor(q*(s.length-1))];};
    const rawAll=points.flatMap(p=>p.raw), ownAll=points.flatMap(p=>p.own);
    const range=(all:number[])=>{const lo=Math.min(pct(all,.03),-.05),hi=Math.max(pct(all,.97),.05);return [lo,hi];};
    const [rLo,rHi]=range(rawAll), [oLo,oHi]=range(ownAll);
    const order=points.map((_,i)=>i).sort((a,b)=>clusterOf[a]-clusterOf[b]||a-b);
    const rank=new Map(order.map((i,k)=>[i,k/points.length]));

    const frame=(now:number)=>{
      raf=requestAnimationFrame(frame);
      const c=clock.current;
      if(!visible&&c.pausedAt===null) return;
      let t=(c.pausedAt??now)-c.origin;
      if(t>=total){c.origin=now;t=0;}
      const {width:W,height:H}=el.getBoundingClientRect();
      const dpr=Math.min(2,window.devicePixelRatio||1);
      if(el.width!==Math.round(W*dpr)){el.width=Math.round(W*dpr);el.height=Math.round(H*dpr);}
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,W,H);
      const padL=W*.06, padR=W*.06, padT=H*.2, padB=H*.17, cw=W-padL-padR, ch=H-padT-padB;
      const sIdx=t<START[1]?0:t<START[2]?1:t<START[3]?2:3;
      const reveal=ease(clamp(t/(STEPS[0].ms*.75)));
      const morph=ease(clamp((t-START[1]-300)/(STEPS[1].ms*.7)));
      const form=clamp((t-START[2])/(STEPS[2].ms*.8));
      const gIdx=sIdx===3?Math.min(groups.length-1,Math.floor((t-START[3])/GROUP_MS)):-1;
      const gT=gIdx>=0?ease(clamp((t-START[3]-gIdx*GROUP_MS)/700)):0;
      const lo=mix(rLo,oLo,morph), hi=mix(rHi,oHi,morph);
      const yOf=(v:number)=>padT+ch*(1-(v-lo)/(hi-lo));
      const n=points[0].raw.length;
      const xOf=(i:number)=>padL+cw*i/(n-1);
      // Grid and the day-one baseline.
      ctx.strokeStyle="rgba(255,255,255,.05)";ctx.lineWidth=1;
      for(let k=0;k<=4;k++){const y=padT+ch*k/4;ctx.beginPath();ctx.moveTo(padL,y);ctx.lineTo(W-padR,y);ctx.stroke();}
      const lineFade=1-ease(clamp(form*1.6));
      if(lineFade>0){
        const zero=yOf(0);
        ctx.setLineDash([4,5]);ctx.strokeStyle=`rgba(255,255,255,${.25*lineFade})`;
        ctx.beginPath();ctx.moveTo(padL,zero);ctx.lineTo(W-padR,zero);ctx.stroke();ctx.setLineDash([]);
        const upto=Math.max(2,Math.round(reveal*(n-1)));
        ctx.lineWidth=1;
        for(const i of order){
          if(i===btc) continue;
          const p=points[i];
          ctx.strokeStyle=morph>0?hexA(p.color,(.1+.22*morph)*lineFade):`rgba(150,170,200,${.13*lineFade})`;
          ctx.beginPath();
          for(let k=0;k<=upto;k++){const v=mix(p.raw[k],p.own[k],morph);k?ctx.lineTo(xOf(k),yOf(v)):ctx.moveTo(xOf(k),yOf(v));}
          ctx.stroke();
        }
        if(btc>=0){
          const p=points[btc];
          ctx.lineWidth=2.4;ctx.strokeStyle=`rgba(255,185,107,${lineFade*(1-morph*.75)})`;
          ctx.beginPath();
          for(let k=0;k<=upto;k++){const v=mix(p.raw[k],p.own[k],morph);k?ctx.lineTo(xOf(k),yOf(v)):ctx.moveTo(xOf(k),yOf(v));}
          ctx.stroke();
          const v=mix(p.raw[upto],p.own[upto],morph);
          ctx.fillStyle=`rgba(255,185,107,${lineFade})`;ctx.font="600 11px 'Geist Mono Variable',Menlo,monospace";
          const text=morph<.5?`BTC ${btcMove!=null?(btcMove>0?"+":"")+btcMove.toFixed(0)+"%":""}`:"BTC pull removed";
          const tw=ctx.measureText(text).width, tx=xOf(upto)+8+tw>W-8?xOf(upto)-tw-8:xOf(upto)+8;
          ctx.fillText(text,tx,yOf(v)+(tx<xOf(upto)?-10:4));
        }
      }
      // Dots leave the line ends and fly to their place on the behavior map.
      const mapW=Math.min(cw,ch*1.9), mapX=padL+(cw-mapW)/2;
      const target=(p:HeroPoint)=>[mapX+p.x*mapW, padT+p.y*ch];
      const dotsOn=form>0;
      const pos=points.map((p,i)=>{
        if(!dotsOn) return [0,0];
        const local=ease(clamp((form-rank.get(i)!*.35)/.65));
        const sx=xOf(n-1), sy=yOf(mix(p.raw[n-1],p.own[n-1],morph));
        const [tx,ty]=target(p);
        // Arc slightly so the flight reads as motion, not a slide.
        const arc=Math.sin(local*Math.PI)*-30;
        return [mix(sx,tx,local),mix(sy,ty,local)+arc,local];
      });
      if(dotsOn){
        const settle=ease(clamp((t-START[2]-STEPS[2].ms*.55)/900));
        // Soft group glows once the dots have landed.
        if(settle>0) clusters.forEach((c,k)=>{
          const members=points.map((_,i)=>i).filter(i=>clusterOf[i]===k);
          if(!members.length) return;
          let cx=0,cy=0;for(const i of members){cx+=pos[i][0];cy+=pos[i][1];}
          cx/=members.length;cy/=members.length;
          let spread=0;for(const i of members) spread+=Math.hypot(pos[i][0]-cx,pos[i][1]-cy);
          const radius=Math.max(24,spread/members.length*1.9);
          const dim=gIdx>=0?.35:1;
          const g=ctx.createRadialGradient(cx,cy,0,cx,cy,radius);
          g.addColorStop(0,hexA(c.color,.2*settle*dim));g.addColorStop(1,hexA(c.color,0));
          ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.fill();
          if(gIdx<0){
            ctx.globalAlpha=settle;ctx.font="600 11px 'Geist Variable',system-ui";
            const label=c.name, w=ctx.measureText(label).width+16;
            ctx.fillStyle="rgba(7,8,11,.78)";ctx.beginPath();ctx.roundRect(cx-w/2,cy-radius-6,w,20,10);ctx.fill();
            ctx.strokeStyle=hexA(c.color,.6);ctx.stroke();
            ctx.fillStyle=c.color;ctx.textAlign="center";ctx.fillText(label,cx,cy-radius+8);ctx.textAlign="left";ctx.globalAlpha=1;
          }
        });
        const g=gIdx>=0?groups[gIdx]:null, members=new Set(g?.members), real=g?.verdict==="Real sector";
        const tone=real?"#c6f36b":"#ff8c78";
        if(g&&members.size){
          let cx=0,cy=0;for(const i of members){cx+=pos[i][0];cy+=pos[i][1];}
          cx/=members.size;cy/=members.size;
          ctx.strokeStyle=hexA(tone,.55);ctx.lineWidth=1.1;
          for(const i of members){ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(mix(cx,pos[i][0],gT),mix(cy,pos[i][1],gT));ctx.stroke();}
          ctx.fillStyle=tone;ctx.beginPath();ctx.arc(cx,cy,4+2*Math.sin(now/240),0,Math.PI*2);ctx.fill();
        }
        points.forEach((p,i)=>{
          const [x,y,local]=pos[i], on=members.has(i);
          ctx.globalAlpha=(g?(on?1:.14):.85)*Math.min(1,(local as number)*3);
          ctx.fillStyle=on?tone:p.color;
          ctx.beginPath();ctx.arc(x,y,on?p.r+1.6:p.r,0,Math.PI*2);ctx.fill();
          if(p.label&&(local as number)>.95&&(!g||on)){ctx.font="600 10px 'Geist Mono Variable',Menlo,monospace";ctx.fillStyle="#e9edf3";ctx.fillText(p.label,x+p.r+4,y-3);}
        });
        ctx.globalAlpha=1;
      }
      const p=t/total;
      if(Math.abs(p-last)>.004){last=p;setProgress(p);setStep(sIdx);setGroup(gIdx);}
    };
    raf=requestAnimationFrame(frame);
    return ()=>{cancelAnimationFrame(raf);io.disconnect();};
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[points,groups,clusters,btc]);

  const jump=(i:number)=>{const c=clock.current, now=performance.now();c.origin=now-START[i];if(c.pausedAt!==null)c.pausedAt=now;};
  const toggle=()=>{const c=clock.current, now=performance.now();
    if(c.pausedAt===null){c.pausedAt=now;setPlaying(false);} else {c.origin+=now-c.pausedAt;c.pausedAt=null;setPlaying(true);}};
  const g=group>=0?groups[group]:null;
  const captions=[
    {h:`${points.length} coins, one year of prices.`,p:`Almost every line follows Bitcoin${btcMove!=null?`, which moved ${btcMove>0?"+":""}${btcMove.toFixed(0)}%`:""}. Sector tags hide in that tide.`},
    {h:"Take Bitcoin out.",p:"Kindred subtracts each coin's Bitcoin exposure. What is left is the coin's own move."},
    {h:`${clusters.length} behavior groups appear.`,p:"Coins that still move alike land close together. Nobody told the map their tags."},
    {h:g?g.name:"Test every label.",p:g?(g.verdict==="Real sector"?`${g.examples}… Members sit together. Lift ${g.lift>0?"+":""}${g.lift.toFixed(3)} over random groups. Real sector.`:`${g.examples}… Members are scattered. Lift ${g.lift>0?"+":""}${g.lift.toFixed(3)}. Just a label.`):"Each CMC category against 399 random groups."},
  ];
  const cap=captions[step];
  return <div className="story" ref={wrap}>
    <canvas ref={canvas} role="img" aria-label="Animated explainer: raw prices, Bitcoin removed, behavior groups, label test."/>
    <div className={`story-caption${g?(g.verdict==="Real sector"?" real":" label"):""}`} key={step+"-"+group} aria-live="polite">
      <span className="eyebrow">{g?(g.verdict==="Real sector"?"MOVES TOGETHER":"JUST A LABEL"):`STEP ${step+1} / 4`}</span>
      <b>{cap.h}</b><p>{cap.p}</p>
    </div>
    <div className="story-rail">
      <button className="story-play" onClick={toggle} aria-label={playing?"Pause":"Play"}>{playing?<Pause size={14}/>:<Play size={14}/>}</button>
      {STEPS.map((s,i)=>{
        const end=i<3?START[i+1]:total, fill=clamp((progress*total-START[i])/(end-START[i]));
        return <button key={s.key} className={step===i?"on":undefined} onClick={()=>jump(i)}>
          <span><i style={{width:`${fill*100}%`}}/></span><small>{i+1}</small> {s.title}</button>;
      })}
      <button className="story-play" onClick={()=>jump(0)} aria-label="Replay"><RotateCcw size={14}/></button>
    </div>
  </div>;
}
