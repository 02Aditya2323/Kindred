"use client";

import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import Atlas, { shapes } from "../components/Atlas";
import CountUp from "../components/CountUp";
import { loadSeries } from "../lib/data";
import { percent, signed } from "../lib/format";
import { analyse } from "../lib/portfolio";
import type { Coin, Panel, Series } from "../lib/types";

export default function Portfolio({panel,coins,source,select}:{panel:Panel;coins:Map<number,Coin>;source:string;select:(id:number)=>void}) {
  const [rows,setRows]=useState([{key:0,id:0,weight:100}]);
  const [series,setSeries]=useState<Series>();
  const [status,setStatus]=useState("");
  useEffect(()=>{
    let active=true;
    loadSeries(source,panel.days).then(result=>{if(active)setSeries(result);},()=>{if(active)setStatus("Residual series unavailable.");});
    return ()=>{active=false;};
  },[panel.days,source]);
  const ordered=[...coins.values()].sort((a,b)=>a.rank-b.rank);
  const nextKey=()=>Math.max(-1,...rows.map(r=>r.key))+1;
  const change=(key:number,field:"id"|"weight",value:number)=>setRows(rows.map(r=>r.key===key?{...r,[field]:value}:r));
  const {holdings,exposure,bets,pairs}=analyse(panel,series?.residual,rows);
  function preset(index:number) {
    const sample=index===0?ordered.slice(0,6):index===1?
      panel.points.filter(p=>p.cluster===panel.clusters[0].id).slice(0,5).map(p=>coins.get(p.id)!):
      panel.clusters.slice(0,6).map(c=>coins.get(c.members[0])!);
    setRows(sample.map((coin,key)=>({key,id:coin.id,weight:100/sample.length})));
  }
  return <div className="labels-grid"><section className="surface category-rank"><div className="section-title"><h2>Hypothetical holdings</h2></div>
    <p className="muted">Enter relative weights. Repeated assets are combined.</p>
    <div className="coin-top">{["Largest six","One cluster","Across clusters"].map((name,i)=><button className="tag" key={name} onClick={()=>preset(i)}>{name}</button>)}</div>
    <div className="holding-rows">{rows.map((row,i)=><div className="holding" key={row.key}>
      <select aria-label={`Asset ${i+1}`} value={row.id} onChange={e=>change(row.key,"id",Number(e.target.value))}><option value={0}>Choose asset</option>
        {ordered.map(c=><option key={c.id} value={c.id}>{c.symbol} · {c.name}</option>)}</select>
      <input aria-label={`Weight ${i+1}`} type="number" min="0" max="100" step="any" value={Number(row.weight.toFixed(3))}
        onChange={e=>change(row.key,"weight",Math.min(100,Math.max(0,Number(e.target.value)||0)))}/>
      <button className="icon-btn" aria-label={`Remove holding ${i+1}`} onClick={()=>setRows(rows.filter(r=>r.key!==row.key))}><X size={16}/></button>
    </div>)}</div>
    <button className="action" disabled={rows.length>=15} onClick={()=>setRows([...rows,{key:nextKey(),id:0,weight:0}])}><Plus size={15}/> Add holding</button>
  </section><section className="surface category-detail"><div className="section-title"><h2>Exposure and overlap</h2></div>
    {!holdings.length ? <p className="notice">Choose holdings or a preset to calculate exposure.</p>:<>
      <div className="bets"><span className="eyebrow">EFFECTIVE INDEPENDENT BETS</span>
        <strong>{status?"—":series?(bets?<CountUp value={bets} digits={2} ms={700}/>:"—"):"…"}</strong><span className="muted">of {holdings.length} holdings</span>
        {status&&<p role="status" className="muted">{status}</p>}</div>
      <Atlas panel={panel} coins={coins} selected={undefined} matches={new Set(holdings.map(h=>h.id))} mode="Cluster" onSelect={select} mini/>
      <h3>Cluster exposure</h3><div className="stack">{exposure.map((n,i)=>n>0&&<span key={i} title={panel.clusters[i].name+": "+percent(n)} style={{flex:n,background:panel.clusters[i].color}}/>)}</div>
      <div className="coin-top">{exposure.map((n,i)=>n>0&&<span className="tag" key={i} style={{color:panel.clusters[i].color}}>{shapes[i]} {panel.clusters[i].name} · {percent(n)}</span>)}</div>
      <h3>Highest residual overlap</h3>
      {pairs.slice(0,5).map(pair=><div className="peer" key={pair.a+"-"+pair.b}><b>{coins.get(pair.a)?.symbol} / {coins.get(pair.b)?.symbol}</b><span/><small>{signed(pair.corr,3)}</small></div>)}
      {holdings.length<2&&<p className="muted">Add another asset to compare overlap.</p>}
    </>}
  </section></div>;
}
