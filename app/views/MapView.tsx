"use client";

import { Activity, ArrowUpRight, ChevronDown, CircleHelp, Layers3, List, Network, SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import AssetTable from "../components/AssetTable";
import Atlas, { shapes } from "../components/Atlas";
import CoinDrawer from "../components/CoinDrawer";
import { Stat, WindowPicker } from "../components/common";
import { money, percent, signed } from "../lib/format";
import { COLOR_MODES, type ColorMode, type ExplorerState } from "../lib/state";
import type { Coin, Panel, Point, Snapshot } from "../lib/types";

function Findings({panel,openCategory,openMethod,point,coins,onCoin}:{
  panel:Panel;openCategory:(name:string)=>void;openMethod:()=>void;
  point:Point|undefined;coins:Map<number,Coin>;onCoin:(id:number)=>void;
}) {
  const persistent=panel.categories.filter(category=>category.consistentWindows.length>1);
  const strongest=persistent.find(category=>category.verdict==="Real sector");
  const weakest=persistent.filter(category=>category.verdict==="Label only").at(-1);
  const top=strongest||panel.categories[0], bottom=weakest||panel.categories.at(-1);
  const cards=[
    top&&{title:strongest?"Persistent high cohesion":"Highest lift this window",value:top.name,description:`${signed(top.lift,3)} residual cohesion lift`,action:()=>openCategory(top.name),tone:"var(--lime)"},
    bottom&&{title:weakest?"Persistent weak cohesion":"Lowest lift this window",value:bottom.name,description:`${signed(bottom.lift,3)} lift · ${bottom.verdict}`,action:()=>openCategory(bottom.name),tone:"#f4b87d"},
    point&&{title:"Lowest peer overlap",value:coins.get(point.id)?.symbol||"—",description:`${percent(point.overlap)} of peers share a label`,action:()=>onCoin(point.id),tone:"#a5c7fb"},
    {title:"Cluster stability",value:panel.validation.stability.toFixed(2),description:"Mean adjusted Rand index",action:openMethod,tone:"#92dfc0"},
  ];
  return <section className="findings" aria-label="Computed findings"><div className="section-title">
    <h2><Activity size={18}/> Field notes</h2><span className="eyebrow">{panel.days}D WINDOW / COMPUTED FROM SNAPSHOT</span>
  </div><div className="finding-grid">{cards.map(card=>card&&<button className="finding" key={card.title} onClick={card.action}>
    <span className="eyebrow"><i style={{background:card.tone}}/>{card.title}<ArrowUpRight size={14}/></span>
    <b>{card.value}</b><small>{card.description}</small>
  </button>)}</div></section>;
}

export function filterPoints(panel:Panel, coins:Map<number,Coin>, state:ExplorerState) {
  const category=panel.categories.find(c=>c.name===state.category);
  const members=category?new Set(category.members):null;
  return panel.points.filter(p=>{
    const coin=coins.get(p.id)!;
    return (!members||members.has(p.id)) && (state.cluster===undefined||!panel.clusters[state.cluster]||p.cluster===state.cluster) &&
      (state.move==="all"||(coin.move!=null&&(state.move==="up"?coin.move>0:coin.move<0))) &&
      (state.size==="all"||(state.size==="large"&&coin.cap>=1e9)||(state.size==="mid"&&coin.cap>=1e8&&coin.cap<1e9)||(state.size==="small"&&coin.cap<1e8));
  });
}

export default function MapView({data,panel,coins,state,update,select,close,openCategory,selectWindow}:{
  data:Snapshot; panel:Panel; coins:Map<number,Coin>; state:ExplorerState; update:(patch:Partial<ExplorerState>)=>void;
  select:(id:number)=>void; close:()=>void; openCategory:(name:string)=>void; selectWindow:(days:number)=>void;
}) {
  const [hulls,setHulls]=useState(true);
  const [filters,setFilters]=useState(false);
  const [inspect,setInspect]=useState<number>();
  const point=panel.points.find(p=>p.id===state.coin);
  const filtered=filterPoints(panel,coins,state);
  const highlighted=filtered.length===panel.points.length?null:new Set(filtered.map(p=>p.id));
  const group=inspect===undefined?undefined:panel.clusters[inspect];
  const mismatch=panel.points.filter(p=>coins.get(p.id)?.categories.length)
    .slice().sort((a,b)=>a.overlap-b.overlap||a.confidence-b.confidence)[0];
  const clear=()=>update({category:"",cluster:undefined,size:"all",move:"all"});
  return <>
    <div className="workspace">
      <aside className={filters?"surface controls expanded":"surface controls"} aria-label="Map controls">
        <div className="section-title filter-head"><h2><SlidersHorizontal size={16}/> Map controls</h2>
          <button className="mobile-filters icon-btn" aria-label="Toggle map controls" aria-expanded={filters} onClick={()=>setFilters(v=>!v)}><ChevronDown size={16}/></button></div>
        <div className="control-body">
          <label className="eyebrow" htmlFor="color-mode">COLOR BY</label>
          <select id="color-mode" value={state.colour} onChange={e=>update({colour:e.target.value as ColorMode})}>{COLOR_MODES.map(name=><option key={name}>{name}</option>)}</select>
          <label className="eyebrow" htmlFor="category-filter">CATEGORY</label>
          <select id="category-filter" value={panel.categories.some(c=>c.name===state.category)?state.category:""} onChange={e=>update({category:e.target.value})}>
            <option value="">All categories</option>{panel.categories.map(c=><option key={c.name}>{c.name}</option>)}</select>
          <label className="eyebrow" htmlFor="market-cap">MARKET CAP</label>
          <select id="market-cap" value={state.size} onChange={e=>update({size:e.target.value as ExplorerState["size"]})}>
            <option value="all">All market caps</option><option value="large">$1B and above</option>
            <option value="mid">$100M to $1B</option><option value="small">Under $100M</option>
          </select>
          <label className="eyebrow" htmlFor="move-filter">24H MOVE</label>
          <select id="move-filter" value={state.move} onChange={e=>update({move:e.target.value as ExplorerState["move"]})}>
            <option value="all">Any move</option><option value="up">Up</option><option value="down">Down</option>
          </select>
          <div className="control-divider"/>
          <div className="legend-heading"><span className="eyebrow">BEHAVIORAL CLUSTERS</span><b>{panel.clusters.length}</b></div>
          {panel.clusters.map(g=><div className="legend-row" key={g.id}>
            <button aria-pressed={state.cluster===g.id} onClick={()=>{update({cluster:state.cluster===g.id?undefined:g.id});setInspect(g.id);}}>
              <i style={{color:g.color}}>{shapes[g.id]}</i><span>{g.name}</span><small>{g.size}</small>
            </button>
          </div>)}
          <button className="text-btn subtle" onClick={clear}>Reset filters</button>
        </div>
      </aside>
      <section className="surface map-panel" aria-label="Behavioral atlas">
        <div className="map-head">
          <div><h2><span className="pulse"/> {state.list?"Asset directory":"Market constellation"}</h2><p>{filtered.length} of {panel.points.length} assets <span>·</span> {panel.days}D window</p></div>
          <div className="map-tools">
            {!state.list&&<button className="overlay-toggle" aria-pressed={hulls} onClick={()=>setHulls(v=>!v)}><Layers3 size={15}/> Outlines</button>}
            <div className="view-toggle" aria-label="Atlas view">
              <button aria-pressed={!state.list} onClick={()=>update({list:false})}><Network size={14}/> Map</button>
              <button aria-pressed={state.list} onClick={()=>update({list:true})}><List size={14}/> List</button>
            </div>
          </div>
        </div>
        {state.list?<AssetTable points={filtered} coins={coins} panel={panel} select={select}/>:
          <Atlas panel={panel} coins={coins} selected={point} matches={highlighted} mode={state.colour} onSelect={select} showHulls={hulls}/>}
        <div className="map-foot"><span>Dot size ∝ market cap <i>·</i> Map distances are indicative</span><button className="text-btn subtle" onClick={()=>update({view:"method",coin:undefined})}><CircleHelp size={14}/> Read methodology</button></div>
      </section>
      {point&&coins.get(point.id)&&<CoinDrawer key={panel.days} point={point} coin={coins.get(point.id)!} cluster={panel.clusters[point.cluster]}
        coins={coins} panel={panel} source={data.meta.source} select={select} close={close}/>}
    </div>
    {group&&<section className="surface cluster-card"><div className="section-title"><h2 style={{color:group.color}}>{shapes[group.id]} {group.name}</h2>
      <button className="icon-btn" aria-label="Close cluster details" onClick={()=>setInspect(undefined)}><X size={16}/></button></div>
      <div className="stat-grid"><Stat label="Assets" value={group.size}/><Stat label="Median cap" value={money(group.cap)}/><Stat label="Median volatility" value={percent(group.volatility)}/>
        <Stat label="Median beta" value={group.beta.toFixed(2)}/><Stat label="Cohesion" value={group.cohesion?.toFixed(3)||"—"}/></div>
      {group.signature&&<p className="muted small">{group.signature.category} is {group.signature.ratio.toFixed(1)}× over-represented here ({percent(group.signature.share)} of members).</p>}
      <div className="coin-top">{group.members.map(member=><button className="tag" key={member} onClick={()=>select(member)}>{coins.get(member)?.symbol}</button>)}</div>
      <div className="coin-top">{Object.entries(group.categories).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]).slice(0,7).map(([name,n])=><button key={name} className="tag" onClick={()=>openCategory(name)}>{name} · {n}</button>)}</div>
    </section>}
    <Findings panel={panel} openCategory={openCategory} openMethod={()=>update({view:"method"})} point={mismatch} onCoin={select} coins={coins}/>
  </>;
}
