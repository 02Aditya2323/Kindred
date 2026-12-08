// Snapshot query tools. The same functions back the LLM tool calls in /api/ask and the
// keyword fallback, so every number in an answer comes from the snapshot, never from the model.
// Explicit .ts extensions let `node --test` load this module without a bundler.
import { panelFor } from "./data.ts";
import { percent, signed } from "./format.ts";
import { analyse } from "./portfolio.ts";
import type { AskLink, Coin, Panel, Snapshot } from "./types";

export type Context = {snapshot:Snapshot; days:number; residual?:(days:number)=>Promise<number[][]|undefined>};
type Args = Record<string, unknown>;
type Result = {data:unknown; links?:AskLink[]};

const text = (v:unknown) => typeof v==="string" ? v.trim() : typeof v==="number" ? String(v) : "";
const round = (n:number|null|undefined, d=3) => n==null ? null : Number(n.toFixed(d));

function windowOf(ctx:Context, value:unknown) {
  const days=Number(value);
  return ctx.snapshot.meta.windows.includes(days) ? days : ctx.days;
}

export function findCoins(snapshot:Snapshot, query:string, limit=6):Coin[] {
  const q=query.trim().toLowerCase().replace(/^\$/,"");
  if(!q) return [];
  const score=(c:Coin)=>c.symbol.toLowerCase()===q?0:c.name.toLowerCase()===q?1:
    c.symbol.toLowerCase().startsWith(q)?2:c.name.toLowerCase().startsWith(q)?3:
    `${c.symbol} ${c.name}`.toLowerCase().includes(q)?4:9;
  return snapshot.coins.map(c=>[score(c),c] as const).filter(([s])=>s<9)
    .sort((a,b)=>a[0]-b[0]||a[1].rank-b[1].rank).slice(0,limit).map(([,c])=>c);
}

export function resolveCoin(snapshot:Snapshot, value:unknown) {
  const id=Number(value);
  return snapshot.coins.find(c=>c.id===id&&Number.isInteger(id)) || findCoins(snapshot,text(value),1)[0];
}

const STOPWORDS=new Set(["what","which","like","does","behave","behaves","with","that","this","real","sector","sectors",
  "move","moves","together","most","least","about","have","from","into","much","many","there","their","they","than","then",
  "stable","clusters","cluster","portfolio","basket","hold","holding","diversified","overlap","category","categories","strongest","weakest"]);

const ALIASES:Record<string,string[]> = {ai:["ai & big data","artificial intelligence","ai agents"],
  meme:["memes"], memecoin:["memes"], rwa:["real world assets","real-world assets"], l1:["layer 1"], l2:["layer 2"],
  dex:["decentralized exchange"], nft:["nfts & collectibles","collectibles"], gaming:["gaming"], depin:["depin"]};

export function resolveCategory(panel:Panel, value:unknown) {
  const q=text(value).toLowerCase();
  if(!q) return undefined;
  const exact=panel.categories.find(c=>c.name.toLowerCase()===q);
  if(exact) return exact;
  const aliases=ALIASES[q.replace(/s$/,"")]||ALIASES[q]||[];
  return panel.categories.find(c=>aliases.some(a=>c.name.toLowerCase().startsWith(a)))
    || panel.categories.find(c=>c.name.toLowerCase().includes(q))
    || panel.categories.find(c=>q.includes(c.name.toLowerCase()));
}

function resolveCluster(panel:Panel, value:unknown) {
  const id=Number(value), q=text(value).toLowerCase();
  return panel.clusters.find(c=>c.id===id&&text(value)!=="") || panel.clusters.find(c=>c.name.toLowerCase().includes(q));
}

const symbol = (snapshot:Snapshot, id:number) => snapshot.coins.find(c=>c.id===id)?.symbol ?? String(id);

function categorySummary(panel:Panel, name:string) {
  const c=panel.categories.find(x=>x.name===name)!;
  return {name:c.name, kind:c.kind??"sector", members:c.size, verdict:c.verdict, cohesionLift:round(c.lift),
    observedCorrelation:round(c.observed), matchedBaseline:round(c.baseline), correctedP:round(c.q),
    matchedRange95:c.nullInterval.map(n=>round(n)), sameVerdictInWindows:c.consistentWindows,
    clustersHolding80pct:c.spread};
}

