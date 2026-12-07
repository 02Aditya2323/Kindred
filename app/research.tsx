"use client";

import { ArrowRight, FileCheck2, FlaskConical, Plus, X } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import Atlas, { shapes } from "./atlas";
import { effectiveRank } from "./portfolio";
import { Coin, loadSeries, Panel, percent, Receipt, Series, signed, Snapshot } from "./model";

export function Portfolio({panel,coins,source,select}:{panel:Panel;coins:Map<number,Coin>;source:string;select:(id:number)=>void}) {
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
  const selected=new Map<number,number>();
  for(const row of rows) if(row.id&&row.weight>0) selected.set(row.id,(selected.get(row.id)||0)+row.weight);
  const sum=[...selected.values()].reduce((a,b)=>a+b,0);
  const holdings=[...selected].map(([id,w])=>({id,w:w/sum,index:panel.points.findIndex(p=>p.id===id)})).filter(h=>h.index>=0);
  const exposure=panel.clusters.map(cluster=>holdings.reduce((s,h)=>s+(panel.points[h.index].cluster===cluster.id?h.w:0),0));
  const covariance=holdings.map(h=>holdings.map(other=>{
    if(!series) return 0;
    const a=series.residual[h.index],b=series.residual[other.index];
    return a.reduce((acc,value,i)=>acc+value*b[i],0)/(a.length-1);
  }));
  const bets=effectiveRank(covariance.map((row,i)=>row.map((cov,j)=>cov*holdings[i].w*holdings[j].w)));
  const pairs=holdings.flatMap((a,i)=>holdings.slice(i+1).map((b,offset)=>{
    const j=i+offset+1, scale=Math.sqrt(covariance[i][i]*covariance[j][j]);
    return {a:a.id,b:b.id,corr:scale>0?covariance[i][j]/scale:0};
  })).sort((a,b)=>b.corr-a.corr);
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
        <strong>{status?"—":series?(bets?bets.toFixed(2):"—"):"…"}</strong><span className="muted">of {holdings.length} holdings</span>
        {status&&<p role="status" className="muted">{status}</p>}</div>
      <Atlas panel={panel} coins={coins} selected={undefined} matches={new Set(holdings.map(h=>h.id))} mode="Cluster" onSelect={select} mini/>
      <h3>Cluster exposure</h3><div className="stack">{exposure.map((n,i)=>n>0&&<span key={i} title={panel.clusters[i].name+": "+percent(n)} style={{flex:n,background:panel.clusters[i].color}}/>)}</div>
      <div className="coin-top">{exposure.map((n,i)=>n>0&&<span className="tag" key={i} style={{color:panel.clusters[i].color}}>{shapes[i]} {panel.clusters[i].name} · {percent(n)}</span>)}</div>
      <h3>Highest residual overlap</h3>
      {series&&pairs.slice(0,5).map(pair=><div className="peer" key={pair.a+"-"+pair.b}><b>{coins.get(pair.a)?.symbol} / {coins.get(pair.b)?.symbol}</b><span/><small>{signed(pair.corr,3)}</small></div>)}
      {holdings.length<2&&<p className="muted">Add another asset to compare overlap.</p>}
    </>}
  </section></div>;
}

type ChatAnswer = {query:string;text:string;tool:string;category?:string;coin?:number};
export function Ask({panel,coins,openCategory,select}:{panel:Panel;coins:Map<number,Coin>;
  openCategory:(name:string)=>void;select:(id:number)=>void}) {
  const [query,setQuery]=useState("");
  const [messages,setMessages]=useState<ChatAnswer[]>([]);
  const prompts=["Which category has the strongest cohesion?","Is AI a real sector?","Which assets behave like SOL?","How stable are the clusters?"];
  function ask(question:string) {
    if(!question.trim()) return;
    const normalized=question.trim().toLowerCase();
    const terms:string[]=normalized.match(/[a-z0-9]+/g)||[];
    const asset=[...coins.values()].find(c=>terms.includes(c.symbol.toLowerCase()));
    const category=panel.categories.find(c=>normalized.includes(c.name.toLowerCase()) ||
      (c.name.toLowerCase().includes("artificial intelligence")&&terms.includes("ai"))) ||
      (/(weakest|lowest)/.test(normalized)?panel.categories.at(-1):
       /(strongest|best|highest)/.test(normalized)?panel.categories[0]:undefined);
    let answer:ChatAnswer={query:question,tool:"snapshot_help",text:"Try asking about category cohesion, behavioral peers or cluster stability."};
    if(/\b(buy|sell|recommend|invest|profit)\b/.test(normalized)) {
      answer={...answer,text:"I can explain historical behavior and overlap. I don’t give investment recommendations."};
    } else if(asset&&/(peer|behave|like|similar)/.test(normalized)){
      const point=panel.points.find(p=>p.id===asset.id);
      if(point) answer={...answer,tool:"find_peers",coin:asset.id,text:`${asset.symbol}’s closest peers over the ${panel.days}-day window are ${point.peers.slice(0,4).map(([id,similarity])=>`${coins.get(id)?.symbol} (${percent(similarity)})`).join(", ")} by hybrid similarity.`};
    } else if(category) {
      answer={...answer,tool:"category_verdict",category:category.name,text:`In the ${panel.days}-day window, ${category.name} has ${category.size} assets and a cohesion lift of ${signed(category.lift,3)} over its matched baseline (corrected p = ${category.q.toFixed(3)}). Kindred classifies it as ${category.verdict.toLowerCase()}.`};
    } else if(/stab|validation|clusters/.test(normalized)) {
      answer={...answer,tool:"validation",text:`The ${panel.days}-day window has ${panel.clusters.length} clusters. Mean subsample agreement is ${panel.validation.stability.toFixed(2)} and split-half agreement is ${panel.validation.splitHalf.toFixed(2)} (adjusted Rand index).`};
    }
    setMessages(prev=>[...prev,answer]);setQuery("");
  }
  const submit=(event:FormEvent)=>{event.preventDefault();ask(query);};
  return <section className="surface ask"><div className="section-title"><h2>Ask the snapshot</h2><span className="tag">Keyword mode</span></div>
    <div className="coin-top">{prompts.map(q=><button key={q} className="tag" onClick={()=>ask(q)}>{q}</button>)}</div>
    <div className="messages" aria-live="polite">{messages.map((message,i)=><article key={i}>
      <b>{message.query}</b><p>{message.text}</p><span className="tag mono">{message.tool}</span>
      {message.category&&<button className="text-btn" onClick={()=>openCategory(message.category!)}>Evidence <ArrowRight size={13}/></button>}
      {message.coin&&<button className="text-btn" onClick={()=>select(message.coin!)}>Asset profile <ArrowRight size={13}/></button>}
    </article>)}</div>
    <form onSubmit={submit} className="ask-form"><input aria-label="Question" maxLength={240} placeholder="Ask about sectors, peers or stability" value={query} onChange={e=>setQuery(e.target.value)}/>
      <button className="action" disabled={!query.trim()}>Ask <ArrowRight size={15}/></button></form>
  </section>;
}

