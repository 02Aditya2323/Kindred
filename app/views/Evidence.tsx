"use client";

import { FileCheck2, FlaskConical } from "lucide-react";
import { useState } from "react";
import type { Panel, Receipt, Snapshot } from "../lib/types";

const PURPOSE:Record<string,string> = {
  "/v1/key/info":"Plan and credits left (credit guard)",
  "/v3/cryptocurrency/listings/latest":"Universe: price, cap, volume, 24h move, tags",
  "/v5/cryptocurrency/ohlcv/historical":"365 daily closes per asset",
  "/v1/cryptocurrency/categories":"Category names and descriptions",
  "/v1/global-metrics/quotes/latest":"BTC dominance",
  "/v3/fear-and-greed/latest":"Fear & Greed",
  "/v3/index/cmc100-latest":"CMC100 24h move",
};
const curl=(r:Receipt)=>`curl -G 'https://pro-api.coinmarketcap.com${r.endpoint}' -H "X-CMC_PRO_API_KEY: $CMC_API_KEY"`+
  Object.entries(r.params).map(([k,v])=>` --data-urlencode '${k}=${v}'`).join("");
const pretty=(text:string)=>{try{return JSON.stringify(JSON.parse(text),null,2);}catch{return text;}};

export function Receipts({data,attempts}:{data:Snapshot;attempts:Receipt[]}) {
  const [filter,setFilter]=useState("");
  const receipts=[...attempts.map(r=>({...r,live:true})),...data.meta.receipts.map(r=>({...r,live:false}))];
  const credits=receipts.reduce((sum,r)=>sum+(r.credits??0),0);
  const byEndpoint=Object.entries(receipts.reduce<Record<string,{calls:number;credits:number;ok:number;latency:number[];live:number}>>((acc,r)=>{
    const e=acc[r.endpoint]??={calls:0,credits:0,ok:0,latency:[],live:0};
    e.calls++;e.credits+=r.credits??0;e.ok+=r.status===200?1:0;e.latency.push(r.latency);e.live+=r.live?1:0;return acc;},{}));
  const shown=receipts.filter(r=>!filter||r.endpoint===filter).slice(0,60);
  return <section className="surface evidence">
    <div className="section-title"><h2><FileCheck2 size={19}/> CoinMarketCap API receipts</h2><span className="tag">{receipts.length} requests · {credits.toLocaleString()} credits</span></div>
    {!receipts.length?<p className="notice"><FlaskConical size={16}/> No CMC calls are associated with the synthetic snapshot.</p>:<>
      <p className="muted">Every number in Kindred comes from these responses. The key is never stored. Press <b>Refresh live</b> in the sidebar to add live calls to the top.</p>
      <div className="table-scroll endpoint-table"><table><thead><tr><th>Endpoint</th><th>Used for</th><th>Calls</th><th>HTTP 200</th><th>Credits</th><th>Median</th></tr></thead>
        <tbody>{byEndpoint.map(([endpoint,e])=>{const l=[...e.latency].sort((a,b)=>a-b)[Math.floor(e.latency.length/2)];
          return <tr key={endpoint} className={filter===endpoint?"on":undefined} onClick={()=>setFilter(filter===endpoint?"":endpoint)}>
            <th scope="row"><code>{endpoint}</code>{e.live>0&&<span className="tag verdict real">live {e.live}</span>}</th><td>{PURPOSE[endpoint]??""}</td>
            <td>{e.calls}</td><td>{e.ok}/{e.calls}</td><td>{e.credits}</td><td>{l} ms</td></tr>;})}</tbody></table></div>
      <h3>{filter?<>Calls to <code>{filter}</code> <button className="text-btn" onClick={()=>setFilter("")}>show all</button></>:"Latest calls"}</h3>
      {shown.map(r=><details key={r.id}><summary>
        <code>{r.endpoint}</code>{r.live&&<span className="tag verdict real">live</span>}<span>{r.status} · {r.credits??"—"} credits · {r.latency} ms · <time>{r.time.slice(0,19).replace("T"," ")}</time></span></summary>
        <h4>Request</h4><pre>{curl(r)}</pre><h4>Response excerpt</h4><pre>{pretty(r.excerpt)}</pre></details>)}
      {receipts.length>shown.length&&!filter&&<p className="muted small">Showing 60 of {receipts.length}. Click an endpoint above to filter.</p>}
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
