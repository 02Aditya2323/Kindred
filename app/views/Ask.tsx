"use client";

import { ArrowRight } from "lucide-react";
import { FormEvent, useState } from "react";
import type { AskLink, AskReply } from "../lib/types";

type Turn = {query:string; reply?:AskReply; error?:string};
const PROMPTS=["Which categories really move together?","Is AI a real sector?","What behaves like SOL?",
  "How diversified is ETH, SOL, LINK, AVAX?","How stable are the clusters?"];

export default function Ask({days,openCategory,openCluster,select}:{days:number;openCategory:(name:string)=>void;
  openCluster:(id:number)=>void;select:(id:number)=>void}) {
  const [query,setQuery]=useState("");
  const [turns,setTurns]=useState<Turn[]>([]);
  const [busy,setBusy]=useState(false);
  async function ask(question:string) {
    if(!question.trim()||busy) return;
    const history=turns.filter(t=>t.reply).slice(-3).flatMap(t=>[{role:"user",content:t.query},{role:"assistant",content:t.reply!.answer}]);
    setTurns(prev=>[...prev,{query:question}]);setQuery("");setBusy(true);
    let turn:Turn={query:question};
    try{
      const response=await fetch("/api/ask",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question,days,history})});
      const body=await response.json();
      turn=response.ok?{query:question,reply:body}:{query:question,error:body.message||"The assistant is unavailable."};
    }catch{turn={query:question,error:"The assistant is unavailable."};}
    setTurns(prev=>[...prev.slice(0,-1),turn]);setBusy(false);
  }
  const open=(link:AskLink)=>link.kind==="coin"?select(link.id):link.kind==="category"?openCategory(link.name):openCluster(link.id);
  const label=(link:AskLink)=>link.kind==="category"?link.name:link.label;
  const submit=(event:FormEvent)=>{event.preventDefault();ask(query);};
  const mode=turns.findLast(t=>t.reply)?.reply;
  return <section className="surface ask"><div className="section-title"><h2>Ask the snapshot</h2>
    <span className="tag">{mode?(mode.mode==="llm"?`Tool-calling · ${mode.model}`:"Keyword mode"):`${days}D window`}</span></div>
    <div className="coin-top">{PROMPTS.map(q=><button key={q} className="tag" disabled={busy} onClick={()=>ask(q)}>{q}</button>)}</div>
    <div className="messages" aria-live="polite" aria-busy={busy}>{turns.map((turn,i)=><article key={i}>
      <b>{turn.query}</b>
      {turn.reply?<>
        <p>{turn.reply.answer}</p>
        <div className="coin-top">{turn.reply.tools.map((tool,j)=><span key={j} className="tag mono" title={JSON.stringify(tool.args)}>{tool.name}</span>)}
          {turn.reply.links.map((link,j)=><button key={"l"+j} className="text-btn" onClick={()=>open(link)}>{label(link)} <ArrowRight size={13}/></button>)}</div>
      </>:turn.error?<p className="muted">{turn.error}</p>:<p className="muted" role="status">Reading the snapshot…</p>}
    </article>)}</div>
    <form onSubmit={submit} className="ask-form"><input aria-label="Question" maxLength={500} placeholder="Ask about sectors, peers, baskets or stability" value={query} onChange={e=>setQuery(e.target.value)}/>
      <button className="action" disabled={!query.trim()||busy}>Ask <ArrowRight size={15}/></button></form>
  </section>;
}