export function Receipts({data,attempts}:{data:Snapshot;attempts:Receipt[]}) {
  const receipts=[...data.meta.receipts,...attempts];
  const recorded=receipts.filter(r=>r.credits!==null);
  return <section className="surface evidence">
    <div className="section-title"><h2><FileCheck2 size={19}/> Request ledger</h2><span className="tag">{receipts.length} recorded requests</span></div>
    {!receipts.length?<p className="notice"><FlaskConical size={16}/> No CMC calls are associated with the synthetic snapshot.</p>:
      <>
        <p className="muted">{recorded.reduce((sum,r)=>sum+(r.credits??0),0)} credits reported across {recorded.length} responses.</p>
        {receipts.slice().reverse().map(r=><details key={r.id}><summary>
          <code>{r.endpoint}</code><span>{r.status} · {r.credits??"—"} credits · {r.latency} ms</span></summary>
          <p><time>{r.time}</time></p><pre>{JSON.stringify(r.params,null,2)}</pre><pre>{r.excerpt}</pre></details>)}
      </>}
  </section>;
}

export function Method({data,panel}:{data:Snapshot;panel:Panel}) {
  const v=panel.validation;
  return <section className="surface evidence method">
    <div className="section-title"><h2>{panel.days}-day validation</h2><span className="tag">{v.method}</span></div>
    <div className="stat-grid">
      {Object.entries({"Resample ARI":v.stability,"Split-half ARI":v.splitHalf,"Silhouette":v.silhouette,
        "Taxonomy NMI":v.taxonomyAgreement,"Market-cap NMI":v.sizeAgreement,"Random NMI":v.randomAgreement,
        "Raw-return ARI":v.sensitivity.raw,"Cap-factor ARI":v.sensitivity.cap}).map(([label,value])=>
        <div className="stat" key={label}><span>{label}</span><b>{value?.toFixed(3)??"—"}</b></div>)}
    </div>
    {v.stability<0.6&&<p className="notice">This window falls below the proposed 0.60 stability target. Treat individual group assignments as provisional.</p>}
    <h3>Universe and preprocessing</h3><p>Kindred uses aligned, complete daily close histories. Daily log returns are clipped at each asset’s 1st and 99th percentiles. A linear regression removes exposure to {data.meta.factor} before estimating co-movement.</p>
    {data.meta.exclusions&&<p>Excluded from ingestion: {Object.entries(data.meta.exclusions).map(([reason,n])=>`${n} ${reason.toLowerCase()}`).join(", ")}.</p>}
    <h3>Distances, clusters, and peers</h3><p>Hybrid distance combines robustly scaled risk and liquidity features (35%) with the distance derived from residual correlations (65%). Candidate partitions are scored on hybrid silhouette with a penalty for very small or dominant clusters. Classical multidimensional scaling projects distances onto the atlas. Peers are ranked using the original hybrid distances.</p>
    <h3>Category tests</h3><p>Categories with at least eight members are tested using 399 random draws that preserve the category’s market-cap quintile counts. The lift is observed pairwise residual correlation minus the mean matched baseline. One-sided permutation p-values are corrected across tested categories using Benjamini–Hochberg.</p>
    <p>Real sector requires adjusted p ≤ 0.05 and lift ≥ 0.08. Label only indicates lift below 0.04 and adjusted p above 0.05. Other categories are mixed. A weak or uncertain result can reflect limited statistical power. Assets may belong to multiple categories. For taxonomy NMI only, we assign each labeled asset to its smallest tested category.</p>
    <h3>Limits</h3><p>The current universe omits delisted assets and assets without enough usable history. Features and clusters depend on the chosen window. Split-half comparisons refit the features and clusters on each half. Sensitivity compares the chosen partition against fits using raw returns or a cap-weighted factor. Historical co-movement can change and cannot establish causation or predict future returns.</p>
    <details><summary>Candidate fits <span>{v.candidates.length} partitions</span></summary><div className="candidate-list">{v.candidates.map(c=><p key={c.method+c.k}>{c.method} · {c.k} groups <b>{c.score.toFixed(3)}</b></p>)}</div></details>
  </section>;
}
