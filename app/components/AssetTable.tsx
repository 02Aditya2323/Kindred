"use client";

import { ArrowDownUp } from "lucide-react";
import { useState } from "react";
import { money, move, percent } from "../lib/format";
import type { Coin, Panel, Point } from "../lib/types";
import { shapes } from "./Atlas";

const collator=new Intl.Collator("en",{numeric:true,sensitivity:"base"});
const HEADERS=["Rank","Asset","Cluster","Market cap","24h move","Peer overlap"];

export default function AssetTable({points,coins,panel,select}:{points:Point[];coins:Map<number,Coin>;panel:Panel;select:(id:number)=>void}) {
  const [sort,setSort]=useState({index:0,descending:false});
  const values=(p:Point)=>{
    const c=coins.get(p.id)!;
    return [c.rank,c.symbol,panel.clusters[p.cluster].name,c.cap,c.move??-Infinity,p.overlap];
  };
  const sorted=[...points].sort((a,b)=>{
    const x=values(a)[sort.index],y=values(b)[sort.index];
    return (sort.descending?-1:1)*(typeof x==="number"&&typeof y==="number"?(x===y?0:x-y):collator.compare(String(x),String(y)));
  });
  return <div className="table-scroll" role="region" tabIndex={0} aria-labelledby="asset-caption">
    <span className="sr-only" role="status">Sorted by {HEADERS[sort.index]}, {sort.descending?"descending":"ascending"}.</span>
    <table><caption id="asset-caption" className="sr-only">Assets in the current map selection</caption>
      <thead><tr>{HEADERS.map((header,index)=><th key={header} scope="col" aria-sort={sort.index===index?(sort.descending?"descending":"ascending"):undefined}>
        <button aria-description="Sortable" type="button" onClick={()=>setSort({index,descending:sort.index===index&&!sort.descending})}>
          {header}<ArrowDownUp size={11} aria-hidden="true"/></button>
      </th>)}</tr></thead>
      <tbody>{sorted.map(p=>{
        const coin=coins.get(p.id)!;
        return <tr key={p.id}><td>{coin.rank}</td><th scope="row"><button className="asset-link" onClick={()=>select(p.id)}>{coin.symbol}<small>{coin.name}</small></button></th>
          <td style={{color:panel.clusters[p.cluster].color}}>{shapes[p.cluster]} {panel.clusters[p.cluster].name}</td>
          <td>{money(coin.cap)}</td><td>{move(coin.move)}</td><td>{percent(p.overlap)}</td></tr>;
      })}</tbody>
    </table>
    {!points.length&&<p className="notice">No assets match these filters.</p>}
  </div>;
}
