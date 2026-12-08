export function effectiveRank(input:number[][]) {
  // Jacobi rotations diagonalize the small, symmetric weighted covariance.
  const matrix=input.map(row=>[...row]), size=matrix.length;
  if(!size) return 0;
  const scale=Math.max(...matrix.map((row,i)=>Math.abs(row[i])),1e-15);
  for(let step=0;step<size*size*40;step++) {
    let p=0,q=0,largest=0;
    for(let i=0;i<size;i++) for(let j=i+1;j<size;j++){
      const magnitude=Math.abs(matrix[i][j]);
      if(magnitude>largest){largest=magnitude;p=i;q=j;}
    }
    if(largest<scale*1e-10) break;
    const angle=Math.atan2(2*matrix[p][q],matrix[q][q]-matrix[p][p])/2;
    const c=Math.cos(angle),s=Math.sin(angle);
    const a=matrix[p][p],b=matrix[p][q],d=matrix[q][q];
    for(let i=0;i<size;i++) if(i!==p&&i!==q){
      const x=matrix[i][p],y=matrix[i][q];
      matrix[i][p]=matrix[p][i]=c*x-s*y;
      matrix[i][q]=matrix[q][i]=s*x+c*y;
    }
    matrix[p][p]=c*c*a-2*c*s*b+s*s*d;
    matrix[q][q]=s*s*a+2*c*s*b+c*c*d;
    matrix[p][q]=matrix[q][p]=0;
  }
  const values=matrix.map((row,i)=>Math.max(0,row[i]));
  const total=values.reduce((a,b)=>a+b,0);
  return total>0?Math.exp(-values.reduce((sum,value)=>{
    const share=value/total;
    return sum+(share>0?share*Math.log(share):0);
  },0)):0;
}

export type Holding = {id:number; weight:number};

/**
 * Exposure of a weighted basket: share per cluster, effective independent bets from the
 * residual covariance, and the most overlapping pairs. Weights are normalised; repeats are merged.
 */
export function analyse(panel:{points:{id:number;cluster:number}[];clusters:{id:number}[]},
  residual:number[][]|undefined, input:Holding[]) {
  const merged=new Map<number,number>();
  for(const h of input) if(h.id && h.weight>0) merged.set(h.id,(merged.get(h.id)||0)+h.weight);
  const total=[...merged.values()].reduce((a,b)=>a+b,0);
  const index=new Map(panel.points.map((p,i)=>[p.id,i]));
  const holdings=[...merged].filter(([id])=>index.has(id)).map(([id,w])=>({id,w:w/total,index:index.get(id)!}));
  const exposure=panel.clusters.map(cluster=>holdings.reduce((sum,h)=>sum+(panel.points[h.index].cluster===cluster.id?h.w:0),0));
  if(!residual) return {holdings,exposure,bets:null,pairs:[]};
  const covariance=holdings.map(a=>holdings.map(b=>{
    const x=residual[a.index], y=residual[b.index];
    let sum=0;
    for(let i=0;i<x.length;i++) sum+=x[i]*y[i];
    return sum/Math.max(1,x.length-1);
  }));
  const bets=holdings.length?effectiveRank(covariance.map((row,i)=>row.map((c,j)=>c*holdings[i].w*holdings[j].w))):null;
  const pairs=holdings.flatMap((a,i)=>holdings.slice(i+1).map((b,offset)=>{
    const j=i+offset+1, scale=Math.sqrt(covariance[i][i]*covariance[j][j]);
    return {a:a.id,b:b.id,corr:scale>0?covariance[i][j]/scale:0};
  })).sort((a,b)=>b.corr-a.corr);
  return {holdings,exposure,bets,pairs};
}
