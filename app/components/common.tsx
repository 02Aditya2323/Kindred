import type { ReactNode } from "react";

export function Stat({label,value}:{label:string;value:ReactNode}) {
  return <div className="stat"><span>{label}</span><b>{value}</b></div>;
}

export function Chart({lines}:{lines:{name:string;values:number[];color:string}[]}) {
  const values=lines.flatMap(line=>line.values);
  const min=Math.min(...values,100), max=Math.max(...values,101);
  const y=(n:number)=>104-(n-min)/(max-min)*91;
  return <figure className="chart">
    <svg viewBox="0 0 320 116" role="img" aria-label="Normalised close chart, starting at 100">
      {[13,43,74,104].map(v=><line key={v} x1="3" x2="317" y1={v} y2={v} stroke="#1e232d"/>)}
      <line x1="3" x2="317" y1={y(100)} y2={y(100)} stroke="#3a4250" strokeDasharray="3 4"/>
      {lines.map(({name,values,color})=><polyline key={name} fill="none" stroke={color} strokeWidth="1.7"
        points={values.map((n,i)=>`${3+i/Math.max(1,values.length-1)*314},${y(n)}`).join(" ")}/>)}
    </svg>
    <figcaption>{lines.map(l=><span key={l.name} style={{color:l.color}}>● {l.name}</span>)}</figcaption>
  </figure>;
}

export function WindowPicker({windows,days,onChange}:{windows:number[];days:number;onChange:(days:number)=>void}) {
  return <div className="segmented">{windows.map(w=><button key={w} aria-pressed={days===w} onClick={()=>onChange(w)}>{w}D</button>)}</div>;
}
