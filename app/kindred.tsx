"use client";

import {
  Activity, ArrowDownUp, ArrowRight, ArrowUpRight, BookOpen, ChevronDown, CircleHelp, Crosshair,
  FlaskConical, Layers3, List, Network, RefreshCw, Search, SlidersHorizontal, X
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Atlas, {shapes} from "./atlas";
import { Category, Cluster, Coin, Live, loadSeries, money, Panel, percent, Point, Receipt, Series, signed, Snapshot } from "./model";
import { Portfolio, Ask, Method, Receipts } from "./research";

const tabs = ["Map","Labels vs Behavior","Portfolio X-ray","Ask","Receipts","Method"];
const tabKeys = ["map","labels","portfolio","ask","receipts","method"];
const modes = ["Cluster","CMC category","24h move","Market cap"];
function stat(label:string,value:React.ReactNode) {
  return <div className="stat"><span>{label}</span><b>{value}</b></div>;
}

function Chart({lines}:{lines:{name:string;values:number[];color:string}[]}) {
  const values=lines.flatMap(line=>line.values);
  const min=Math.min(...values,100), max=Math.max(...values,101);
  const y=(n:number)=>104-(n-min)/(max-min)*91;
  return <figure className="chart">
    <svg viewBox="0 0 320 116" role="img" aria-label="Normalised close chart, starting at 100">
      {[13,43,74,104].map(v=><line key={v} x1="3" x2="317" y1={v} y2={v} stroke="#2e332b"/>)}
      <line x1="3" x2="317" y1={y(100)} y2={y(100)} stroke="#50584a" strokeDasharray="3 4"/>
      {lines.map(({name,values,color})=><polyline key={name} fill="none" stroke={color} strokeWidth="1.7"
        points={values.map((n,i)=>`${3+i/Math.max(1,values.length-1)*314},${y(n)}`).join(" ")}/>)}
    </svg>
    <figcaption>{lines.map(l=><span key={l.name} style={{color:l.color}}>● {l.name}</span>)}</figcaption>
  </figure>;
}

function CoinDrawer({point,coin,cluster,coins,panel,source,select,close}:{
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
  const index=panel.points.findIndex(p=>p.id===coin.id);
  const clusterIndices=panel.points.flatMap((p,i)=>p.cluster===point.cluster?[i]:[]);
  const btcIndex=panel.points.findIndex(p=>coins.get(p.id)?.symbol==="BTC");
  const seriesLines=useMemo(()=>{
    if(!series || !series.series[index]) return [];
    const memberCount=clusterIndices.length;
    const median=series.series[index].map((_,i)=>{
      const values=clusterIndices.map(j=>series.series[j][i]).sort((a,b)=>a-b);
      return (values[Math.floor((memberCount-1)/2)]+values[Math.floor(memberCount/2)])/2;
    });
    return [{name:coin.symbol,values:series.series[index],color:"#d5fa76"},
      {name:"Cluster median",values:median,color:"#76cbe9"},
      ...(btcIndex>=0 && btcIndex!==index ? [{name:"BTC",values:series.series[btcIndex],color:"#f4ad69"}]:[])];
  },[series,index,clusterIndices,coin.symbol,btcIndex]);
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
    <div className="stat-grid">{stat("Market cap",money(coin.cap))}{stat("24h move",coin.move==null?"—":signed(coin.move)+"%")}
      {stat("Cluster agreement",percent(point.confidence))}{stat("Peer label overlap",percent(point.overlap))}
      {stat("Market beta",point.beta.toFixed(2))}{stat("Annualized vol.",percent(point.volatility))}</div>
    <h3>Normalised price</h3>
    {seriesLines.length ? <Chart lines={seriesLines}/>: <p className="muted" role="status">{failed?"Series unavailable":"Loading series…"}</p>}
    <h3>Behavioral peers</h3>
    <p className="muted small">Hybrid similarity and residual correlation</p>
    {point.peers.map(([id,sim,corr])=><button className="peer" key={id} onClick={()=>select(id)}>
      <b>{coins.get(id)?.symbol}</b><span>{coins.get(id)?.name}</span><small>{percent(sim)} / {signed(corr)}</small></button>)}
  </aside>;
}

const collator=new Intl.Collator("en",{numeric:true,sensitivity:"base"});
function AssetTable({points,coins,panel,select}:{points:Point[];coins:Map<number,Coin>;panel:Panel;select:(id:number)=>void}) {
  const [sort,setSort]=useState({index:0,descending:false});
  const headers=["Rank","Asset","Cluster","Market cap","24h move","Peer overlap"];
  const values=(p:Point)=>{
    const c=coins.get(p.id)!;
    return [c.rank,c.symbol,panel.clusters[p.cluster].name,c.cap,c.move??-Infinity,p.overlap];
  };
  const sorted=[...points].sort((a,b)=>{
    const x=values(a)[sort.index],y=values(b)[sort.index];
    return (sort.descending?-1:1)*(typeof x==="number"&&typeof y==="number"?(x===y?0:x-y):collator.compare(String(x),String(y)));
  });
  return <div className="table-scroll" role="region" tabIndex={0} aria-labelledby="asset-caption">
    <span className="sr-only" role="status">Sorted by {headers[sort.index]}, {sort.descending?"descending":"ascending"}.</span>
    <table><caption id="asset-caption" className="sr-only">Assets in the current map selection</caption>
      <thead><tr>{headers.map((header,index)=><th key={header} scope="col" aria-sort={sort.index===index?(sort.descending?"descending":"ascending"):undefined}>
        <button aria-description="Sortable" type="button" onClick={()=>setSort({index,descending:sort.index===index&&!sort.descending})}>
          {header}<ArrowDownUp size={11} aria-hidden="true"/></button>
      </th>)}</tr></thead>
      <tbody>{sorted.map(p=>{
        const coin=coins.get(p.id)!;
        return <tr key={p.id}><td>{coin.rank}</td><th scope="row"><button className="asset-link" onClick={()=>select(p.id)}>{coin.symbol}<small>{coin.name}</small></button></th>
          <td style={{color:panel.clusters[p.cluster].color}}>{shapes[p.cluster]} {panel.clusters[p.cluster].name}</td>
          <td>{money(coin.cap)}</td><td>{coin.move==null?"—":signed(coin.move)+"%"}</td><td>{percent(p.overlap)}</td></tr>;
      })}</tbody>
    </table>
    {!points.length&&<p className="notice">No assets match these filters.</p>}
  </div>;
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

function LabelView({panel,coins,category,setCategory,onCoin,openMap}:{panel:Panel;coins:Map<number,Coin>;category:Category|undefined;
  setCategory:(name:string)=>void;onCoin:(id:number)=>void;openMap:()=>void}) {
  const chosen=category||panel.categories[0];
  const maxLift=Math.max(.01,...panel.categories.map(cat=>Math.abs(cat.lift)));
  if(!chosen) return <p className="notice">No categories have enough observed members in this window.</p>;
  const group=new Set(chosen.members);
  const odd=panel.points.filter(p=>group.has(p.id)).sort((a,b)=>a.overlap-b.overlap||a.confidence-b.confidence);
  return <div className="labels-grid">
    <section className="surface category-rank"><div className="section-title"><h2>Category ranking</h2><span className="eyebrow">{panel.categories.length} TESTED</span></div>
      <p className="muted">Residual correlation lift over a market-cap-matched baseline.</p>
      {panel.categories.map(cat=><button aria-pressed={cat.name===chosen.name} className="category-row" key={cat.name} onClick={()=>setCategory(cat.name)}>
        <span><b>{cat.name}</b><small>{cat.size} assets · {cat.verdict}</small></span>
        <span className="bar"><i style={{width:`${Math.abs(cat.lift)/maxLift*100}%`}}/></span>
        <strong className="mono">{signed(cat.lift,3)}</strong>
      </button>)}
    </section>
    <section className="surface category-detail"><div className="section-title"><h2>{chosen.name}</h2><span className="tag">{chosen.verdict}</span></div>
      <div className="stat-grid">{stat("Cohesion lift",signed(chosen.lift,3))}{stat("Corrected p",chosen.q.toFixed(3))}
        {stat("Observed correlation",chosen.observed.toFixed(3))}{stat("Null z-score",chosen.z?.toFixed(2)??"—")}{stat("Matched baseline",chosen.baseline.toFixed(3))}</div>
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

export default function Kindred({source}:{source:"demo"|"cmc"}) {
  const [data,setData]=useState<Snapshot|null>(null);
  const [error,setError]=useState(false);
  const [live,setLive]=useState<Live|null>(null);
  const [liveMessage,setLiveMessage]=useState("");
  const [attemptReceipts,setAttemptReceipts]=useState<Receipt[]>([]);
  const [refreshing,setRefreshing]=useState(false);
  const [days,setDays]=useState(90);
  const [tab,setTab]=useState(0);
  const [id,setId]=useState<number>();
  const [cat,setCat]=useState("");
  const [cluster,setCluster]=useState<number>();
  const [inspect,setInspect]=useState<number>();
  const [query,setQuery]=useState("");
  const [searchOpen,setSearchOpen]=useState(false);
  const [mode,setMode]=useState(modes[0]);
  const [list,setList]=useState(false);
  const [hulls,setHulls]=useState(true);
  const [cap,setCap]=useState("all");
  const [movement,setMovement]=useState("all");
  const [filters,setFilters]=useState(false);
  const search=useRef<HTMLInputElement>(null);
  const focusOrigin=useRef<HTMLElement|null>(null);

  useEffect(()=>{
    let active=true;
    const readUrl=()=>{
      const params=new URLSearchParams(window.location.search);
      setDays(Number(params.get("window"))||90);
      setTab(Math.max(0,tabKeys.indexOf(params.get("view")||"map")));
      const coin=params.get("coin"), group=params.get("cluster"), colour=params.get("colour");
      setId(coin&&Number.isFinite(Number(coin))?Number(coin):undefined);
      setCluster(group!==null&&/^\d+$/.test(group)?Number(group):undefined);
      setCat(params.get("category")||"");
      setMode(modes.includes(colour||"")?colour!:modes[0]);
      setList(params.get("list")==="1");
      const size=params.get("size");
      setCap(size && ["large","mid","small"].includes(size) ? size : "all");
      const move=params.get("move");
      setMovement(move==="up"||move==="down"?move:"all");
    };
    readUrl();
    window.addEventListener("popstate",readUrl);
    fetch(`/data/${source}.json`).then(r=>{
      if(!r.ok) throw Error("Missing snapshot");
      return r.json() as Promise<Snapshot>;
    }).then(snapshot=>{if(active)setData(snapshot);}).catch(()=>{if(active)setError(true);});
    return ()=>{active=false;window.removeEventListener("popstate",readUrl);};
  },[source]);

  const close=()=>{
    setId(undefined);
    window.requestAnimationFrame(()=>{if(focusOrigin.current?.isConnected)focusOrigin.current.focus();});
  };
  useEffect(()=>{
    const shortcut=(event:KeyboardEvent)=>{
      if(event.key==="Escape"){setSearchOpen(false);close();}
      if(event.key==="/"&&!["INPUT","TEXTAREA","SELECT"].includes((event.target as HTMLElement)?.tagName)){
        event.preventDefault();search.current?.focus();
      }
    };
    window.addEventListener("keydown",shortcut);
    return ()=>window.removeEventListener("keydown",shortcut);
  },[]);
  useEffect(()=>{
    if(!data)return;
    const url=new URL(window.location.href);
    const state={view:tab?tabKeys[tab]:"",window:days===90?"":String(days),coin:id?.toString(),
      category:cat,cluster:cluster?.toString(),colour:mode===modes[0]?"":mode,list:list?"1":"",size:cap==="all"?"":cap,move:movement==="all"?"":movement};
    for(const [key,value] of Object.entries(state)) if(value) url.searchParams.set(key,value); else url.searchParams.delete(key);
    window.history.replaceState(null,"",url);
  },[data,tab,days,id,cat,cluster,mode,list,cap,movement]);

  const coins=useMemo(()=>new Map(data?.coins.map(coin=>[coin.id,live?{...coin,move:live.moves[coin.id]??coin.move}:coin])),[data,live]);
  if(error) return <main className="boot"><h1>Snapshot unavailable</h1><button className="action" onClick={()=>window.location.reload()}>Try again</button></main>;
  if(!data) return <main className="boot"><Network size={32}/><h1>Kindred</h1><p role="status">Loading the behavioral atlas…</p></main>;

  const panel=data.panels[days]||data.panels[data.meta.windows[0]];
  const demo=data.meta.source==="demo";
  const regime=live||data.meta.regime;
  const activeCategory=panel.categories.find(c=>c.name===cat);
  const point=panel.points.find(p=>p.id===id);
  const group=inspect===undefined?undefined:panel.clusters[inspect];
  const filtered=panel.points.filter(p=>{
    const coin=coins.get(p.id)!;
    return (!activeCategory||activeCategory.members.includes(p.id))&&(cluster===undefined||!panel.clusters[cluster]||p.cluster===cluster)&&
      (movement==="all"||(coin.move!=null&&(movement==="up"?coin.move>0:coin.move<0)))&&
      (cap==="all"||(cap==="large"&&coin.cap>=1e9)||(cap==="mid"&&coin.cap>=1e8&&coin.cap<1e9)||(cap==="small"&&coin.cap<1e8));
  });
  const highlighted=filtered.length===panel.points.length?null:new Set(filtered.map(p=>p.id));
  const searchResults=query.trim()? [...coins.values()].filter(c=>`${c.symbol} ${c.name}`.toLowerCase().includes(query.toLowerCase().trim())).slice(0,6):[];
  const mismatch=panel.points.filter(p=>coins.get(p.id)?.categories.length)
    .slice().sort((a,b)=>a.overlap-b.overlap||a.confidence-b.confidence)[0];

  const select=(coin:number)=>{
    if(!id) focusOrigin.current=document.activeElement as HTMLElement;
    setTab(0);setId(coin);setList(false);setSearchOpen(false);setQuery("");
  };
  const openCategory=(name:string)=>{setCat(name);setTab(1);setId(undefined);};
  const refresh=async()=>{
    setRefreshing(true);setLiveMessage("");
    try{
      const response=await fetch("/api/market",{method:"POST"});
      const result=await response.json();
      if(Array.isArray(result.receipts)) setAttemptReceipts(result.receipts);
      if(!response.ok) throw Error(result.message||"Live refresh unavailable");
      setLive(result);
    }catch(error){setLiveMessage(error instanceof Error?error.message:"Live refresh unavailable");}
    finally{setRefreshing(false);}
  };
  const selectWindow=(value:number)=>{setDays(value);setCluster(undefined);setInspect(undefined);};
  const clear=()=>{setCat("");setCluster(undefined);setCap("all");setMovement("all");};
  const support=(e:FormEvent)=>{e.preventDefault();if(searchResults[0])select(searchResults[0].id);};

  return <>
    <header className="masthead">
      <button className="brand" onClick={()=>{setTab(0);setId(undefined);clear();}}><span className="brand-icon"><Network size={20}/></span><span>kindred<small>MARKET STRUCTURE</small></span></button>
      <nav aria-label="Primary">{tabs.map((name,i)=><button key={name} aria-current={tab===i?"page":undefined} onClick={()=>{setTab(i);setId(undefined);}}>{name}</button>)}</nav>
      <div className="header-tools">
        <form className="search" onSubmit={support}><Search size={15}/>
          <input ref={search} type="search" aria-label="Search assets" placeholder="Find asset…" value={query}
            onFocus={()=>setSearchOpen(true)} onChange={e=>{setQuery(e.target.value);setSearchOpen(true);}}/>
          <kbd>/</kbd>
          {searchOpen&&query.trim()&&<div className="search-pop">
            {searchResults.length?searchResults.map(coin=><button key={coin.id} type="button" onClick={()=>select(coin.id)}><b>{coin.symbol}</b> <span>{coin.name}</span></button>):<span className="muted">No assets found</span>}
          </div>}
        </form>
        <span className="status-chip"><i/> {demo?"DEMO DATA":live?"LIVE OVERLAY":"SNAPSHOT"}</span>
      </div>
    </header>
    <div className="regime">
      <div><span>FEAR &amp; GREED</span><b>{regime?.fear??"—"}</b></div>
      <div><span>BTC DOMINANCE</span><b>{regime?.dominance==null?"—":regime.dominance.toFixed(1)+"%"}</b></div>
      <div><span>CMC100 24H</span><b>{regime?.indexMove==null?"—":signed(regime.indexMove)+"%"}</b></div>
      <div className="regime-right"><span>AS OF</span><b>{live?.asOf.slice(0,10)||data.meta.asOf} UTC</b>
        {live?.credits!=null&&<b>{live.credits.toLocaleString()} credits</b>}
        <button className="icon-btn" aria-label="Refresh CMC market data" title="Refresh CMC market data" onClick={refresh} disabled={refreshing||demo}><RefreshCw size={14}/></button>
      </div>
    </div>
    <main className="desk">
      <div className="intro">
        <div><div className="eyebrow section-label"><Crosshair size={14}/> {tab===0?"BEHAVIORAL RESEARCH":tab===1?"TAXONOMY RESEARCH":"KINDRED RESEARCH"}</div>
          <h1>{tab===0?"Behavioral Atlas":tabs[tab]}</h1>
          <p>{[
            "Explore which assets move together after removing the market factor.",
            "Measure which categories move together beyond what size alone explains.",
            "Measure overlap across a hypothetical allocation.",
            "Query the current window’s computed results.",
            "Inspect the CoinMarketCap requests behind the snapshot.",
            "Review how Kindred measures behavior and checks its results."
          ][tab]}</p>
        </div>
        <div className="intro-actions">
          {tab===0&&<div className="view-toggle" aria-label="Atlas view">
            <button aria-pressed={!list} onClick={()=>setList(false)}><Network size={15}/> Atlas</button>
            <button aria-pressed={list} onClick={()=>setList(true)}><List size={16}/> List</button>
          </div>}
          <button className="action" onClick={()=>setTab(tab===0?1:0)}>{tab===0?"Compare labels":"Open atlas"}<ArrowUpRight size={16}/></button>
        </div>
      </div>
      {demo ? <div className="source-note"><FlaskConical size={15}/><p><b>Simulation mode</b> · Prices, labels and findings are synthetic.</p></div>
        : liveMessage&&<div className="source-note" role="status"><FlaskConical size={15}/><p><b>Snapshot mode</b> · {liveMessage}</p></div>}
      {tab===0&&<>
        <div className="workspace">
          <aside className={filters?"surface controls expanded":"surface controls"} aria-label="Map controls">
            <div className="section-title filter-head"><h2><SlidersHorizontal size={16}/> Map controls</h2>
              <button className="mobile-filters icon-btn" aria-label="Toggle map controls" aria-expanded={filters} onClick={()=>setFilters(v=>!v)}><ChevronDown size={16}/></button></div>
            <div className="control-body">
              <label className="eyebrow">HISTORY WINDOW</label>
              <div className="segmented">{data.meta.windows.map(window=><button key={window} aria-pressed={panel.days===window} onClick={()=>selectWindow(window)}>{window}D</button>)}</div>
              <label className="eyebrow" htmlFor="color-mode">COLOR BY</label>
              <select id="color-mode" value={mode} onChange={e=>setMode(e.target.value)}>{modes.map(name=><option key={name}>{name}</option>)}</select>
              <label className="eyebrow" htmlFor="category-filter">CATEGORY</label>
              <select id="category-filter" value={activeCategory?.name||""} onChange={e=>setCat(e.target.value)}><option value="">All categories</option>{panel.categories.map(c=><option key={c.name}>{c.name}</option>)}</select>
              <label className="eyebrow" htmlFor="market-cap">MARKET CAP</label>
              <select id="market-cap" value={cap} onChange={e=>setCap(e.target.value)}>
                <option value="all">All market caps</option><option value="large">$1B and above</option>
                <option value="mid">$100M to $1B</option><option value="small">Under $100M</option>
              </select>
              <label className="eyebrow" htmlFor="move-filter">24H MOVE</label>
              <select id="move-filter" value={movement} onChange={e=>setMovement(e.target.value)}>
                <option value="all">Any move</option><option value="up">Up</option><option value="down">Down</option>
              </select>
              <div className="control-divider"/>
              <div className="legend-heading"><span className="eyebrow">BEHAVIORAL CLUSTERS</span><b>{panel.clusters.length}</b></div>
              {panel.clusters.map((g)=> <div className="legend-row" key={g.id}>
                <button aria-pressed={cluster===g.id} onClick={()=>{setCluster(cluster===g.id?undefined:g.id);setInspect(g.id);}}>
                  <i style={{color:g.color}}>{shapes[g.id]}</i><span>{g.name}</span><small>{g.size}</small>
                </button>
              </div>)}
              <button className="text-btn subtle" onClick={clear}>Reset filters</button>
            </div>
          </aside>
          <section className="surface map-panel" aria-label="Behavioral atlas">
            <div className="map-head">
              <div><h2><span className="pulse"/> {list?"Asset directory":"Market constellation"}</h2><p>{filtered.length} of {panel.points.length} assets <span>·</span> {panel.days}D window</p></div>
              {!list&&<button className="overlay-toggle" aria-pressed={hulls} onClick={()=>setHulls(v=>!v)}><Layers3 size={15}/> Cluster outlines</button>}
            </div>
            {list?<AssetTable points={filtered} coins={coins} panel={panel} select={select}/>:
              <Atlas panel={panel} coins={coins} selected={point} matches={highlighted} mode={mode} onSelect={select} showHulls={hulls}/>}
            <div className="map-foot"><span>Dot size ∝ market cap <i>·</i> Map distances are indicative</span><button className="text-btn subtle" onClick={()=>setTab(5)}><CircleHelp size={14}/> Read methodology</button></div>
          </section>
          {point&&coins.get(point.id)&&<CoinDrawer key={panel.days} point={point} coin={coins.get(point.id)!} cluster={panel.clusters[point.cluster]}
            coins={coins} panel={panel} source={data.meta.source} select={select} close={close}/>}
        </div>
        {group&&<section className="surface cluster-card"><div className="section-title"><h2 style={{color:group.color}}>{shapes[group.id]} {group.name}</h2>
          <button className="icon-btn" aria-label="Close cluster details" onClick={()=>setInspect(undefined)}><X size={16}/></button></div>
          <div className="stat-grid">{stat("Assets",group.size)}{stat("Median cap",money(group.cap))}{stat("Median volatility",percent(group.volatility))}
            {stat("Median beta",group.beta.toFixed(2))}{stat("Cohesion",group.cohesion?.toFixed(3)||"—")}</div>
          <div className="coin-top">{group.members.map(member=><button className="tag" key={member} onClick={()=>select(member)}>{coins.get(member)?.symbol}</button>)}</div>
          <div className="coin-top">{Object.entries(group.categories).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]).slice(0,7).map(([name,n])=><button key={name} className="tag" onClick={()=>openCategory(name)}>{name} · {n}</button>)}</div>
        </section>}
        <Findings panel={panel} openCategory={openCategory} openMethod={()=>setTab(5)} point={mismatch} onCoin={select} coins={coins}/>
      </>}
      {tab>0&&<div className="secondary-window"><span className="eyebrow">HISTORY WINDOW</span><div className="segmented">
        {data.meta.windows.map(window=><button key={window} aria-pressed={panel.days===window} onClick={()=>selectWindow(window)}>{window}D</button>)}
      </div></div>}
      {tab===1&&<LabelView panel={panel} coins={coins} category={activeCategory} setCategory={setCat} onCoin={select} openMap={()=>{setCat(activeCategory?.name||panel.categories[0]?.name||"");setCluster(undefined);setCap("all");setMovement("all");setTab(0);}}/>}
      {tab===2&&<Portfolio panel={panel} coins={coins} source={data.meta.source} select={select} key={panel.days}/>}
      {tab===3&&<Ask panel={panel} coins={coins} openCategory={openCategory} select={select}/>}
      {tab===4&&<Receipts data={data} attempts={attemptReceipts}/>}
      {tab===5&&<Method data={data} panel={panel}/>}
    </main>
    <footer><span><BookOpen size={14}/> Kindred Research</span><span>{demo?"Synthetic demonstration.":"Computed from CoinMarketCap data."} Historical analysis only. Not investment advice.</span></footer>
  </>;
}
