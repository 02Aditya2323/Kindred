// Snapshot contract, schema 2. The Python pipeline (pipeline/build.py) writes these shapes.
// Adding an optional field is safe. Renaming or removing one needs a schema bump in pipeline/config.py.

export type Coin = {id:number; name:string; symbol:string; slug?:string; rank:number; cap:number; price:number;
  move:number|null; move7d?:number|null; volume:number; categories:string[]; flags?:string[]};

/** [peer id, hybrid similarity 0-1, residual correlation -1..1] */
export type Peer = [number, number, number];

export type Point = {id:number; cluster:number; x:number; y:number; confidence:number;
  overlap:number; beta:number; volatility:number; drawdown:number; peers:Peer[]};

export type Trait = {feature:string; z:number};

export type Cluster = {id:number; name:string; size:number; color:string; x:number; y:number;
  cap:number; volatility:number; beta:number; cohesion:number|null; members:number[];
  categories:Record<string,number>; traits?:Trait[];
  signature?:{category:string; ratio:number; share:number}|null};

export type CategoryKind = "sector"|"ecosystem"|"backer";
export type Verdict = "Real sector"|"Mixed"|"Label only";

export type Category = {name:string; kind?:CategoryKind; size:number; lift:number; observed:number; baseline:number;
  q:number; p:number; z:number|null; nullInterval:[number,number]; consistentWindows:number[]; spread:number;
  verdict:Verdict; mix:number[]; members:number[]};

export type Receipt = {id:string; endpoint:string; status:number; credits:number|null; time:string;
  latency:number; excerpt:string; params:Record<string,string|number>};

export type Validation = {method:string; k?:number; stability:number; splitHalf:number; silhouette:number;
  sizeAgreement:number; randomAgreement:number; taxonomyAgreement:number|null;
  sensitivity:{raw:number; cap:number}; candidates:{method:string; k:number; score:number}[]};

export type Panel = {days:number; points:Point[]; clusters:Cluster[]; categories:Category[]; validation:Validation};

export type Regime = {fear:number|null; dominance:number|null; indexMove:number|null};

export type Snapshot = {coins:Coin[]; panels:Record<number,Panel>; meta:{source:"demo"|"cmc"; schema?:number;
  windows:number[]; asOf:string; generatedAt?:string; seed:number; factor:string; receipts:Receipt[];
  exclusions?:Record<string,number>; categoryKinds?:Record<string,CategoryKind>; categoryInfo?:Record<string,string>; regime?:Regime}};

/** Per-window series file: residual daily log returns and closes rebased to 100, both in point order. */
export type Series = {series:number[][]; residual:number[][]};

export type Live = Regime & {asOf:string; moves:Record<string,number>; credits:number|null; receipts:Receipt[]};

export type ToolTrace = {name:string; args:Record<string,unknown>; ok:boolean};
export type AskLink = {kind:"coin"; id:number; label:string}|{kind:"category"; name:string}|{kind:"cluster"; id:number; label:string};
export type AskReply = {answer:string; mode:"llm"|"keyword"; model?:string; tools:ToolTrace[]; links:AskLink[]};
