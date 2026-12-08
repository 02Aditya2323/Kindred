"use client";
// Explorer state lives in the URL so every view is linkable and the back button works.
import { useCallback, useEffect, useState } from "react";

export const VIEWS = ["map","labels","portfolio","ask","receipts","method"] as const;
export const COLOR_MODES = ["Cluster","CMC category","24h move","Market cap"] as const;
export type View = typeof VIEWS[number];
export type ColorMode = typeof COLOR_MODES[number];
export type CapBand = "all"|"large"|"mid"|"small";
export type MoveFilter = "all"|"up"|"down";

export type ExplorerState = {view:View; days:number; coin?:number; category:string; cluster?:number;
  colour:ColorMode; list:boolean; size:CapBand; move:MoveFilter};

export const DEFAULT_DAYS = 360;
const DEFAULTS:ExplorerState = {view:"map",days:DEFAULT_DAYS,category:"",colour:"Cluster",list:false,size:"all",move:"all"};

export function parse(search:string):ExplorerState {
  const p=new URLSearchParams(search);
  const integer=(key:string)=>{const v=p.get(key);return v!==null&&/^\d+$/.test(v)?Number(v):undefined;};
  const pick=<T extends string>(value:string|null, options:readonly T[], fallback:T)=>options.includes(value as T)?value as T:fallback;
  return {
    view:pick(p.get("view"),VIEWS,"map"), days:integer("window")??DEFAULT_DAYS, coin:integer("coin"),
    category:p.get("category")||"", cluster:integer("cluster"), colour:pick(p.get("colour"),COLOR_MODES,"Cluster"),
    list:p.get("list")==="1", size:pick(p.get("size"),["all","large","mid","small"] as const,"all"),
    move:pick(p.get("move"),["all","up","down"] as const,"all"),
  };
}

export function serialize(state:ExplorerState, base:string) {
  const url=new URL(base);
  const values:Record<string,string|undefined>={view:state.view==="map"?undefined:state.view,
    window:state.days===DEFAULT_DAYS?undefined:String(state.days), coin:state.coin?.toString(), category:state.category||undefined,
    cluster:state.cluster?.toString(), colour:state.colour==="Cluster"?undefined:state.colour, list:state.list?"1":undefined,
    size:state.size==="all"?undefined:state.size, move:state.move==="all"?undefined:state.move};
  for(const [key,value] of Object.entries(values)) if(value) url.searchParams.set(key,value); else url.searchParams.delete(key);
  return url.toString();
}

export function useExplorerState() {
  const [state,setState]=useState<ExplorerState>(DEFAULTS);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    const read=()=>setState(parse(window.location.search));
    read();setReady(true);
    window.addEventListener("popstate",read);
    return ()=>window.removeEventListener("popstate",read);
  },[]);
  useEffect(()=>{
    if(!ready) return;
    const next=serialize(state,window.location.href);
    if(next!==window.location.href) window.history.replaceState(null,"",next);
  },[state,ready]);
  const update=useCallback((patch:Partial<ExplorerState>)=>setState(old=>({...old,...patch})),[]);
  return [state,update] as const;
}
