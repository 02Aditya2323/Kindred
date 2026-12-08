"use client";
// Behavioral map. Points fly in on load, morph to new places when the window changes,
// fade when filtered, and draw peer links when an asset is selected. All motion is eased
// and stops when settled; reduced motion jumps to the end state.
import { LocateFixed, Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { money, signed } from "../lib/format";
import type { Coin, Panel, Point } from "../lib/types";

export const shapes = ["●", "◆", "▲", "■", "✦", "⬢", "✚", "◉"];
const MORPH_MS = 1100, LINK_MS = 650;
const ease = (t:number) => t<=0?0:t>=1?1:1-Math.pow(1-t,3);

function marker(ctx:CanvasRenderingContext2D, x:number,y:number,r:number,shape:number) {
  ctx.beginPath();
  if (shape === 0 || shape === 7) ctx.arc(x,y,r,0,Math.PI*2);
  else {
    const sides = [0,4,3,4,8,6,12][shape] || 6;
    for(let i=0;i<sides;i++) {
      const angle = i/sides*Math.PI*2 + (shape===3?Math.PI/4:-Math.PI/2);
      const radius = shape===4 && i%2 || shape===6 && i%3!==0 ? r*.46 : r;
      const a=x+Math.cos(angle)*radius, b=y+Math.sin(angle)*radius;
      if (!i) ctx.moveTo(a,b); else ctx.lineTo(a,b);
    }
    ctx.closePath();
  }
}

function rgba(color:string, a:number) {
  if(color.startsWith("#")) {
    const n=parseInt(color.slice(1),16);
    return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`;
  }
  return color.replace(/^hsl\((.*)\)$/,`hsl($1 / ${a})`);
}

type Item = {p:Point; x:number; y:number; r:number};

export default function Atlas({ panel, coins, selected, matches, mode, onSelect, mini=false, showHulls=true }:{
  panel:Panel; coins:Map<number,Coin>; selected:Point|undefined; matches:Set<number>|null;
  mode:string; onSelect:(id:number)=>void; mini?:boolean; showHulls?:boolean;
}) {
  const region=useRef<HTMLDivElement>(null), canvas=useRef<HTMLCanvasElement>(null);
  const coords=useRef<Item[]>([]);
  const drag=useRef<{x:number;y:number;dx:number;dy:number;moved:boolean}|null>(null);
  const shown=useRef(new Map<number,[number,number]>());
  const alpha=useRef(new Map<number,number>());
  const morph=useRef({from:new Map<number,[number,number]>(), start:0, panel:null as Panel|null});
  const link=useRef({id:-1, start:0});
  const raf=useRef(0);
  const props=useRef({panel,coins,selected,matches,mode,mini,showHulls,view:{zoom:1,x:0,y:0},hover:null as Point|null,dim:{width:0,height:0}});
  const [dim,setDim]=useState({width:0,height:0});
  const [view,setView]=useState({zoom:1, x:0,y:0});
  const [hover,setHover]=useState<{point:Point;x:number;y:number}|null>(null);
  props.current={panel,coins,selected,matches,mode,mini,showHulls,view,hover:hover?.point??null,dim};

  const draw=useCallback((now:number)=>{
    raf.current=0;
    const el=canvas.current, ctx=el?.getContext("2d");
    const {panel,coins,selected,matches,mode,mini,showHulls,view,hover,dim:{width,height}}=props.current;
    if(!el||!ctx||!width||!height) return;
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    if(el.width!==Math.round(width*dpr)||el.height!==Math.round(height*dpr)){el.width=Math.round(width*dpr);el.height=Math.round(height*dpr);}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    let moving=false;
    // Positions: eased from the previous layout, staggered by cluster so groups arrive one by one.
    const m=morph.current, k=panel.clusters.length||1;
    const pos=new Map<number,[number,number]>();
    for(const p of panel.points) {
      const from=m.from.get(p.id);
      const delay=reduced?0:(p.cluster/k)*260;
      const t=reduced||!from?1:ease((now-m.start-delay)/MORPH_MS);
      if(t<1) moving=true;
      const value:[number,number]=from?[from[0]+(p.x-from[0])*t,from[1]+(p.y-from[1])*t]:[p.x,p.y];
      pos.set(p.id,value);shown.current.set(p.id,value);
    }
    const mapWidth=Math.min(width, height*1.85);
    const xy=(x:number,y:number)=>[(x-.5)*mapWidth*view.zoom+width/2+view.x,(y-.5)*height*view.zoom+height/2+view.y];
    const map:Item[]=panel.points.map(p=>{
      const [x,y]=xy(...pos.get(p.id)!);
      const cap=coins.get(p.id)?.cap ?? 0;
      return {p,x,y,r:Math.max(2,Math.min(7.5,(Math.log10(Math.max(cap,1))-6)*1.05))*(mini?.74:1)};
    });
    coords.current=map;
    // Filter fades: each point's opacity eases toward its target.
    const active=map.find(item=>item.p.id===selected?.id);
    const peerIds=new Set(selected?.peers.map(([id])=>id));
    for(const {p} of map) {
      const target=matches&&!matches.has(p.id)?.08:active&&!peerIds.has(p.id)&&active.p.id!==p.id?.32:.92;
      const now0=alpha.current.get(p.id)??target;
      const next=reduced?target:now0+(target-now0)*.16;
      if(Math.abs(next-target)>.005) moving=true;
      alpha.current.set(p.id,next);
    }
    const settled=ease((now-m.start-200)/MORPH_MS);
    if(showHulls && mode==="Cluster") for(const group of panel.clusters) {
      const cluster=map.filter(item=>item.p.cluster===group.id);
      if(!cluster.length) continue;
      // Median centre and 70th-percentile spread, so a few outliers do not inflate the outline.
      const q=(values:number[],f:number)=>{const s=[...values].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.floor(f*s.length))];};
      const cx=q(cluster.map(p=>p.x),.5), cy=q(cluster.map(p=>p.y),.5);
      const rx=Math.max(16,1.5*q(cluster.map(p=>Math.abs(p.x-cx)),.7)), ry=Math.max(13,1.5*q(cluster.map(p=>Math.abs(p.y-cy)),.7));
      const focus=matches?(cluster.some(({p})=>matches.has(p.id))?.7:.25):1;
      const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.max(rx,ry));
      glow.addColorStop(0,rgba(group.color,.16*focus*settled));glow.addColorStop(1,rgba(group.color,0));
      ctx.save();ctx.translate(cx,cy);ctx.scale(rx/Math.max(rx,ry),ry/Math.max(rx,ry));
      ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,Math.max(rx,ry),0,Math.PI*2);ctx.fill();ctx.restore();
      ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);
      ctx.strokeStyle=rgba(group.color,.32*focus*settled);ctx.lineWidth=1;ctx.stroke();
      if(!mini&&settled>.2){
        ctx.font="600 11px 'Geist Variable',system-ui,sans-serif";
        const label=`${shapes[group.id]} ${group.name}`, w=ctx.measureText(label).width+18, ly=cy-ry-12;
        ctx.globalAlpha=settled*focus;
        ctx.fillStyle="rgba(7,8,11,.82)";ctx.beginPath();ctx.roundRect(cx-w/2,ly-10,w,21,10.5);ctx.fill();
        ctx.strokeStyle=rgba(group.color,.55);ctx.stroke();
        ctx.fillStyle=group.color;ctx.textAlign="center";ctx.fillText(label,cx,ly+4);ctx.textAlign="left";ctx.globalAlpha=1;
      }
    }
    // Peer links draw out from the selected asset.
    if(active) {
      if(link.current.id!==active.p.id) link.current={id:active.p.id,start:now};
      const t=reduced?1:ease((now-link.current.start)/LINK_MS);
      if(t<1) moving=true;
      const color=panel.clusters[active.p.cluster].color;
      selected!.peers.forEach(([id,,corr],i)=>{
        const peer=map.find(item=>item.p.id===id);
        if(!peer) return;
        const local=Math.max(0,Math.min(1,t*1.6-i*.06));
        const ex=active.x+(peer.x-active.x)*local, ey=active.y+(peer.y-active.y)*local;
        const g=ctx.createLinearGradient(active.x,active.y,peer.x,peer.y);
        g.addColorStop(0,rgba(color,.85));g.addColorStop(1,rgba(color,.15));
        ctx.strokeStyle=g;ctx.lineWidth=.8+Math.max(0,corr)*2.2;
        ctx.beginPath();ctx.moveTo(active.x,active.y);ctx.lineTo(ex,ey);ctx.stroke();
      });
    } else link.current.id=-1;
    ctx.font="600 10px 'Geist Mono Variable',Menlo,monospace";
    for(const {p,x,y,r} of map) {
      const coin=coins.get(p.id);
      let color=panel.clusters[p.cluster].color;
      if(mode==="24h move") {
        const lightness=45+Math.min(Math.abs(coin?.move??0)*6,30);
        color=coin?.move==null?"#6b7280":`hsl(${coin.move>=0?83:6} 85% ${lightness}%)`;
      }
      if(mode==="CMC category") color=categoryColor(panel,coin?.categories[0]);
      if(mode==="Market cap") color=`hsl(199 85% ${Math.min(82,Math.max(32,(Math.log10(Math.max(coin?.cap||1,1))-6)*9+28))}%)`;
      const a=alpha.current.get(p.id)??.9;
      ctx.globalAlpha=a;ctx.fillStyle=color;
      const big=mini&&matches?.has(p.id);
      marker(ctx,x,y,big?r*1.7+1:r,p.cluster);ctx.fill();
      if(big){ctx.strokeStyle="#ffffff";ctx.globalAlpha=.7;ctx.stroke();}
      if(p.cluster===7){ctx.beginPath();ctx.arc(x,y,r*.43,0,Math.PI*2);ctx.fillStyle="#0a0d12";ctx.fill();}
      const visible=!matches||matches.has(p.id);
      if((active?.p.id===p.id||hover?.id===p.id)&&visible) {
        const pulse=active?.p.id===p.id&&!reduced?Math.sin(now/260)*1.5:0;
        if(pulse) moving=true;
        ctx.globalAlpha=1;ctx.strokeStyle="#ffffff";ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,r+4+pulse,0,Math.PI*2);ctx.stroke();ctx.lineWidth=1;
      }
      if(!mini && visible && ((coin?.rank||999)<=7 || p.id===active?.p.id || peerIds.has(p.id)&&!!active)) {
        ctx.globalAlpha=Math.max(a,.7);
        ctx.fillStyle="#e9edf3";ctx.strokeStyle="#07080b";ctx.lineWidth=3;
        ctx.strokeText(coin?.symbol||"",x+r+4,y-3);ctx.fillText(coin?.symbol||"",x+r+4,y-3);ctx.lineWidth=1;
      }
    }
    ctx.globalAlpha=1;
    if(moving) raf.current=requestAnimationFrame(draw);
  },[]);

  const kick=useCallback(()=>{if(!raf.current) raf.current=requestAnimationFrame(draw);},[draw]);

  // A new panel (window) starts a morph from wherever the points are now.
  // On first mount, points rise from the centre of their own cluster.
  useEffect(()=>{
    const m=morph.current;
    if(m.panel===panel) return;
    const from=new Map<number,[number,number]>();
    if(shown.current.size) for(const [id,v] of shown.current) from.set(id,v);
    else for(const c of panel.clusters) for(const p of panel.points.filter(p=>p.cluster===c.id))
      from.set(p.id,[.5+(c.x-.5)*.25,.5+(c.y-.5)*.25]);
    morph.current={from,start:performance.now(),panel};
    kick();
  },[panel,kick]);

  useEffect(()=>{kick();},[coins,selected,matches,mode,mini,showHulls,view,hover,dim,kick]);
  // Reset the handle on unmount: React's dev double-mount would otherwise leave a stale id
  // that makes kick() think a frame is queued, and the map would never draw.
  useEffect(()=>()=>{cancelAnimationFrame(raf.current);raf.current=0;},[]);

  useEffect(()=>{
    const el=region.current;
    if(!el) return;
    const observer=new ResizeObserver(([entry])=>setDim({width:entry.contentRect.width,height:entry.contentRect.height}));
    observer.observe(el);
    return ()=>observer.disconnect();
  },[]);

  useEffect(()=>{
    const el=canvas.current;
    if(!el || mini) return;
    const wheel=(event:WheelEvent)=>{
      if (event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      const rect=el.getBoundingClientRect(), x=event.clientX-rect.left-rect.width/2,y=event.clientY-rect.top-rect.height/2;
      setView(old=>{
        const zoom=Math.max(.65,Math.min(old.zoom*Math.exp(-event.deltaY*.0012),5));
        const scale=zoom/old.zoom;
        return {zoom,x:x-(x-old.x)*scale,y:y-(y-old.y)*scale};
      });
    };
    el.addEventListener("wheel",wheel,{passive:false});
    return ()=>el.removeEventListener("wheel",wheel);
  },[mini]);

  const pick=(x:number,y:number)=> {
    let best:Item|undefined, min=Infinity;
    for(const item of coords.current) {
      if(matches && !matches.has(item.p.id)) continue;
      const d=(item.x-x)**2+(item.y-y)**2;
      if(d<min && d<(item.r+8)**2) {min=d;best=item;}
    }
    return best;
  };
  const hovered=hover && coins.get(hover.point.id);
  const hoverCluster=hover?panel.clusters[hover.point.cluster]:undefined;
  return <div className={mini?"atlas mini":"atlas"} ref={region}>
    <canvas ref={canvas} aria-label="Asset embedding. Use List view to explore its data with a keyboard."
      onPointerDown={event=>{
        if(event.button!==0) return;
        drag.current={x:event.clientX,y:event.clientY,dx:view.x,dy:view.y,moved:false};
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event=>{
        const current=drag.current, rect=event.currentTarget.getBoundingClientRect();
        if(current) {
          const dx=event.clientX-current.x, dy=event.clientY-current.y;
          if(!mini && (current.moved || Math.hypot(dx,dy)>4)) {
            current.moved=true;setHover(null);
            setView(old=>({...old,x:current.dx+dx,y:current.dy+dy}));
          }
        } else {
          const hit=pick(event.clientX-rect.left,event.clientY-rect.top);
          setHover(hit ? {point:hit.p,x:hit.x,y:hit.y}:null);
        }
      }}
      onPointerUp={event=>{
        if(drag.current && !drag.current.moved) {
          const rect=event.currentTarget.getBoundingClientRect();
          const hit=pick(event.clientX-rect.left,event.clientY-rect.top);
          if(hit) onSelect(hit.p.id);
        }
        drag.current=null;
      }}
      onPointerCancel={()=>{drag.current=null;}}
      onPointerLeave={()=>setHover(null)}/>
    {!mini && <>
      <span className="map-axis axis-y">EMBEDDING Y</span>
      <span className="map-axis axis-x">EMBEDDING X</span>
      <div className="zoom">
        <button title="Zoom in" aria-label="Zoom in" onClick={()=>setView(v=>({...v,zoom:Math.min(5,v.zoom*1.25)}))}><Plus size={15}/></button>
        <button title="Zoom out" aria-label="Zoom out" onClick={()=>setView(v=>({...v,zoom:Math.max(.65,v.zoom/1.25)}))}><Minus size={15}/></button>
        <button title="Reset map" aria-label="Reset map" onClick={()=>setView({zoom:1,x:0,y:0})}><LocateFixed size={15}/></button>
      </div>
    </>}
    {hover && hovered && <div className="tooltip" style={{left:Math.max(8,Math.min(hover.x+14,dim.width-200)),top:Math.max(8,Math.min(hover.y+12,dim.height-96))}}>
      <b>{hovered.symbol}</b> <span>{hovered.name}</span><br/>
      {hoverCluster&&<><span style={{color:hoverCluster.color}}>{shapes[hoverCluster.id]} {hoverCluster.name}</span><br/></>}
      <span>{money(hovered.cap)} · {hovered.move==null?"—":signed(hovered.move)+"%"}</span>
      {mode==="CMC category"&&<><br/><span>{hovered.categories[0]||"Uncategorized"}</span></>}
    </div>}
  </div>;
}

const categoryCache=new WeakMap<Panel,Map<string,string>>();
function categoryColor(panel:Panel, name:string|undefined) {
  let colors=categoryCache.get(panel);
  if(!colors) {
    const names=[...panel.categories].sort((a,b)=>a.name.localeCompare(b.name));
    colors=new Map(names.map((c,i)=>[c.name,`hsl(${Math.round(i*137.5)%360} 70% 62%)`]));
    categoryCache.set(panel,colors);
  }
  return (name&&colors.get(name))||"#6b7280";
}
