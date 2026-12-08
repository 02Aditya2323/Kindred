import { ArrowRight, ArrowUpRight, Compass, FileCheck2, Layers3, MessageSquareText, Network, PieChart, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import CountUp from "./components/CountUp";
import Story from "./landing/Story";
import { showcase, type VerdictRow } from "./lib/showcase";

const fmt = (n:number) => n.toLocaleString("en");
const lift = (n:number) => (n>0?"+":"")+n.toFixed(3);
const href = (category:string) => `/explore?view=labels&category=${encodeURIComponent(category)}`;

function VerdictList({rows,tone,max}:{rows:VerdictRow[];tone:"real"|"label";max:number}) {
  return <ol className={`verdict-list ${tone}`}>{rows.map(r=><li key={r.name}><Link href={href(r.name)}>
    <span className="verdict-name"><b>{r.name}</b><small>{r.examples}{r.size>3?` +${r.size-3} more`:""} · {r.windows} of 4 windows</small></span>
    <span className="verdict-bar"><i style={{width:`${Math.max(2,Math.abs(r.lift)/max*100)}%`}}/></span>
    <span className="verdict-num">{lift(r.lift)}</span>
  </Link></li>)}</ol>;
}

export default async function Landing() {
  const s = await showcase();
  const max = Math.max(...[...s.moveTogether,...s.justLabels].map(r=>Math.abs(r.lift)),.01);
  const cmc = s.source==="cmc";
  return <div className="landing">
    <header className="lnav">
      <Link href="/" className="lbrand"><span className="brand-icon"><Network size={18}/></span>kindred</Link>
      <nav aria-label="Sections"><a href="#verdicts">Findings</a><a href="#how">How it works</a><a href="#product">Product</a><a href="#proof">Proof</a></nav>
      <Link href="/explore" className="action">Open Kindred <ArrowRight size={15}/></Link>
    </header>

    <section className="hero">
      <div className="hero-glow" aria-hidden="true"/>
      <span className="pill"><Sparkles size={13}/> Built on {cmc?"CoinMarketCap":"simulated"} data · {s.assets} assets · {s.days} days</span>
      <h1>Crypto tags say what a coin <em>is</em>.<br/>Kindred shows how it <em>moves</em>.</h1>
      <p className="lede">We took every CoinMarketCap category, removed Bitcoin&apos;s pull, and tested it against chance. <b>{s.labelOnly} of {s.tested}</b> are just labels.</p>
      <div className="hero-cta">
        <Link href="/explore" className="action big">Explore the atlas <ArrowRight size={17}/></Link>
        <Link href="/explore?view=labels" className="ghost big">See every verdict</Link>
      </div>
      <div className="stage">
        <Story points={s.points} groups={s.groups} clusters={s.clusterNames} btc={s.btc}/>
      </div>
      <dl className="hero-stats">
        <div><dt>Assets mapped</dt><dd><CountUp value={s.assets}/></dd></div>
        <div><dt>Categories tested</dt><dd><CountUp value={s.tested}/></dd></div>
        <div><dt>Really move together</dt><dd className="ok"><CountUp value={s.real}/></dd></div>
        <div><dt>Just a label</dt><dd className="bad"><CountUp value={s.labelOnly}/></dd></div>
      </dl>
    </section>

    <div className="ticker" aria-label="Every verdict, scrolling">
      <div className="ticker-track">{[0,1].map(copy=><div key={copy} aria-hidden={copy===1}>
        {s.ticker.map(t=><Link key={t.name} href={href(t.name)} className={t.verdict==="Real sector"?"real":t.verdict==="Label only"?"label":"mixed"}>
          <i/>{t.name}<b>{lift(t.lift)}</b></Link>)}</div>)}</div>
    </div>

    <section className="band" id="verdicts">
      <div className="band-head"><span className="eyebrow">THE FINDING · {s.days}-DAY WINDOW · DATA TO {s.asOf}</span>
        <h2><em>{s.labelOnly} of {s.tested}</em> categories move like a random pick.</h2>
        <p>Lift is extra co-movement over size-matched random groups, after removing BTC. Zero means the label explains nothing.</p></div>
      <div className="verdict-grid">
        <article className="verdict-card real"><header><ShieldCheck size={18}/><div><h3>Labels that hold up</h3><small>Corrected p ≤ 0.05 and lift ≥ 0.08</small></div></header>
          <VerdictList rows={s.moveTogether} tone="real" max={max}/></article>
        <article className="verdict-card label"><header><Layers3 size={18}/><div><h3>Famous labels that do not</h3><small>No more co-movement than chance</small></div></header>
          <VerdictList rows={s.justLabels} tone="label" max={max}/></article>
      </div>
    </section>

    <section className="band" id="how">
      <div className="band-head"><span className="eyebrow">HOW IT WORKS</span><h2>Four steps from raw prices to a <em>verdict</em>.</h2></div>
      <ol className="steps">
        <li><span>01</span><h3>Pull</h3><p>{fmt(s.requests)} CoinMarketCap calls. Daily closes, listings, tags. {fmt(s.excluded)} stablecoins, thin or short-lived tokens dropped.</p></li>
        <li><span>02</span><h3>Remove the tide</h3><p>Most coins follow Bitcoin. Kindred subtracts that part, so what is left is each coin&apos;s own story.</p></li>
        <li><span>03</span><h3>Test against chance</h3><p>Each category is compared with 399 random groups of the same size mix. Then p-values are corrected for testing {s.tested} at once.</p></li>
        <li><span>04</span><h3>Verdict</h3><p>Real sector, Mixed or Label only. Repeated across {s.windows.length} windows: {s.windows.map(w=>w+"D").join(", ")}.</p></li>
      </ol>
    </section>

    <section className="band" id="product">
      <div className="band-head"><span className="eyebrow">THE PRODUCT</span><h2>One snapshot. <em>Four ways</em> to read it.</h2></div>
      <div className="features">
        <Link href="/explore" className="feature"><Compass size={20}/><h3>Behavioral atlas</h3><p>{s.assets} assets placed by how they move, not what they are called. {s.clusters} behavior groups, each named by its traits.</p><span>Open atlas <ArrowUpRight size={14}/></span></Link>
        <Link href="/explore?view=labels" className="feature"><Layers3 size={20}/><h3>Labels vs behavior</h3><p>Sectors, chain ecosystems and VC portfolios, all on one ranked board with the evidence for each.</p><span>Compare labels <ArrowUpRight size={14}/></span></Link>
        <Link href="/explore?view=portfolio" className="feature"><PieChart size={20}/><h3>Portfolio X-ray</h3><p>Pick holdings. See how many truly separate bets they make, and which pairs move as one.</p><span>X-ray a basket <ArrowUpRight size={14}/></span></Link>
        <Link href="/explore?view=ask" className="feature"><MessageSquareText size={20}/><h3>Ask in plain English</h3><p>An AI agent calls the snapshot&apos;s own tools. It reads numbers. It never makes them up.</p><span>Ask a question <ArrowUpRight size={14}/></span></Link>
      </div>
      <div className="ask-demo" aria-label="Sample answers computed from the snapshot">
        {s.examples.map(e=><article key={e.question}><b>{e.question}</b><p>{e.answer}</p>
          <div>{e.tools.map(t=><span key={t.name} className="tag mono">{t.name}</span>)}</div></article>)}
      </div>
    </section>

    <section className="band proof" id="proof">
      <div className="band-head"><span className="eyebrow">PROOF, NOT VIBES</span><h2>Every number has a <em>receipt</em>.</h2></div>
      <dl className="proof-grid">
        <div><dt>CMC requests logged</dt><dd><CountUp value={s.requests}/></dd><small>Endpoint, status, latency, credits</small></div>
        <div><dt>Credits spent</dt><dd><CountUp value={s.credits}/></dd><small>Guard keeps 20% of the plan</small></div>
        <div><dt>Cluster stability</dt><dd><CountUp value={s.stability} digits={2}/></dd><small>Resample agreement, {s.days}D</small></div>
        <div><dt>Random groups per test</dt><dd>399</dd><small>Matched on market-cap mix</small></div>
      </dl>
      <div className="endpoints"><span className="eyebrow">POWERED BY THE COINMARKETCAP API</span>
        <ul>{s.endpoints.map(e=><li key={e.path}><code>{e.path}</code><small>{e.calls} call{e.calls>1?"s":""} · {e.credits} cr</small></li>)}
          <li className="live"><code>/v1/key/info</code><small>live credit guard</small></li></ul></div>
      <div className="hero-cta"><Link href="/explore?view=receipts" className="ghost"><FileCheck2 size={15}/> Inspect receipts</Link><Link href="/explore?view=method" className="ghost">Read the method</Link></div>
    </section>

    <section className="closing">
      <h2>Stop trusting the tag.<br/><em>Check the tape.</em></h2>
      <Link href="/explore" className="action big">Open Kindred <ArrowRight size={17}/></Link>
    </section>
    <footer><span><Network size={14}/> Kindred</span><span>{cmc?`CoinMarketCap data to ${s.asOf}.`:"Synthetic demonstration."} Historical analysis only. Not investment advice.</span></footer>
  </div>;
}
