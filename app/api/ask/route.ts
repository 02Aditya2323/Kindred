import { keywordAnswer, runTool, toolSpecs, type Context } from "../../lib/query";
import { readResidual, readSnapshot } from "../../lib/server";
import type { AskLink, AskReply, ToolTrace } from "../../lib/types";

// OpenAI-compatible chat completions. Groq by default; any compatible provider works.
const BASE = (process.env.LLM_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/$/, "");
const MODELS = [...new Set([process.env.LLM_MODEL, "openai/gpt-oss-120b", "llama-3.3-70b-versatile", "openai/gpt-oss-20b"].filter(Boolean))] as string[];
const MAX_ROUNDS = 4;
let working:string|undefined;

type Message = {role:"system"|"user"|"assistant"|"tool"; content:string|null; tool_calls?:Call[]; tool_call_id?:string};
type Call = {id:string; type:"function"; function:{name:string; arguments:string}};

const SYSTEM = (days:number, windows:number[], source:string) => `You are Kindred's research assistant. Kindred measures which crypto assets move together after removing the market (BTC) factor, using ${source==="cmc"?"CoinMarketCap":"simulated"} daily data.
Rules:
- Use tools for every number. Never invent figures, assets or categories. If a tool returns an error, say what is missing.
- The current window is ${days} days. Other windows: ${windows.join(", ")}. Pass window only if the user asks for another one.
- "Cohesion lift" = how much more a category's members co-move than market-cap-matched random groups. Real sector = corrected p <= 0.05 and lift >= 0.08.
- "Effective independent bets" = how many uncorrelated positions a basket behaves like.
- Peers are ranked by similarity only. Do not claim a peer list is statistically significant.
- Answer in 2-4 short sentences of plain English, then stop. Mention the window. No tables, no markdown headings.
- This is historical analysis. Never recommend buying or selling, and never predict prices.`;

async function complete(messages:Message[]) {
  const key=process.env.LLM_API_KEY;
  if(!key) throw Error("no key");
  const order=working?[working,...MODELS.filter(m=>m!==working)]:MODELS;
  for(const model of order) {
    const response=await fetch(`${BASE}/chat/completions`,{method:"POST",signal:AbortSignal.timeout(20000),
      headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},
      body:JSON.stringify({model,messages,tools:toolSpecs,tool_choice:"auto",temperature:0.1,max_tokens:700})});
    // Try the next model on rate limits, missing models and provider errors.
    if(response.status===429||response.status===404||response.status>=500||response.status===400) continue;
    if(!response.ok) throw Error(`LLM HTTP ${response.status}`);
    const body=await response.json() as {choices?:{message:Message}[]};
    const message=body.choices?.[0]?.message;
    if(!message) continue;
    working=model;
    return {message,model};
  }
  throw Error("All models unavailable");
}

async function agent(ctx:Context, question:string, history:Message[]):Promise<AskReply> {
  const messages:Message[]=[{role:"system",content:SYSTEM(ctx.days,ctx.snapshot.meta.windows,ctx.snapshot.meta.source)},...history,{role:"user",content:question}];
  const tools:ToolTrace[]=[], links:AskLink[]=[];
  let model="";
  for(let round=0;round<MAX_ROUNDS;round++) {
    const result=await complete(messages);
    model=result.model;
    const calls=result.message.tool_calls||[];
    messages.push({role:"assistant",content:result.message.content??"",tool_calls:calls.length?calls:undefined});
    if(!calls.length) return {answer:(result.message.content||"").trim(),mode:"llm",model,tools,links:dedupe(links)};
    for(const call of calls.slice(0,4)) {
      let args:Record<string,unknown>={};
      try{args=JSON.parse(call.function.arguments||"{}");}catch{/* keep empty args */}
      const output=await runTool(ctx,call.function.name,args);
      const ok=!(output.data&&typeof output.data==="object"&&"error" in output.data);
      tools.push({name:call.function.name,args,ok});
      links.push(...(output.links||[]));
      messages.push({role:"tool",tool_call_id:call.id,content:JSON.stringify(output.data).slice(0,6000)});
    }
  }
  throw Error("Too many tool rounds");
}

function dedupe(links:AskLink[]) {
  const seen=new Set<string>();
  return links.filter(l=>{const k=JSON.stringify(l);if(seen.has(k))return false;seen.add(k);return true;}).slice(0,6);
}

export async function POST(request:Request) {
  const origin=request.headers.get("origin");
  if(origin&&origin!==new URL(request.url).origin) return Response.json({message:"Cross-origin requests are not allowed."},{status:403});
  let body:{question?:unknown;days?:unknown;history?:unknown};
  try{body=await request.json();}catch{return Response.json({message:"Invalid JSON"},{status:400});}
  const question=typeof body.question==="string"?body.question.trim().slice(0,500):"";
  if(!question) return Response.json({message:"Ask a question."},{status:400});
  const snapshot=await readSnapshot();
  const days=snapshot.meta.windows.includes(Number(body.days))?Number(body.days):Math.max(...snapshot.meta.windows);
  const ctx:Context={snapshot,days,residual:readResidual};
  // Keep only short plain-text turns from the client; tool messages never round-trip.
  const history=(Array.isArray(body.history)?body.history:[]).slice(-6).flatMap((m:unknown)=>{
    const item=m as {role?:unknown;content?:unknown};
    return (item.role==="user"||item.role==="assistant")&&typeof item.content==="string"?[{role:item.role,content:item.content.slice(0,800)} as Message]:[];
  });
  if(process.env.LLM_API_KEY) {
    try{
      const reply=await agent(ctx,question,history);
      if(reply.answer) return Response.json(reply);
    }catch{/* fall through to the deterministic router */}
  }
  const fallback=await keywordAnswer(ctx,question);
  return Response.json({...fallback,mode:"keyword"} satisfies AskReply);
}
