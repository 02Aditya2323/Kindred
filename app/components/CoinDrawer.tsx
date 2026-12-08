"use client";

import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { loadSeries } from "../lib/data";
import { money, move, percent, signed } from "../lib/format";
import type { Cluster, Coin, Panel, Point, Series } from "../lib/types";
import { shapes } from "./Atlas";
import { Chart, Stat } from "./common";

export default function CoinDrawer({point,coin,cluster,coins,panel,source,select,close}:{
  point:Point; coin:Coin; cluster:Cluster; coins:Map<number,Coin>; panel:Panel; source:string;
  select:(id:number)=>void; close:()=>void;
}) {
  const [series,setSeries]=useState<Series|null>(null);
  const [failed,setFailed]=useState(false);
  const closeButton=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    let mounted=true;
    loadSeries(source,panel.days).then(data=>{if(mounted)setSeries(data);},()=>{if(mounted)setFailed(true);});
    return ()=>{mounted=false;};
  },[source,panel.days]);
  useEffect(()=>{closeButton.current?.focus({preventScroll:true});},[]);
  const lines=useMemo(()=>{
    const index=panel.points.findIndex(p=>p.id===coin.id);
    if(!series || !series.series[index]) return [];
    const members=panel.points.flatMap((p,i)=>p.cluster===point.cluster?[i]:[]);
    const btc=panel.points.findIndex(p=>coins.get(p.id)?.symbol==="BTC");
    const median=series.series[index].map((_,i)=>{
      const values=members.map(j=>series.series[j][i]).sort((a,b)=>a-b);
      return (values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2;
    });
    return [{name:coin.symbol,values:series.series[index],color:"#d5fa76"},
      {name:"Cluster median",values:median,color:"#76cbe9"},
      ...(btc>=0 && btc!==index ? [{name:"BTC",values:series.series[btc],color:"#f4ad69"}]:[])];
  },[series,panel.points,point.cluster,coin.id,coin.symbol,coins]);
  return <aside className="drawer" aria-label={`${coin.symbol} details`} onKeyDown={event=>{
    if((event.key==="ArrowDown"||event.key==="ArrowUp") && point.peers.length) {
      const buttons=[...event.currentTarget.querySelectorAll<HTMLButtonElement>(".peer")];
      const current=buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next=event.key==="ArrowDown"?(current+1)%buttons.length:(current<=0?buttons.length-1:current-1);
      buttons[next]?.focus();event.preventDefault();
    }
  }}>
    <div className="panel-head"><div><span className="eyebrow">ASSET PROFILE</span><h2>{coin.symbol} <small>{coin.name}</small></h2></div>
      <button className="icon-btn" ref={closeButton} aria-label="Close asset details" onClick={close}><X size={18}/></button></div>
    <div className="coin-top"><span className="tag" style={{color:cluster.color}}>{shapes[cluster.id]} {cluster.name}</span>{coin.categories.map(cat=><span className="tag" key={cat}>{cat}</span>)}</div>
    {coin.flags?.length ? <p className="notice">{coin.flags.join(" · ")}</p>:null}
    <div className="stat-grid"><Stat label="Market cap" value={money(coin.cap)}/><Stat label="24h move" value={move(coin.move)}/>
      <Stat label="Cluster agreement" value={percent(point.confidence)}/><Stat label="Peer label overlap" value={percent(point.overlap)}/>
      <Stat label="Market beta" value={point.beta.toFixed(2)}/><Stat label="Annualized vol." value={percent(point.volatility)}/></div>
    <h3>Normalised price</h3>
    {lines.length ? <Chart lines={lines}/> : <p className="muted" role="status">{failed?"Series unavailable":"Loading series…"}</p>}
    <h3>Behavioral peers</h3>
    <p className="muted small">Hybrid similarity and residual correlation</p>
    {point.peers.map(([id,sim,corr])=><button className="peer" key={id} onClick={()=>select(id)}>
      <b>{coins.get(id)?.symbol}</b><span>{coins.get(id)?.name}</span><small>{percent(sim)} / {signed(corr)}</small></button>)}
  </aside>;
}
