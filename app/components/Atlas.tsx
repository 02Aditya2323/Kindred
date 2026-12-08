"use client";

import { LocateFixed, Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { money, signed } from "../lib/format";
import type { Coin, Panel, Point } from "../lib/types";

export const shapes = ["●", "◆", "▲", "■", "✦", "⬢", "✚", "◉"];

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

export default function Atlas({ panel, coins, selected, matches, mode, onSelect, mini=false, showHulls=true }:{
  panel:Panel; coins:Map<number,Coin>; selected:Point|undefined; matches:Set<number>|null;
  mode:string; onSelect:(id:number)=>void; mini?:boolean; showHulls?:boolean;
}) {
  const region=useRef<HTMLDivElement>(null), canvas=useRef<HTMLCanvasElement>(null);
  const coords=useRef<{p:Point;x:number;y:number;r:number}[]>([]);
  const drag=useRef<{x:number;y:number;dx:number;dy:number;moved:boolean}|null>(null);
  const [dim,setDim]=useState({width:0,height:0});
  const [view,setView]=useState({zoom:1, x:0,y:0});
  const [hover,setHover]=useState<{point:Point;x:number;y:number}|null>(null);
  const categories=[...panel.categories].sort((a,b)=>a.name.localeCompare(b.name));
  const categoryColors=new Map(categories.map((c,i)=>[c.name,panel.clusters[i%panel.clusters.length].color]));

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

  useEffect(()=>{
    const el=canvas.current, ctx=el?.getContext("2d");
    const {width,height}=dim;
    if(!el || !ctx || !width || !height) return;
    const dpr=window.devicePixelRatio || 1;
    el.width=width*dpr; el.height=height*dpr;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const mapWidth=Math.min(width, height*1.85);
    const xy=(x:number,y:number)=>[(x-.5)*mapWidth*view.zoom+width/2+view.x,(y-.5)*height*view.zoom+height/2+view.y];
    const map=panel.points.map(p=>{
      const [x,y]=xy(p.x,p.y);
      const cap=coins.get(p.id)?.cap ?? 0;
      return {p,x,y,r:Math.max(2,Math.min(7,(Math.log10(Math.max(cap,1))-6)*.95))*(mini?.74:1)};
    });
    coords.current=map;
    ctx.lineWidth=1;
    ctx.font="10px 'SF Mono',Menlo,monospace";
    if (showHulls && mode==="Cluster") for(const group of panel.clusters) {
      const cluster=map.filter(item=>item.p.cluster===group.id);
      const [cx,cy]=xy(group.x,group.y);
      const avg=(axis:"x"|"y",center:number)=>Math.sqrt(cluster.reduce((sum,p)=>sum+(p[axis]-center)**2,0)/cluster.length);
      ctx.beginPath();
      ctx.ellipse(cx,cy,Math.max(15,2*avg("x",cx)),Math.max(12,2*avg("y",cy)),0,0,Math.PI*2);
      ctx.globalAlpha=matches ? (cluster.some(({p})=>matches.has(p.id)) ? .08 : .02) : .10;
      ctx.fillStyle=group.color; ctx.fill();
      ctx.globalAlpha=matches ? .19 : .33;
      ctx.strokeStyle=group.color; ctx.setLineDash([3,5]); ctx.stroke(); ctx.setLineDash([]);
    }
    const active=map.find(item=>item.p.id===selected?.id);
    const peerIds=new Set(selected?.peers.map(([id])=>id));
    if(active) {
      ctx.globalAlpha=.28; ctx.strokeStyle=panel.clusters[active.p.cluster].color;
      for(const peer of map.filter(item=>peerIds.has(item.p.id))) {
        ctx.beginPath();ctx.moveTo(active.x,active.y);ctx.lineTo(peer.x,peer.y);ctx.stroke();
      }
    }
    for(const {p,x,y,r} of map) {
      const coin=coins.get(p.id);
      const cluster=panel.clusters[p.cluster];
      let color=cluster.color;
      if(mode==="24h move") {
        const lightness=43+Math.min(Math.abs(coin?.move??0)*7,35);
        color=coin?.move==null?"#767974":`hsl(${coin.move>=0?83:347} 81% ${lightness}%)`;
      }
      if(mode==="CMC category") color=categoryColors.get(coin?.categories[0]||"")||"#767974";
      if(mode==="Market cap") {
        const light=Math.min(85,Math.max(30,(Math.log10(Math.max(coin?.cap||1,1))-6)*9+27));
        color=`hsl(179 76% ${light}%)`;
      }
      const visible=!matches || matches.has(p.id);
      ctx.globalAlpha=visible ? (active && !peerIds.has(p.id) && active.p.id!==p.id ? .48:.86):.13;
      ctx.fillStyle=color;
      marker(ctx,x,y,r,p.cluster);
      ctx.fill();
      if(p.cluster===7) {
        ctx.beginPath();ctx.arc(x,y,r*.43,0,Math.PI*2);ctx.fillStyle="#0a0d12";ctx.fill();
      }
      if ((active?.p.id===p.id || hover?.point.id===p.id) && visible) {
        ctx.globalAlpha=1;ctx.strokeStyle="#ffffff";ctx.beginPath();ctx.arc(x,y,r+4,0,Math.PI*2);ctx.stroke();
      }
      if(!mini && visible && ((coin?.rank||999)<=7 || p.id===active?.p.id)) {
        ctx.globalAlpha=.98;
        ctx.fillStyle="#e9edf3";ctx.strokeStyle="#07080b";ctx.lineWidth=3;
        ctx.strokeText(coin?.symbol||"",x+r+4,y-3);ctx.fillText(coin?.symbol||"",x+r+4,y-3);ctx.lineWidth=1;
      }
    }
    ctx.globalAlpha=1;
  // Category colors derive from the panel, which is already a dependency.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[panel, coins, dim, view, selected, matches, mode, hover, mini, showHulls]);

  const pick=(x:number,y:number)=> {
    let best:{p:Point;x:number;y:number;r:number}|undefined, min=Infinity;
    for(const item of coords.current) {
      if(matches && !matches.has(item.p.id)) continue;
      const d=(item.x-x)**2+(item.y-y)**2;
      if(d<min && d<(item.r+8)**2) {min=d;best=item;}
    }
    return best;
  };
  const hovered=hover && coins.get(hover.point.id);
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
    {hover && hovered && <div className="tooltip" style={{left:Math.max(8,Math.min(hover.x+12,dim.width-170)),top:Math.max(8,Math.min(hover.y+10,dim.height-70))}}>
      <b>{hovered.symbol}</b> <span>{hovered.name}</span><br/><span>{mode==="CMC category"&&(hovered.categories[0]||"Uncategorized")}</span>{mode==="CMC category"&&<br/>}<span>{money(hovered.cap)} · {hovered.move==null?"—":signed(hovered.move)+"%"}</span>
    </div>}
  </div>;
}
