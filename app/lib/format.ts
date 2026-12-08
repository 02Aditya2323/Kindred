export const compact = new Intl.NumberFormat("en", {notation:"compact", maximumFractionDigits:1});
export const money = (n:number) => "$" + compact.format(n);
export const percent = (n:number) => (n*100).toFixed(1) + "%";
export const signed = (n:number, digits=2) => (n>0?"+":"") + n.toFixed(digits);
export const move = (n:number|null|undefined) => n==null ? "—" : signed(n)+"%";
