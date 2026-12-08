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
