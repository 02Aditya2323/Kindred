"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import Atlas from "../components/Atlas";
import { Stat } from "../components/common";
import { percent, signed } from "../lib/format";
import type { Category, CategoryKind, Coin, Panel } from "../lib/types";

const KINDS:{key:"all"|CategoryKind;label:string}[] = [{key:"all",label:"All"},{key:"sector",label:"Sectors"},
  {key:"ecosystem",label:"Ecosystems"},{key:"backer",label:"Backers"}];

const tone=(v:string)=>v==="Real sector"?"real":v==="Label only"?"label":"mixed";

function plain(c:Category) {
  const times=c.baseline>0?c.observed/c.baseline:0;
  if(c.verdict==="Real sector") return `These coins really move together: ${times>1.5?`${times.toFixed(1)}× more than`:"well above"} random groups of the same size, after removing Bitcoin.`;
  if(c.verdict==="Label only") return "These coins move no more alike than a random pick of the same size. The label tells you nothing about price behavior.";
  return "Some extra co-movement, but not strong or certain enough to call it a real sector.";
}

function CohesionBenchmark({category}:{category:Category}) {
  const [lower,upper]=category.nullInterval;
  const buffer=Math.max(.015,(Math.max(upper,category.observed)-Math.min(lower,category.observed))*.13);
  const start=Math.min(lower,category.observed)-buffer, end=Math.max(upper,category.observed)+buffer;
  const position=(n:number)=>(n-start)/(end-start)*100;
  return <figure className="benchmark">
    <figcaption><b>Observed vs matched groups</b><span className="mono">Residual correlation</span></figcaption>
    <div className="benchmark-track" aria-hidden="true">
      <span className="benchmark-band" style={{left:position(lower)+"%",width:(position(upper)-position(lower))+"%"}}/>
      <span className="benchmark-marker" style={{left:position(category.observed)+"%"}}/>
    </div>
    <div className="benchmark-key"><span><i/> Middle 95% of matched groups · {lower.toFixed(3)}–{upper.toFixed(3)}</span>
      <span><i/> Observed · {category.observed.toFixed(3)}</span></div>
  </figure>;
}

export default function Labels({panel,coins,info,category,setCategory,onCoin,openMap}:{panel:Panel;coins:Map<number,Coin>;info?:Record<string,string>;
  category:Category|undefined;setCategory:(name:string)=>void;onCoin:(id:number)=>void;openMap:()=>void}) {
  const [kind,setKind]=useState<"all"|CategoryKind>("all");
  const present=new Set(panel.categories.map(c=>c.kind??"sector"));
  const listed=panel.categories.filter(c=>kind==="all"||(c.kind??"sector")===kind);
  const chosen=category||listed[0]||panel.categories[0];
  const maxLift=Math.max(.01,...panel.categories.map(cat=>Math.abs(cat.lift)));
  if(!chosen) return <p className="notice">No categories have enough observed members in this window.</p>;
  const group=new Set(chosen.members);
  const odd=panel.points.filter(p=>group.has(p.id)).sort((a,b)=>a.overlap-b.overlap||a.confidence-b.confidence);
  return <div className="labels-grid">
    <section className="surface category-rank"><div className="section-title"><h2>Category ranking</h2><span className="eyebrow">{listed.length} TESTED</span></div>
      <p className="muted">Residual correlation lift over a market-cap-matched baseline.</p>
      {present.size>1&&<div className="segmented" role="group" aria-label="Category kind">{KINDS.filter(k=>k.key==="all"||present.has(k.key)).map(k=>
        <button key={k.key} aria-pressed={kind===k.key} onClick={()=>setKind(k.key)}>{k.label}</button>)}</div>}
      {listed.map(cat=><button aria-pressed={cat.name===chosen.name} className={"category-row "+tone(cat.verdict)} key={cat.name} onClick={()=>setCategory(cat.name)}>
        <span><b>{cat.name}</b><small>{cat.size} assets · {cat.verdict}</small></span>
        <span className="bar"><i style={{width:`${Math.abs(cat.lift)/maxLift*100}%`}}/></span>
        <strong className="mono">{signed(cat.lift,3)}</strong>
      </button>)}
    </section>
    <section className="surface category-detail"><div className="section-title"><h2>{chosen.name}</h2><span className={"tag verdict "+tone(chosen.verdict)}>{chosen.verdict}</span></div>
      <div className="explain">
        <p>{info?.[chosen.name]??`A CoinMarketCap ${chosen.kind==="backer"?"investor portfolio":chosen.kind==="ecosystem"?"chain ecosystem":"category"} with ${chosen.size} tested members.`}</p>
        <p className={"plain "+tone(chosen.verdict)}>{plain(chosen)}</p>
        <div className="coin-top">{[...chosen.members].map(id=>coins.get(id)).filter((c):c is Coin=>!!c).sort((a,b)=>a.rank-b.rank).slice(0,14).map(c=>
          <button key={c.id} className="tag" onClick={()=>onCoin(c.id)}>{c.symbol}</button>)}{chosen.size>14&&<span className="tag">+{chosen.size-14}</span>}</div>
      </div>
      <div className="stat-grid"><Stat label="Cohesion lift" value={signed(chosen.lift,3)}/><Stat label="Corrected p" value={chosen.q.toFixed(3)}/>
        <Stat label="Observed correlation" value={chosen.observed.toFixed(3)}/><Stat label="Null z-score" value={chosen.z?.toFixed(2)??"—"}/>
        <Stat label="Matched baseline" value={chosen.baseline.toFixed(3)}/></div>
      <CohesionBenchmark category={chosen}/>
      <Atlas panel={panel} coins={coins} selected={undefined} matches={group} mode="Cluster" onSelect={onCoin} mini/>
      <button className="text-btn" onClick={openMap}>Highlight on atlas <ArrowRight size={14}/></button>
      <h3>Cluster distribution</h3>
      <p className="muted small">Verdict repeats in {chosen.consistentWindows.map(d=>d+"D").join(", ")}. {chosen.spread} clusters contain at least 80% of this category.</p>
      <div className="stack" aria-label="Category members by cluster">{chosen.mix.map((n,i)=>n>0&&<span key={i} title={panel.clusters[i].name+": "+n} style={{flex:n,background:panel.clusters[i].color}}/>)}</div>
      <h3>Members with lowest peer overlap</h3>
      {odd.slice(0,10).map(p=><button className="peer" key={p.id} onClick={()=>onCoin(p.id)}><b>{coins.get(p.id)?.symbol}</b><span>{coins.get(p.id)?.name}</span><small>{percent(p.overlap)}</small></button>)}
    </section>
  </div>;
}
