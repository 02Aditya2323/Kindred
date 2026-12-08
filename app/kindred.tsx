"use client";

import { BookOpen, Compass, FileCheck2, FlaskConical, Layers3, MessageSquareText, Network, PieChart, RefreshCw, Ruler, Search } from "lucide-react";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { WindowPicker } from "./components/common";
import { loadSnapshot, panelFor } from "./lib/data";
import { signed } from "./lib/format";
import { findCoins } from "./lib/query";
import { useExplorerState, VIEWS, type View } from "./lib/state";
import type { Live, Receipt, Snapshot } from "./lib/types";
import Ask from "./views/Ask";
import { Method, Receipts } from "./views/Evidence";
import Labels from "./views/Labels";
import MapView from "./views/MapView";
import Portfolio from "./views/Portfolio";

const TITLES:Record<View,[string,string]> = {
  map:["Behavioral Atlas","Explore which assets move together after removing the market factor."],
  labels:["Labels vs Behavior","Measure which categories move together beyond what size alone explains."],
  portfolio:["Portfolio X-ray","Measure overlap across a hypothetical allocation."],
  ask:["Ask","Ask questions in plain English. Every number comes from a snapshot tool call."],
  receipts:["Receipts","Inspect the CoinMarketCap requests behind the snapshot."],
  method:["Method","Review how Kindred measures behavior and checks its results."],
};
const TAB_NAMES:Record<View,string> = {map:"Atlas",labels:"Labels vs Behavior",portfolio:"Portfolio X-ray",ask:"Ask Kindred",receipts:"Receipts",method:"Method"};
const ICONS:Record<View,typeof Compass> = {map:Compass,labels:Layers3,portfolio:PieChart,ask:MessageSquareText,receipts:FileCheck2,method:Ruler};
const EYEBROWS:Record<View,string> = {map:"BEHAVIOR",labels:"TAXONOMY TEST",portfolio:"DIVERSIFICATION",ask:"AI ANALYST",receipts:"EVIDENCE",method:"METHOD"};

function useLive() {
  const [live,setLive]=useState<Live|null>(null);
  const [message,setMessage]=useState("");
  const [receipts,setReceipts]=useState<Receipt[]>([]);
  const [busy,setBusy]=useState(false);
  const refresh=async()=>{
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/api/market",{method:"POST"});
      const result=await response.json();
      if(Array.isArray(result.receipts)) setReceipts(result.receipts);
      if(!response.ok) throw Error(result.message||"Live refresh unavailable");
      setLive(result);
    }catch(error){setMessage(error instanceof Error?error.message:"Live refresh unavailable");}
    finally{setBusy(false);}
  };
  return {live,message,receipts,busy,refresh};
}

