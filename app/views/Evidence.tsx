"use client";

import { FileCheck2, FlaskConical } from "lucide-react";
import type { Panel, Receipt, Snapshot } from "../lib/types";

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