const tools:Record<string,{description:string; parameters:object; run:(ctx:Context,args:Args)=>Result|Promise<Result>}> = {
  find_asset: {
    description:"Find assets in the snapshot by symbol or name. Use before other tools when the user names an asset loosely.",
    parameters:{type:"object",properties:{query:{type:"string"}},required:["query"]},
    run:(ctx,args)=>({data:findCoins(ctx.snapshot,text(args.query)).map(c=>({id:c.id,symbol:c.symbol,name:c.name,rank:c.rank}))}),
  },
  asset_profile: {
    description:"Behavioral profile of one asset: its cluster, nearest behavioral peers, market beta, volatility, drawdown and CMC categories.",
    parameters:{type:"object",properties:{asset:{type:"string",description:"Symbol, name or CMC id"},window:{type:"number",description:"History window in days"}},required:["asset"]},
    run:(ctx,args)=>{
      const coin=resolveCoin(ctx.snapshot,args.asset);
      if(!coin) return {data:{error:`No asset matches "${text(args.asset)}"`}};
      const days=windowOf(ctx,args.window), panel=panelFor(ctx.snapshot,days);
      const point=panel.points.find(p=>p.id===coin.id);
      if(!point) return {data:{error:`${coin.symbol} is not in the analysed universe`}};
      const cluster=panel.clusters[point.cluster];
      return {data:{window:days, symbol:coin.symbol, name:coin.name, rank:coin.rank, marketCapUsd:coin.cap, move24hPct:coin.move,
        categories:coin.categories, cluster:cluster.name, beta:round(point.beta,2), annualVolatility:round(point.volatility,3),
        maxDrawdown:round(point.drawdown,3), peersInSameCluster:point.confidence, peersSharingACategory:point.overlap,
        peers:point.peers.slice(0,6).map(([id,similarity,correlation])=>({symbol:symbol(ctx.snapshot,id),similarity,residualCorrelation:correlation}))},
        links:[{kind:"coin",id:coin.id,label:coin.symbol},...point.peers.slice(0,3).map(([id])=>({kind:"coin" as const,id,label:symbol(ctx.snapshot,id)}))]};
    },
  },
  category_verdict: {
    description:"What a CMC category is (CoinMarketCap description, largest members) and its test result: residual co-movement lift over market-cap-matched random groups, corrected p-value and verdict (Real sector, Mixed, Label only).",
    parameters:{type:"object",properties:{category:{type:"string"},window:{type:"number"}},required:["category"]},
    run:(ctx,args)=>{
      const days=windowOf(ctx,args.window), panel=panelFor(ctx.snapshot,days), c=resolveCategory(panel,args.category);
      if(!c) return {data:{error:`No tested category matches "${text(args.category)}"`, tested:panel.categories.map(x=>x.name)}};
      const verdicts=Object.fromEntries(ctx.snapshot.meta.windows.map(d=>[`${d}d`,panelFor(ctx.snapshot,d).categories.find(x=>x.name===c.name)?.verdict??"not tested"]));
      const members=c.members.map(id=>ctx.snapshot.coins.find(x=>x.id===id)).filter((x):x is Coin=>!!x).sort((a,b)=>a.rank-b.rank).slice(0,6).map(x=>x.symbol);
      return {data:{window:days,...categorySummary(panel,c.name),description:ctx.snapshot.meta.categoryInfo?.[c.name]??null,largestMembers:members,verdictByWindow:verdicts}, links:[{kind:"category",name:c.name}]};
    },
  },
  rank_categories: {
    description:"List tested categories ordered by cohesion lift. Optional kind filter: sector, ecosystem (chains) or backer (investor portfolios).",
    parameters:{type:"object",properties:{order:{type:"string",enum:["strongest","weakest"]},kind:{type:"string",enum:["sector","ecosystem","backer"]},limit:{type:"number"},window:{type:"number"}}},
    run:(ctx,args)=>{
      const days=windowOf(ctx,args.window), panel=panelFor(ctx.snapshot,days);
      let list=panel.categories.filter(c=>!args.kind||(c.kind??"sector")===args.kind);
      if(args.order==="weakest") list=[...list].reverse();
      const top=list.slice(0,Math.min(12,Math.max(1,Number(args.limit)||6)));
      return {data:{window:days,tested:panel.categories.length,categories:top.map(c=>({name:c.name,kind:c.kind??"sector",lift:round(c.lift),correctedP:round(c.q),verdict:c.verdict,members:c.size}))},
        links:top.slice(0,3).map(c=>({kind:"category" as const,name:c.name}))};
    },
  },
  cluster_profile: {
    description:"Describe a behavioral cluster by id or name: size, defining traits, over-represented category, median beta and volatility, example members.",
    parameters:{type:"object",properties:{cluster:{type:"string"},window:{type:"number"}},required:["cluster"]},
    run:(ctx,args)=>{
      const days=windowOf(ctx,args.window), panel=panelFor(ctx.snapshot,days), c=resolveCluster(panel,args.cluster);
      if(!c) return {data:{error:"No such cluster", clusters:panel.clusters.map(x=>({id:x.id,name:x.name,size:x.size}))}};
      const categories=Object.entries(c.categories).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]).slice(0,5);
      return {data:{window:days,id:c.id,name:c.name,size:c.size,traits:c.traits,signatureCategory:c.signature,medianBeta:round(c.beta,2),
        medianVolatility:round(c.volatility,3),cohesion:round(c.cohesion),examples:c.members.map(id=>symbol(ctx.snapshot,id)),topCategories:categories},
        links:[{kind:"cluster",id:c.id,label:c.name}]};
    },
  },
  list_clusters: {
    description:"All behavioral clusters in a window with their names and sizes.",
    parameters:{type:"object",properties:{window:{type:"number"}}},
    run:(ctx,args)=>{
      const panel=panelFor(ctx.snapshot,windowOf(ctx,args.window));
      return {data:panel.clusters.map(c=>({id:c.id,name:c.name,size:c.size,signatureCategory:c.signature?.category??null}))};
    },
  },
  validation_summary: {
    description:"How trustworthy the clusters are in a window: resampling stability, split-half agreement, silhouette, sensitivity to the market factor and agreement with CMC taxonomy.",
    parameters:{type:"object",properties:{window:{type:"number"}}},
    run:(ctx,args)=>{
      const days=windowOf(ctx,args.window), v=panelFor(ctx.snapshot,days).validation;
      return {data:{window:days,method:v.method,clusters:v.k,stabilityARI:round(v.stability),splitHalfARI:round(v.splitHalf),silhouette:round(v.silhouette),
        rawReturnARI:round(v.sensitivity.raw),capFactorARI:round(v.sensitivity.cap),taxonomyNMI:round(v.taxonomyAgreement),marketCapNMI:round(v.sizeAgreement),randomNMI:round(v.randomAgreement)}};
    },
  },
  portfolio_overlap: {
    description:"For a basket of assets with weights, estimate effective independent bets from residual covariance, cluster exposure and the most overlapping pairs.",
    parameters:{type:"object",properties:{holdings:{type:"array",items:{type:"object",properties:{asset:{type:"string"},weight:{type:"number"}},required:["asset"]}},window:{type:"number"}},required:["holdings"]},
    run:async(ctx,args)=>{
      const days=windowOf(ctx,args.window), panel=panelFor(ctx.snapshot,days);
      const raw=Array.isArray(args.holdings)?args.holdings.slice(0,15):[];
      const unknown:string[]=[];
      const input=raw.map(h=>{
        const item=(h&&typeof h==="object"?h:{asset:h}) as Args;
        const coin=resolveCoin(ctx.snapshot,item.asset);
        if(!coin) unknown.push(text(item.asset));
        return {id:coin?.id??0,weight:Number(item.weight)>0?Number(item.weight):1};
      });
      const result=analyse(panel,await ctx.residual?.(days),input);
      return {data:{window:days,unknownAssets:unknown,holdings:result.holdings.map(h=>({symbol:symbol(ctx.snapshot,h.id),weight:round(h.w)})),
        effectiveIndependentBets:round(result.bets,2),clusterExposure:result.exposure.map((w,i)=>({cluster:panel.clusters[i].name,weight:round(w)})).filter(e=>e.weight),
        mostOverlappingPairs:result.pairs.slice(0,4).map(p=>({pair:`${symbol(ctx.snapshot,p.a)}/${symbol(ctx.snapshot,p.b)}`,residualCorrelation:round(p.corr)}))},
        links:result.holdings.slice(0,4).map(h=>({kind:"coin" as const,id:h.id,label:symbol(ctx.snapshot,h.id)}))};
    },
  },
};

