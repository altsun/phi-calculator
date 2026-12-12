const abs = n => n < 0n ? -n : n;
const gcd = (a,b) => b ? gcd(b,a%b) : abs(a);
const bounded = n => {
  if (abs(n).toString().length > 256) throw Error("Kết quả chính xác quá lớn.");
  return n;
};
export class Q {
  constructor(n,d=1n) {
    if (!d) throw Error("Không thể chia cho 0.");
    const g=gcd(n,d)*(d<0n?-1n:1n);
    this.n=bounded(n/g); this.d=bounded(d/g);
  }
  add(o){ return new Q(this.n*o.d+o.n*this.d,this.d*o.d); }
  sub(o){ return this.add(o.neg()); }
  mul(o){ return new Q(this.n*o.n,this.d*o.d); }
  div(o){ return new Q(this.n*o.d,this.d*o.n); }
  neg(){return new Q(-this.n,this.d);}
  valueOf(){ return Number(this.n)/Number(this.d); }
  toString(){ return this.d===1n ? String(this.n) : `${this.n}/${this.d}`; }
}
const zero=new Q(0n),one=new Q(1n);
const funcs=new Set(["sin","cos","tan","asin","acos","atan","sqrt","cbrt","abs","ln","log","exp","floor","ceil"]);
export function parse(input){
  if (typeof input!=="string" || input.length>240) throw Error("Biểu thức tối đa 240 ký tự.");
  const s=input.toLowerCase().replaceAll("−","-").replaceAll("×","*").replaceAll("÷","/")
    .replaceAll("π","pi").replaceAll("√","sqrt").replaceAll("²","^2").replaceAll("³","^3");
  const tokens=[];let i=0;
  while(i<s.length){
    if(/\s/u.test(s[i])){i++;continue;}
    const m=/^(?:(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[a-z]+|[+*/^%!()\-])/u.exec(s.slice(i));
    if(!m)throw Error("Ký tự không hợp lệ.");
    tokens.push(m[0]);i+=m[0].length;
  }
  let k=0;
  const peek=()=>tokens[k],eat=()=>tokens[k++],take=x=>peek()===x?(k++,true):false;
  function atom(){
    const t=eat();
    if(t==="("){const v=expr();if(!take(")"))throw Error("Thiếu dấu ngoặc đóng.");return v;}
    if(t&&/^[\d.]/u.test(t))return ["num",t];
    if(["x","pi","e","ans"].includes(t))return ["id",t];
    if(funcs.has(t)&&take("(")){const v=expr();if(!take(")"))throw Error("Thiếu dấu ngoặc đóng.");return ["fn",t,v];}
    throw Error("Cần một số, biến x hoặc hàm hợp lệ.");
  }
  function exp(){let v=atom();while(["!","%"].includes(peek()))v=["post",eat(),v];return take("^")?["op","^",v,unary()]:v;}
  function unary(){if(take("+"))return unary();if(take("-"))return ["neg",unary()];return exp();}
  function prod(){let v=unary();while(true){if(["*","/"].includes(peek()))v=["op",eat(),v,unary()];
    else if(peek()==="(" || /^[a-z]/u.test(peek()??""))v=["op","*",v,unary()];else return v;}}
  function expr(){let v=prod();while(["+","-"].includes(peek()))v=["op",eat(),v,prod()];return v;}
  const tree=expr();if(k!==tokens.length)throw Error("Biểu thức chưa hoàn chỉnh.");return tree;
}
function literal(s){
  const [m,e="0"]=s.split("e"), [whole,frac=""]=m.split(".");
  const pow=Number(e)-frac.length;
  if(!Number.isInteger(pow)||Math.abs(pow)>150)throw Error("Số mũ vượt giới hạn.");
  const n=BigInt((whole||"0")+frac);
  return pow>=0?new Q(n*10n**BigInt(pow)):new Q(n,10n**BigInt(-pow));
}
function root(n){
  if(n<0n)return null;
  if(n<2n)return n;
  let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));
  while(true){const y=(x+n/x)>>1n;if(y>=x)return x*x===n?x:null;x=y;}
}
const finite = n => {if(!Number.isFinite(n))throw Error("Không xác định trong tập số thực.");return n;};
const ops={"+":(a,b)=>a+b,"-":(a,b)=>a-b,"*":(a,b)=>a*b,"/":(a,b)=>a/b,"^":(a,b)=>a**b};
export function evaluate(t,{x,ans,angle="deg",approx=false}={}){
  const go=t=>{
    switch(t[0]){
      case "num": return approx?finite(Number(t[1])):literal(t[1]);
      case "id": if(t[1]==="pi")return Math.PI;if(t[1]==="e")return Math.E;
        if(t[1]==="x"&&x!==undefined)return x;
        if(t[1]==="ans"&&ans!==undefined)return ans;
        throw Error(`Chưa có giá trị cho ${t[1]}.`);
      case "neg": {const a=go(t[1]);return a instanceof Q?a.neg():-a;}
      case "post": {
        const a=go(t[2]);
        if(t[1]==="%")return a instanceof Q?a.div(new Q(100n)):a/100;
        if(!Number.isInteger(+a)||+a<0||+a>120)throw Error("Giai thừa nhận số nguyên từ 0 đến 120.");
        let p=1n;for(let i=2n;i<=BigInt(+a);i++)p*=i;
        return approx?finite(Number(p)):new Q(p);
      }
      case "op": {
        const [,op,l,r]=t,a=go(l),b=go(r);
        if(a instanceof Q&&b instanceof Q){
          if(op!== "^")return a[{"+":"add","-":"sub","*":"mul","/":"div"}[op]](b);
          if(b.d===1n){if(abs(b.n)>128n)throw Error("Số mũ vượt giới hạn.");
            return b.n>=0n?new Q(a.n**b.n,a.d**b.n):new Q(a.d**(-b.n),a.n**(-b.n));}
        }
        return finite(ops[op](+a,+b));
      }
      case "fn":{
        const a=go(t[2]), f=t[1], g=angle==="deg"?Math.PI/180:1;
        if(f==="sqrt"&&a instanceof Q){
          const n=root(a.n),d=root(a.d);if(n!==null&&d!==null)return new Q(n,d);}
        if(f==="abs"&&a instanceof Q)return new Q(abs(a.n),a.d);
        if(f==="tan"&&Math.abs(Math.cos(+a*g))<1e-14)throw Error("Tan không xác định ở góc này.");
        if(["sin","cos","tan"].includes(f))return finite(Math[f](+a*g));
        if(["asin","acos","atan"].includes(f))return finite(Math[f](+a)/g);
        return finite(Math[f==="ln"?"log":f==="log"?"log10":f](+a));
      }
      default:throw Error("Biểu thức không hợp lệ.");
    }
  };return go(t);
}
export const display=v=>v instanceof Q?String(v):String(Number((Math.abs(v)<1e-14?0:v).toPrecision(12)));
const trim=p=>{while(p.length>1&&!p.at(-1).n)p.pop();return p;};
const pAdd=(a,b)=>trim(Array.from({length:Math.max(a.length,b.length)},(_,i)=>(a[i]??zero).add(b[i]??zero)));
const pNeg=a=>a.map(v=>v.neg());
function pMul(a,b){
  if(a.length+b.length>14)throw Error("Hỗ trợ đa thức đến bậc 12.");
  const p=Array(a.length+b.length-1).fill(zero);
  a.forEach((v,i)=>b.forEach((w,j)=>p[i+j]=p[i+j].add(v.mul(w))));return trim(p);
}
export function polynomial(t){
  if(t[0]==="num")return [literal(t[1])];
  if(t[0]==="id"&&t[1]==="x")return [zero,one];
  if(t[0]==="neg")return pNeg(polynomial(t[1]));
  if(t[0]==="op"){
    const a=polynomial(t[2]),b=polynomial(t[3]);
    switch(t[1]){
      case "+":return pAdd(a,b);
      case "-":return pAdd(a,pNeg(b));
      case "*":return pMul(a,b);
      case "/":if(b.length===1)return a.map(v=>v.div(b[0]));break;
      case "^":if(b.length===1&&b[0].d===1n&&b[0].n>=0n&&b[0].n<=12n){
        let p=[one];for(let i=0;i<Number(b[0].n);i++)p=pMul(p,a);return p;}
    }
  }
  throw Error("Chỉ hỗ trợ đa thức một biến x với hệ số hữu tỉ.");
}
const power=i=>i===0?"":i===1?"x":`x^${i}`;
export function polyText(p){
  let out="";for(let i=p.length-1;i>=0;i--){
    const c=p[i];if(!c.n)continue;const a=new Q(abs(c.n),c.d);
    out+=(c.n<0n?(out?" − ":"−"):(out?" + ":""))+(i&&a.n===a.d?"":`${a}${i&&a.d!==1n?"·":""}`)+power(i);
  }return out||"0";
}
function parts(src){
  const pair=src.split("=");if(pair.length>2)throw Error("Chỉ dùng một dấu =.");
  const a=polynomial(parse(pair[0]));
  return pair.length===2?pAdd(a,pNeg(polynomial(parse(pair[1])))):a;
}
function divlinear(p,r){
  const q=Array(p.length-1);q[q.length-1]=p.at(-1);
  for(let i=q.length-2;i>=0;i--)q[i]=p[i+1].add(r.mul(q[i+1]));
  return [q,p[0].add(r.mul(q[0]))];
}
function divisors(n){
  n=abs(n);if(n>1000000n)return [];
  const out=[];for(let i=1n;i*i<=n;i++)if(n%i===0n){out.push(i);if(i*i!==n)out.push(n/i);}
  return out;
}
function factor(p){
  if(p.length<2)return polyText(p);
  const lead=p.at(-1), roots=[];let q=p.map(x=>x.div(lead));
  while(q.length>1){
    let r=null;
    if(!q[0].n)r=zero;
    else if(q.length===2)r=q[0].neg().div(q[1]);
    else{
      const common=q.reduce((d,v)=>d*v.d/gcd(d,v.d),1n);
      const nums=divisors(q[0].n*(common/q[0].d)),den=divisors(common);
      let checked=0;
      outer:for(const b of den)for(const a of nums)for(const sign of [1n,-1n]){
        if(++checked>6000)break outer;const t=new Q(a*sign,b);
        if(!divlinear(q,t)[1].n){r=t;break outer;}
      }
    }
    if(r===null)break;
    roots.push(r);q=divlinear(q,r)[0];
  }
  if(!roots.length) return polyText(p)+" (chưa tìm thấy nhân tử hữu tỉ)";
  return (String(lead)==="1"?"":`(${lead}) · `)+roots.map(r=>`(${polyText([r.neg(),one])})`).join(" · ")+(q.length>1?` · (${polyText(q)})`:"");
}
export function algebra(src,mode){
  const p=parts(src);
  if(mode==="expand")return polyText(p)+(src.includes("=")?" = 0":"");
  if(mode==="factor")return factor(p)+(src.includes("=")?" = 0":"");
  if(mode!=="solve"||p.length>3)throw Error("Hỗ trợ giải phương trình bậc 1 và bậc 2.");
  if(p.length===1)return p[0].n?"Vô nghiệm":"Vô số nghiệm";
  if(p.length===2)return `x = ${p[0].neg().div(p[1])}`;
  const [c,b,a]=p,d=b.mul(b).sub(new Q(4n).mul(a).mul(c)),t=new Q(2n).mul(a);
  if(d.n<0n)return "Không có nghiệm thực";
  const nr=root(d.n),dr=root(d.d);
  if(nr!==null&&dr!==null){
    const h=new Q(nr,dr),r=b.neg().sub(h).div(t),s=b.neg().add(h).div(t);
    return h.n?`x₁ = ${r}   ·   x₂ = ${s}`:`x = ${r} (nghiệm kép)`;
  }
  return `x = (${b.neg()} ± √(${d})) / (${t})  ≈  ${display((-Number(b)-Math.sqrt(+d))/+t)}, ${display((-Number(b)+Math.sqrt(+d))/+t)}`;
}
export function findZeros(fn,a,b,c=768){
  const safe=x=>{try{const y=fn(x);return Number.isFinite(y)?y:NaN;}catch{return NaN;}};
  const dx=(b-a)/c, xs=Array.from({length:c+1},(_,i)=>a+i*dx), ys=xs.map(safe);
  if(ys.every(y=>Math.abs(y)<1e-12))return {roots:[],coincident:true};
  const points=[];
  const add=(x,t=1e-8)=>{
    if(Math.abs(safe(x))<=t&&!points.some(z=>Math.abs(z-x)<dx/20)&&points.length<32)points.push(x);
  };
  for(let i=0;i<c;i++){
    if(Number.isFinite(ys[i]) && Math.abs(ys[i])<1e-12)add(xs[i]);
    if(!Number.isFinite(ys[i])||!Number.isFinite(ys[i+1])||ys[i]*ys[i+1]>=0)continue;
    let l=xs[i],r=xs[i+1],y=ys[i];
    for(let j=0;j<48;j++){
      const m=(l+r)/2,v=safe(m);if(!Number.isFinite(v))break;
      if(v===0){l=r=m;break;}if(Math.sign(y)!==Math.sign(v))r=m;else{l=m;y=v;}
    }
    add((l+r)/2);
  }
  for(let i=1;i<c;i++){
    if(!(Math.abs(ys[i])<Math.abs(ys[i-1])&&Math.abs(ys[i])<Math.abs(ys[i+1])))continue;
    let l=xs[i-1],r=xs[i+1];for(let j=0;j<42;j++){
      const u=(2*l+r)/3,v=(l+2*r)/3;
      if(Math.abs(safe(u))<Math.abs(safe(v)))r=v;else l=u;
    }add((l+r)/2,1e-10);
  }
  add(b,1e-12);return {roots:points.sort((x,y)=>x-y),coincident:false};
}