export default function Kindred({source}:{source:"demo"|"cmc"}) {
  const [data,setData]=useState<Snapshot|null>(null);
  const [error,setError]=useState(false);
  const [state,update]=useExplorerState();
  const [query,setQuery]=useState("");
  const [searchOpen,setSearchOpen]=useState(false);
  const market=useLive();
  const search=useRef<HTMLInputElement>(null);
  const focusOrigin=useRef<HTMLElement|null>(null);

  useEffect(()=>{
    let active=true;
    loadSnapshot(source).then(s=>{if(active)setData(s);},()=>{if(active)setError(true);});
    return ()=>{active=false;};
  },[source]);

  useEffect(()=>{
    const shortcut=(event:KeyboardEvent)=>{
      if(event.key==="Escape"){setSearchOpen(false);update({coin:undefined});}
      if(event.key==="/"&&!["INPUT","TEXTAREA","SELECT"].includes((event.target as HTMLElement)?.tagName)){
        event.preventDefault();search.current?.focus();
      }
    };
    window.addEventListener("keydown",shortcut);
    return ()=>window.removeEventListener("keydown",shortcut);
  },[update]);

  const coins=useMemo(()=>new Map(data?.coins.map(coin=>[coin.id,market.live?{...coin,move:market.live.moves[coin.id]??coin.move}:coin])),[data,market.live]);
  if(error) return <main className="boot"><h1>Snapshot unavailable</h1><button className="action" onClick={()=>window.location.reload()}>Try again</button></main>;
  if(!data) return <main className="boot"><Network size={32}/><h1>Kindred</h1><p role="status">Loading the behavioral atlas…</p></main>;

  const panel=panelFor(data,state.days);
  const demo=data.meta.source==="demo";
  const regime=market.live||data.meta.regime;
  const activeCategory=panel.categories.find(c=>c.name===state.category);
  const searchResults=findCoins(data,query);

  const select=(coin:number)=>{
    if(!state.coin) focusOrigin.current=document.activeElement as HTMLElement;
    update({view:"map",coin,list:false});setSearchOpen(false);setQuery("");
  };
  const close=()=>{
    update({coin:undefined});
    window.requestAnimationFrame(()=>{if(focusOrigin.current?.isConnected)focusOrigin.current.focus();});
  };
  const openCategory=(name:string)=>update({category:name,view:"labels",coin:undefined});
  const openCluster=(id:number)=>update({view:"map",cluster:id,coin:undefined,list:false});
  const selectWindow=(days:number)=>update({days,cluster:undefined});
  const submitSearch=(e:FormEvent)=>{e.preventDefault();if(searchResults[0])select(searchResults[0].id);};
  const [title,subtitle]=TITLES[state.view];

  return <div className="shell">
    <aside className="sidebar" aria-label="Kindred">
      <Link href="/" className="brand"><span className="brand-icon"><Network size={18}/></span><span>kindred<small>MARKET STRUCTURE</small></span></Link>
      <nav aria-label="Primary">{VIEWS.map(view=>{const Icon=ICONS[view];return <button key={view} aria-current={state.view===view?"page":undefined} onClick={()=>update({view,coin:undefined})}><Icon size={16}/><span>{TAB_NAMES[view]}</span></button>;})}</nav>
      <div className="regime-card" aria-label="Market context">
        <span className="eyebrow">MARKET CONTEXT</span>
        <div><span>Fear &amp; Greed</span><b>{regime?.fear??"—"}</b></div>
        <div><span>BTC dominance</span><b>{regime?.dominance==null?"—":regime.dominance.toFixed(1)+"%"}</b></div>
        <div><span>CMC100 24h</span><b className={(regime?.indexMove??0)<0?"neg":"pos"}>{regime?.indexMove==null?"—":signed(regime.indexMove)+"%"}</b></div>
        <button className="ghost small" onClick={market.refresh} disabled={market.busy||demo}><RefreshCw size={13} className={market.busy?"spin":undefined}/> {market.live?`Live · ${new Date(market.live.asOf).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}`:"Refresh live"}</button>
        {market.live?.credits!=null&&<small className="muted">{market.live.credits.toLocaleString()} CMC credits left</small>}
      </div>
    </aside>
    <div className="main">
      <header className="topbar">
        <div className="page-title"><span className="eyebrow">{EYEBROWS[state.view]}</span><h1>{title}</h1><p>{subtitle}</p></div>
        <div className="header-tools">
          <WindowPicker windows={data.meta.windows} days={panel.days} onChange={selectWindow}/>
          <form className="search" onSubmit={submitSearch}><Search size={15}/>
            <input ref={search} type="search" aria-label="Search assets" placeholder="Find an asset" value={query}
              onFocus={()=>setSearchOpen(true)} onBlur={()=>window.setTimeout(()=>setSearchOpen(false),150)} onChange={e=>{setQuery(e.target.value);setSearchOpen(true);}}/>
            <kbd>/</kbd>
            {searchOpen&&query.trim()&&<div className="search-pop">
              {searchResults.length?searchResults.map(coin=><button key={coin.id} type="button" onClick={()=>select(coin.id)}><b>{coin.symbol}</b> <span>{coin.name}</span></button>):<span className="muted">No assets found</span>}
            </div>}
          </form>
          <span className={demo?"status-chip demo":"status-chip"}><i/> {demo?"DEMO DATA":market.live?"LIVE":"CMC · "+data.meta.asOf}</span>
        </div>
      </header>
      <main className="desk">
        {demo ? <div className="source-note"><FlaskConical size={15}/><p><b>Simulation mode</b> · Prices, labels and findings are synthetic.</p></div>
          : market.message&&<div className="source-note" role="status"><FlaskConical size={15}/><p><b>Snapshot mode</b> · {market.message}</p></div>}
        {panel.validation.stability<0.6&&(state.view==="map"||state.view==="portfolio")&&<div className="source-note warn" role="note"><FlaskConical size={15}/><p><b>{panel.days}-day clusters are less stable</b> · resample agreement {panel.validation.stability.toFixed(2)}. Category verdicts and peers stay reliable. The 360-day view is the steadiest.</p></div>}
        {state.view==="map"&&<MapView data={data} panel={panel} coins={coins} state={state} update={update} select={select}
          close={close} openCategory={openCategory} selectWindow={selectWindow}/>}
        {state.view==="labels"&&<Labels panel={panel} coins={coins} info={data.meta.categoryInfo} category={activeCategory} setCategory={name=>update({category:name})} onCoin={select}
          openMap={()=>update({category:activeCategory?.name||panel.categories[0]?.name||"",cluster:undefined,size:"all",move:"all",view:"map"})}/>}
        {state.view==="portfolio"&&<Portfolio key={panel.days} panel={panel} coins={coins} source={data.meta.source} select={select}/>}
        {state.view==="ask"&&<Ask days={panel.days} openCategory={openCategory} openCluster={openCluster} select={select}/>}
        {state.view==="receipts"&&<Receipts data={data} attempts={market.receipts}/>}
        {state.view==="method"&&<Method data={data} panel={panel}/>}
      </main>
      <footer><span><BookOpen size={14}/> Kindred</span><span>{demo?"Synthetic demonstration.":`CoinMarketCap data to ${data.meta.asOf}.`} Historical analysis only. Not investment advice.</span></footer>
    </div>
  </div>;
}