export const toolSpecs = Object.entries(tools).map(([name,t])=>({type:"function" as const,function:{name,description:t.description,parameters:t.parameters}}));

export async function runTool(ctx:Context, name:string, args:Args) {
  const tool=tools[name];
  if(!tool) return {data:{error:`Unknown tool ${name}`},links:[]} as Result;
  try { return await tool.run(ctx,args??{}); }
  catch { return {data:{error:"Tool failed"},links:[]} as Result; }
}

/** Deterministic router used when no LLM is configured or the provider fails. */
export async function keywordAnswer(ctx:Context, question:string) {
  const q=question.toLowerCase(), terms=q.match(/[a-z0-9]+/g)||[];
  const panel=panelFor(ctx.snapshot,ctx.days);
  // Tickers count when written in capitals or with $, or when long enough not to be an English word.
  const tickers=(question.match(/\$?[A-Za-z0-9]+/g)||[]).filter(t=>t.startsWith("$")||!ALIASES[t.toLowerCase()]&&(t.length>=2&&t===t.toUpperCase()&&/[A-Z]/.test(t)||t.length>=4&&!STOPWORDS.has(t.toLowerCase())));
  const coins=[...new Map(tickers.map(t=>ctx.snapshot.coins.find(c=>c.symbol.toLowerCase()===t.replace(/^\$/,"").toLowerCase()))
    .filter((c):c is Coin=>!!c).map(c=>[c.id,c])).values()];
  const category=panel.categories.find(c=>q.includes(c.name.toLowerCase()))
    || terms.filter(t=>ALIASES[t]||ALIASES[t.replace(/s$/,"")]).map(t=>resolveCategory(panel,t)).find(Boolean);
  const trace=(name:string,args:Args)=>({name,args,ok:true});
  if(/\b(buy|sell|recommend|invest|profit|moon|pump)\b/.test(q))
    return {answer:"Kindred explains how assets have moved together in the past. It does not recommend trades.",tools:[],links:[]};
  if(coins.length>=2 && /(portfolio|basket|hold|diversif|overlap|together)/.test(q)) {
    const holdings=coins.map(c=>({asset:c.symbol,weight:1}));
    const {data,links}=await runTool(ctx,"portfolio_overlap",{holdings}) as {data:{effectiveIndependentBets:number|null;mostOverlappingPairs:{pair:string;residualCorrelation:number}[]};links:AskLink[]};
    const top=data.mostOverlappingPairs[0];
    return {answer:`An equal-weight basket of ${coins.map(c=>c.symbol).join(", ")} behaves like ${data.effectiveIndependentBets??"—"} independent bets over ${panel.days} days.${top?` The closest pair is ${top.pair} (residual correlation ${signed(top.residualCorrelation,2)}).`:""}`,
      tools:[trace("portfolio_overlap",{holdings})],links};
  }
  if(coins[0]) {
    const point=panel.points.find(p=>p.id===coins[0].id);
    if(point) {
      const {links}=await runTool(ctx,"asset_profile",{asset:coins[0].symbol});
      return {answer:`Over ${panel.days} days, ${coins[0].symbol} sits in the "${panel.clusters[point.cluster].name}" cluster. Its closest behavioral peers are ${point.peers.slice(0,4).map(([id,s])=>`${symbol(ctx.snapshot,id)} (${percent(s)})`).join(", ")}.`,
        tools:[trace("asset_profile",{asset:coins[0].symbol})],links:links??[]};
    }
  }
  if(category) {
    return {answer:`In the ${panel.days}-day window, ${category.name} (${category.size} assets) shows a cohesion lift of ${signed(category.lift,3)} over size-matched groups (corrected p = ${category.q.toFixed(3)}). Verdict: ${category.verdict.toLowerCase()}.`,
      tools:[trace("category_verdict",{category:category.name})],links:[{kind:"category" as const,name:category.name}]};
  }
  if(/(strongest|weakest|best|worst|rank|which categor|most|least)/.test(q)) {
    const weakest=/(weakest|worst|least|fake|label)/.test(q);
    const list=weakest?[...panel.categories].reverse():panel.categories;
    return {answer:`${weakest?"Weakest":"Strongest"} categories over ${panel.days} days: ${list.slice(0,4).map(c=>`${c.name} (${signed(c.lift,3)}, ${c.verdict.toLowerCase()})`).join(", ")}.`,
      tools:[trace("rank_categories",{order:weakest?"weakest":"strongest"})],links:list.slice(0,3).map(c=>({kind:"category" as const,name:c.name}))};
  }
  if(/(stab|valid|trust|reliable|cluster)/.test(q)) {
    const v=panel.validation;
    return {answer:`The ${panel.days}-day window has ${panel.clusters.length} clusters. Resampling agreement is ${v.stability.toFixed(2)} and split-half agreement is ${v.splitHalf.toFixed(2)} (adjusted Rand index, 1 = identical).`,
      tools:[trace("validation_summary",{})],links:[]};
  }
  return {answer:"Ask about a category (\"Is DeFi a real sector?\"), an asset (\"What behaves like SOL?\"), a basket (\"How diversified is SOL, JUP, BONK?\") or cluster stability.",tools:[],links:[]};
}
