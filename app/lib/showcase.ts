// Server-side facts for the landing page. Every number is read from the published snapshot.
import { panelFor } from "./data.ts";
import { keywordAnswer } from "./query.ts";
import { readResidual, readSeries, readSnapshot } from "./server.ts";
import type { Category } from "./types.ts";

export type HeroPoint = {x:number; y:number; color:string; r:number; label?:string;
  /** log10 of price rebased to 100, then of the BTC-adjusted path, sampled at STEPS points */
  raw:number[]; own:number[]};
const STEPS = 72;
const sample = (values:number[]) => Array.from({length:STEPS},(_,i)=>values[Math.round(i*(values.length-1)/(STEPS-1))]);
const r3 = (n:number) => Math.round(n*1000)/1000;
export type HeroGroup = {name:string; verdict:string; lift:number; members:number[]; examples:string};
export type VerdictRow = {name:string; kind:string; lift:number; q:number; size:number; windows:number; examples:string};

const row = (c:Category, ex:(c:Category)=>string):VerdictRow => ({name:c.name, kind:c.kind??"sector", lift:c.lift, q:c.q, size:c.size, windows:c.consistentWindows.length, examples:ex(c)});

export async function showcase() {
  const snapshot = await readSnapshot();
  const days = Math.max(...snapshot.meta.windows);
  const panel = panelFor(snapshot, days);
  const coins = new Map(snapshot.coins.map(c=>[c.id,c]));
  const index = new Map(panel.points.map((p,i)=>[p.id,i]));
  const series = await readSeries(days);
  const points:HeroPoint[] = panel.points.map((p,i)=>{
    const coin = coins.get(p.id)!;
    let level = 0;
    const own = [0, ...series.residual[i].map(v=>(level+=v)/Math.LN10)];
    return {x:p.x, y:p.y, color:panel.clusters[p.cluster].color,
      r:Math.max(1.4, Math.min(6, (Math.log10(Math.max(coin.cap,1))-6)*.9)), label:coin.rank<=8?coin.symbol:undefined,
      raw:sample(series.series[i].map(v=>Math.log10(Math.max(v,1e-6)/100))).map(r3), own:sample(own).map(r3)};
  });
  const btc = panel.points.findIndex(p=>coins.get(p.id)?.symbol==="BTC");
  // The best-known members, so a reader can tell what a category name means.
  const known = (c:Category, n=3) => c.members.map(id=>coins.get(id)).filter(x=>!!x).sort((a,b)=>a!.rank-b!.rank).slice(0,n).map(x=>x!.symbol).join(", ");
  const sectors = panel.categories.filter(c=>(c.kind??"sector")==="sector");
  const real = panel.categories.filter(c=>c.verdict==="Real sector");
  const label = panel.categories.filter(c=>c.verdict==="Label only");
  // Hero cycles between labels that hold up and well-known labels that do not.
  const famous = ["AI & Big Data","DeFi","Layer 1","DePIN","Real World Assets Protocols","Ethereum Ecosystem"];
  const strong = sectors.filter(c=>c.verdict==="Real sector").slice(0,3);
  const weak = famous.map(n=>panel.categories.find(c=>c.name===n&&c.verdict==="Label only")).filter((c):c is Category=>!!c).slice(0,3);
  const groups:HeroGroup[] = strong.flatMap((c,i)=>[c, weak[i]]).filter((c):c is Category=>!!c).map(c=>({
    name:c.name, verdict:c.verdict, lift:c.lift, examples:known(c,4), members:c.members.map(id=>index.get(id)).filter((i):i is number=>i!==undefined)}));
  const ctx = {snapshot, days, residual:readResidual};
  const basket = ["ETH","SOL","LINK","AVAX"].filter(s=>snapshot.coins.some(c=>c.symbol===s));
  const examples = await Promise.all([
    `Is ${weak[0]?.name ?? "DeFi"} a real sector?`,
    `How diversified is ${basket.join(", ")}?`,
    "What behaves like DOGE?",
  ].map(async q=>({question:q, ...(await keywordAnswer(ctx,q))})));
  const credits = snapshot.meta.receipts.reduce((s,r)=>s+(r.credits??0),0);
  const endpoints = Object.entries(snapshot.meta.receipts.reduce<Record<string,{calls:number;credits:number}>>((acc,r)=>{
    const e = acc[r.endpoint] ??= {calls:0, credits:0}; e.calls++; e.credits += r.credits??0; return acc;}, {}))
    .map(([path,e])=>({path,...e})).sort((a,b)=>b.calls-a.calls);
  const excluded = Object.values(snapshot.meta.exclusions??{}).reduce((a,b)=>a+b,0);
  return {
    source:snapshot.meta.source, asOf:snapshot.meta.asOf, days, windows:snapshot.meta.windows,
    assets:snapshot.coins.length, excluded, tested:panel.categories.length, real:real.length, labelOnly:label.length,
    mixed:panel.categories.length-real.length-label.length, clusters:panel.clusters.length,
    stability:panel.validation.stability, requests:snapshot.meta.receipts.length, credits, endpoints,
    points, groups, btc, clusterNames:panel.clusters.map(c=>({name:c.name,color:c.color,size:c.size})),
    ticker:panel.categories.map(c=>({name:c.name,verdict:c.verdict,lift:c.lift})),
    moveTogether:sectors.filter(c=>c.verdict==="Real sector").slice(0,6).map(c=>row(c,known)),
    justLabels:famous.map(n=>panel.categories.find(c=>c.name===n)).filter((c):c is Category=>!!c).map(c=>row(c,known)),
    examples,
  };
}
export type Showcase = Awaited<ReturnType<typeof showcase>>;
