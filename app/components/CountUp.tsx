"use client";
import { useEffect, useRef, useState } from "react";

/** Eases from the last shown value to `value`. Starts when scrolled into view. */
export default function CountUp({value,digits=0,ms=1100}:{value:number;digits?:number;ms?:number}) {
  const [shown,setShown]=useState(0);
  const from=useRef(0), node=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const el=node.current;
    if(!el) return;
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){setShown(value);return;}
    let raf=0, start=0;
    const tick=(now:number)=>{
      if(!start) start=now;
      const t=Math.min(1,(now-start)/ms), e=1-Math.pow(1-t,3);
      setShown(from.current+(value-from.current)*e);
      if(t<1) raf=requestAnimationFrame(tick); else from.current=value;
    };
    const io=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){io.disconnect();raf=requestAnimationFrame(tick);}});
    io.observe(el);
    return ()=>{io.disconnect();cancelAnimationFrame(raf);};
  },[value,ms]);
  return <span ref={node}>{shown.toLocaleString("en",{minimumFractionDigits:digits,maximumFractionDigits:digits})}</span>;
}
