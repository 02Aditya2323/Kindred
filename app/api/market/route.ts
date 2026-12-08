import { randomUUID } from "node:crypto";
import type { Live, Receipt } from "../../lib/types";

type Quote = {symbol?:string; id?:number; percent_change_24h?:number};
const TTL=600_000;
const receipts:Receipt[]=[];
let validUntil=0;
let cache:Live|null=null;
let lastFailure="";
let inFlight:Promise<Live>|null=null;
const quantity=(value:unknown)=>typeof value==="number"&&Number.isFinite(value)?value:null;

async function call<T>(key:string, endpoint:string, params:Record<string,string>={}):Promise<T> {
  const started=performance.now();
  const url=new URL(endpoint,"https://pro-api.coinmarketcap.com");
  url.search=new URLSearchParams(params).toString();
  let code=0;
  let body:{data?:T;status?:{credit_count?:number;error_code?:number|string;timestamp?:string}}={};
  try {
    const response=await fetch(url,{headers:{"X-CMC_PRO_API_KEY":key},cache:"no-store",signal:AbortSignal.timeout(7000)});
    code=response.status;
    body=await response.json();
    if(!response.ok||Number(body.status?.error_code)||body.data===undefined) throw Error("CMC request failed");
    return body.data;
  } finally {
    const excerpt=endpoint==="/v1/key/info" ? {credit_count:body.status?.credit_count}:
      {status:body.status,data:Array.isArray(body.data)?body.data.slice(0,1):body.data};
    receipts.push({id:randomUUID(),endpoint,params,status:code,credits:body.status?.credit_count??null,
      time:body.status?.timestamp||new Date().toISOString(),latency:Math.round(performance.now()-started),
      excerpt:JSON.stringify(excerpt).replaceAll(key,"[redacted]").slice(0,3200)});
    if(receipts.length>40) receipts.shift();
  }
}

async function update(key:string):Promise<Live> {
  const info=await call<{plan?:{credit_limit_monthly?:number};usage?:{current_month?:{credits_left?:number}}}>(key,"/v1/key/info");
  const remaining=quantity(info.usage?.current_month?.credits_left);
  const total=quantity(info.plan?.credit_limit_monthly);
  if(remaining==null||total==null||remaining-5<total*.20) throw Error("Live refresh paused to preserve CMC credits.");
  const ledgerStart=receipts.at(-1)?.id;
  const listings=await call<{id:number;quote:Quote[]|Record<string,Quote>}[]>(key,"/v3/cryptocurrency/listings/latest",{limit:"500",convert:"USD"});
  const [global, fear, index]=await Promise.allSettled([
    call<{btc_dominance:number}>(key,"/v1/global-metrics/quotes/latest"),
    call<{value:number}>(key,"/v3/fear-and-greed/latest"),
    call<{value_24h_percentage_change:number}>(key,"/v3/index/cmc100-latest"),
  ]);
  const moves:Record<string,number>={};
  for(const asset of listings) {
    const quote=Array.isArray(asset.quote)?asset.quote.find(q=>q.id===2781||q.symbol==="USD"):asset.quote.USD;
    const change=quantity(quote?.percent_change_24h);
    if(change!==null) moves[asset.id]=change;
  }
  const charged=receipts.slice(receipts.findIndex(r=>r.id===ledgerStart)+1).reduce((sum,r)=>sum+(r.credits??0),0);
  return {
    asOf:new Date().toISOString(),moves,credits:Math.max(0,remaining-charged),receipts:[...receipts],
    fear:fear.status==="fulfilled"?quantity(fear.value.value):null,
    dominance:global.status==="fulfilled"?quantity(global.value.btc_dominance):null,
    indexMove:index.status==="fulfilled"?quantity(index.value.value_24h_percentage_change):null,
  };
}

export async function POST(request:Request) {
  const key=process.env.CMC_API_KEY;
  const origin=request.headers.get("origin");
  if(origin && origin!==new URL(request.url).origin) return Response.json({message:"Cross-origin refresh unavailable."},{status:403});
  if(!key) return Response.json({message:"Live data requires a server-side CMC API key.",receipts:[]},{status:503});
  if(!inFlight && Date.now()<validUntil) {
    return cache?Response.json(cache):Response.json({message:lastFailure,receipts},{status:503});
  }
  if(!inFlight) inFlight=update(key).then(result=>{
    cache=result;
    validUntil=Date.now()+TTL;
    return result;
  }).catch((error:unknown)=>{
    cache=null;
    validUntil=Date.now()+TTL;
    lastFailure=error instanceof Error&&error.message.startsWith("Live refresh paused")?
      error.message:"CMC refresh is temporarily unavailable. Showing the saved snapshot.";
    throw error;
  }).finally(()=>{inFlight=null;});
  try{
    return Response.json(await inFlight);
  }catch{
    return Response.json({message:lastFailure,receipts},{status:503});
  }
}
