const abs = n => n < 0n ? -n : n;
const gcd = (a,b) => b ? gcd(b,a%b) : abs(a);
const MAX_EXACT_DIGITS=256;
const bounded = n => {
  if (abs(n).toString().length > MAX_EXACT_DIGITS) throw Error("Kết quả chính xác quá lớn.");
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
// The optional visual tree uses the same grammar as evaluation, with source spans
// for pointer/caret placement and display-only placeholders for unfinished templates.
export const HISTORY_GRAMMAR=2;
export const LEGACY_GRAMMAR=1;
export function parse(input, {visual=false,partial=false,grammar=HISTORY_GRAMMAR}={}){
  const draft=visual&&partial;
  if(draft){
    try{return parse(input,{visual:true,grammar});}catch{/* recover only after full visual parse fails */}
  }
  if (typeof input!=="string" || input.length>240) throw Error("Biểu thức tối đa 240 ký tự.");
  const aliases={"−":"-","×":"*","·":"*","÷":"/","π":"pi","√":"sqrt"};
  let normalized="",inSup=false;
  const supers="⁰¹²³⁴⁵⁶⁷⁸⁹";
  const locations=[];
  for(let j=0;j<input.length;j++){
    const n=supers.indexOf(input[j]);
    const splitLegacy=grammar===LEGACY_GRAMMAR&&(n===2||n===3);
    const piece=n<0?(aliases[input[j]]??input[j].toLowerCase()):(inSup&&!splitLegacy?"":"^")+n;
    inSup=n>=0;
    normalized+=piece;
    for(let c=0;c<piece.length;c++)locations.push(j);
  }
  const tokens=[];let i=0;
  while(i<normalized.length){
    if(/\s/u.test(normalized[i])){i++;continue;}
    const m=/^(?:(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[a-z]+|[+*/^%!(),|\-□])/u.exec(normalized.slice(i));
    if(!m)throw Error("Ký tự không hợp lệ.");
    const end=i+m[0].length;
    tokens.push({v:m[0],start:locations[i],end:locations[end-1]+1});i=end;
  }
  let k=0;
  const peek=()=>tokens[k]?.v,eat=()=>tokens[k++]?.v,take=x=>peek()===x?(k++,true):false;
  const node=(value,start)=>{
    if(visual){
      value.from=tokens[start]?.start??input.length;
      value.to=Math.max(tokens[k-1]?.end??value.from,...value.filter(Array.isArray).map(c=>c.to));
    }
    return value;
  };
  const placeholder=()=>{
    const at=tokens[k]?.start??input.length;
    return Object.assign(["hole"],{from:at,to:at,virtual:true});
  };
  function close(delimiter){
    if(take(delimiter))return true;
    if(draft&&k===tokens.length)return false;
    throw Error(delimiter===")"?"Thiếu dấu ngoặc đóng.":"Thiếu dấu trị tuyệt đối đóng.");
  }
  function delimited(value,start,closed){
    const n=node(value,start);
    if(!closed)n.openEnd=true;
    return n;
  }
  function atom(){
    if(draft&&(k===tokens.length||peek()===")"||peek()===","))return placeholder();
    const start=k,t=eat();
    if(t==="("||t==="|"){
      const v=t==="|"&&draft&&peek()==="|"?placeholder():expr();
      const closed=close(t==="(" ? ")" : "|");
      return t==="|" ? delimited(["fn","abs",v],start,closed):visual?delimited(["group",v],start,closed):v;
    }
    if(visual&&t==="□")return node(["hole"],start);
    if(t&&/^[\d.]/u.test(t))return node(["num",t],start);
    if(["x","pi","e","ans"].includes(t))return node(["id",t],start);
    if(funcs.has(t)){
      if(take("(")){
        const v=expr();
        if(t==="log"&&take(",")){const arg=expr();return delimited(["logbase",v,arg],start,close(")"));}
        return delimited(["fn",t,v],start,close(")"));
      }
      if(draft&&k===tokens.length)return delimited(["fn",t,placeholder()],start,false);
    }
    throw Error("Cần một số, biến x hoặc hàm hợp lệ.");
  }
  function exp(){const start=k;let v=atom();while(["!","%"].includes(peek()))v=node(["post",eat(),v],start);
    return take("^")?node(["op","^",v,unary()],start):v;}
  function unary(){const start=k;if(take("+")){const v=unary();return visual?node(["positive",v],start):v;}
    if(take("-"))return node(["neg",unary()],start);return exp();}
  function prod(){const start=k;let v=unary();while(true){if(["*","/"].includes(peek()))v=node(["op",eat(),v,unary()],start);
    else if(peek()==="(" || /^[a-z]/u.test(peek()??""))v=node(["op","*",v,unary()],start);else return v;}}
  function expr(){const start=k;let v=prod();while(["+","-"].includes(peek()))v=node(["op",eat(),v,prod()],start);return v;}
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
const logDomainError="Cơ số log phải dương, khác 1; đối số phải dương.";
function positiveLog(n){
  if(n instanceof Q){
    if(n.n<=0n)throw Error(logDomainError);
    const delta=n.n-n.d;
    if(2n*abs(delta)<=n.d)return Math.log1p(Number(delta)/Number(n.d));
  }else if(!(n>0))throw Error(logDomainError);
  return Math.log(+n);
}
const ops={"+":(a,b)=>a+b,"-":(a,b)=>a-b,"*":(a,b)=>a*b,"/":(a,b)=>a/b,"^":(a,b)=>a**b};
export function evaluate(t,{x,ans,angle="deg",approx=false}={}){
  if(typeof t.from==="number")throw Error("Biểu thức chưa hoàn chỉnh.");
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
        const valid=a instanceof Q?a.d===1n&&a.n>=0n&&a.n<=120n:Number.isInteger(a)&&a>=0&&a<=120;
        if(!valid)throw Error("Giai thừa nhận số nguyên từ 0 đến 120.");
        const n=a instanceof Q?a.n:BigInt(a);
        let p=1n;for(let i=2n;i<=n;i++)p*=i;
        return approx?finite(Number(p)):new Q(p);
      }
      case "op": {
        const [,op,l,r]=t,a=go(l),b=go(r);
        if(a instanceof Q&&b instanceof Q){
          if(op!== "^")return a[{"+":"add","-":"sub","*":"mul","/":"div"}[op]](b);
          if(b.d===1n){
            const k=abs(b.n);
            if(k>128n)throw Error("Số mũ vượt giới hạn.");
            if(!proofPowerFits(a.n,k)||!proofPowerFits(a.d,k))throw Error("Kết quả chính xác quá lớn.");
            return b.n>=0n?new Q(a.n**k,a.d**k):new Q(a.d**k,a.n**k);
          }
        }
        return finite(ops[op](+a,+b));
      }
      case "logbase":{
        const logOf=node=>{
          const value=go(node);
          // Near 1, conversion can erase most or all of the difference.
          // Retry numerical operands as bounded rationals where available.
          if((approx||typeof x==="number")&&typeof value==="number"&&Math.abs(value-1)<=1e-8){
            let exact;
            try{exact=evaluate(node,{x:typeof x==="number"?literal(String(x)):x,ans,angle});}
            catch{/* An exact evaluation may be unavailable. */}
            if(exact instanceof Q)return positiveLog(exact);
          }
          return positiveLog(value);
        };
        const denominator=logOf(t[1]);
        if(denominator===0)throw Error(logDomainError);
        return finite(logOf(t[2])/denominator);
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
  if(typeof t.from==="number")throw Error("Biểu thức chưa hoàn chỉnh.");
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
function parts(src,grammar){
  const pair=src.split("=");if(pair.length>2)throw Error("Chỉ dùng một dấu =.");
  const a=polynomial(parse(pair[0],{grammar}));
  return pair.length===2?pAdd(a,pNeg(polynomial(parse(pair[1],{grammar})))):a;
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
function quadraticData([c,b,a]){
  const d=b.mul(b).sub(new Q(4n).mul(a).mul(c)),t=new Q(2n).mul(a);
  const nr=d.n<0n?null:root(d.n),dr=nr===null?null:root(d.d);
  if(nr===null||dr===null)return {b,d,t,roots:null};
  const h=new Q(nr,dr);
  return {b,d,t,roots:[b.neg().sub(h).div(t),b.neg().add(h).div(t)]};
}
function factor(p){
  if(p.length<2)return polyText(p);
  const lead=p.at(-1), roots=[];let q=p.map(x=>x.div(lead));
  while(q.length>1){
    let r=null;
    if(!q[0].n)r=zero;
    else if(q.length===2)r=q[0].neg().div(q[1]);
    else{
      if(q.length===3){
        try{
          const {roots: pair}=quadraticData(q);
          if(pair){roots.push(pair[1],pair[0]);q=[one];}
          break; // a nonsquare discriminant proves no rational linear factor
        }catch(error){
          // Keep the bounded divisor search for oversized exact intermediates.
          if(error?.message!=="Kết quả chính xác quá lớn.")throw error;
        }
      }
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
export function algebra(src,mode,grammar=HISTORY_GRAMMAR){
  const p=parts(src,grammar);
  if(mode==="expand")return polyText(p)+(src.includes("=")?" = 0":"");
  if(mode==="factor")return factor(p)+(src.includes("=")?" = 0":"");
  if(mode!=="solve"||p.length>3)throw Error("Hỗ trợ giải phương trình bậc 1 và bậc 2.");
  if(p.length===1)return p[0].n?"Vô nghiệm":"Vô số nghiệm";
  if(p.length===2)return `x = ${p[0].neg().div(p[1])}`;
  const {b,d,t,roots}=quadraticData(p);
  if(d.n<0n)return "Không có nghiệm thực";
  if(roots){
    const [r,s]=roots;
    return d.n?`x₁ = ${r}   ·   x₂ = ${s}`:`x = ${r} (nghiệm kép)`;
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

// Keep legacy text within the same 240-character budget. Select its
// historical interpretation rather than expanding the user's expression.
export function replayGrammar(entry){
  return entry.grammar!==HISTORY_GRAMMAR&&hasLegacySuperscripts(entry.expression)?
    LEGACY_GRAMMAR:HISTORY_GRAMMAR;
}
const hasLegacySuperscripts=source=>/[²³]{2}/u.test(source);
export const trackHistoryGrammar=(grammar,source)=>
  grammar===LEGACY_GRAMMAR&&hasLegacySuperscripts(source)?LEGACY_GRAMMAR:HISTORY_GRAMMAR;
export const formatIntervalRoot = number => String(number);

const methodLimit=new Set(["Kết quả chính xác quá lớn.","Hỗ trợ đa thức đến bậc 12.","Số mũ vượt giới hạn."]);
const polynomialUnsupported="Chỉ hỗ trợ đa thức một biến x với hệ số hữu tỉ.";
const unsupported = () => ({kind:"unsupported"});
function equationTrees(src,grammar) {
  const sides=src.split("=");
  if(sides.length>2)throw Error("Chỉ dùng một dấu =.");
  return [parse(sides[0],{grammar}),sides.length===2?parse(sides[1],{grammar}):["num","0"]];
}
function rationalConstant(tree){
  try{const p=polynomial(tree);if(p.length===1)return p[0];}
  catch(e){if(e.message!==polynomialUnsupported&&!methodLimit.has(e.message))throw e;}
  return null;
}
// This solver only inverts one supported outer function over a nonconstant
// rational affine expression. All inversions and substitutions use rationals.
function invertSide(node,rhs) {
  if(!rhs)return null;
  let type=node[0]==="fn"?node[1]:node[0]==="logbase"?"log":null,base,arg;
  if(!["sqrt","abs","log","ln"].includes(type))return null;
  if(type==="log"||type==="ln"){
    if(type==="ln")return null; // allow numeric fallback, no exact e representation
    base=node[0]==="logbase"?rationalConstant(node[1]):new Q(10n);
    arg=node[2];
    if(!base)return null;
    if(base.n<=0n||base.n===base.d)throw Error("Cơ số log phải dương, khác 1; đối số phải dương.");
  }else arg=node[2];
  let p;
  try{p=polynomial(arg);}
  catch(e){if(e.message===polynomialUnsupported||methodLimit.has(e.message))return null;throw e;}
  if(p.length!==2||!p[1].n)return null;
  if((type==="sqrt"||type==="abs")&&rhs.n<0n)return {kind:"exact",value:"Vô nghiệm"};
  let targets;
  if(type==="sqrt")targets=[rhs.mul(rhs)];
  if(type==="abs")targets=rhs.n?[rhs.neg(),rhs]:[zero];
  if(type==="log"){
    if(rhs.d!==1n||abs(rhs.n)>128n)return null;
    if(BigInt(base.n.toString().length+base.d.toString().length)*abs(rhs.n)>256n)return null;
    const exponent=abs(rhs.n);
    targets=[rhs.n<0n?new Q(base.d**exponent,base.n**exponent):new Q(base.n**exponent,base.d**exponent)];
  }
  const roots=targets.map(y=>y.sub(p[0]).div(p[1]));
  if(!roots.every((candidate,i)=>p[1].mul(candidate).add(p[0]).sub(targets[i]).n===0n))
    return unsupported();
  roots.sort((a,b)=>Number(a.n*b.d-b.n*a.d));
  return {kind:"exact",value:roots.map((v,i)=>`${roots.length===1?"x":i===0?"x₁":"x₂"} = ${v}`).join("   ·   "),roots};
}
export function solveEquation(src,grammar=HISTORY_GRAMMAR) {
  const [left,right]=equationTrees(src,grammar);
  try{return {kind:"exact",value:algebra(src,"solve",grammar)};}
  catch(e){
    if(methodLimit.has(e.message))return unsupported();
    if(![polynomialUnsupported,"Hỗ trợ giải phương trình bậc 1 và bậc 2."].includes(e.message))throw e;
  }
  try{return invertSide(left,rationalConstant(right))??invertSide(right,rationalConstant(left))??unsupported();}
  catch(e){if(methodLimit.has(e.message))return unsupported();throw e;}
}
// A proof-only subset, separate from the calculator/graph numeric evaluator.
// Each pair denotes a + b*pi, with bounded rational coefficients. Unknown
// subexpressions must not become exact again through rounding, factorial, etc.
// For reduced p/q the two powers cannot cancel. Reject only when the
// minimum digit count exceeds Q's limit; Q still decides the boundary.
function proofPowerFits(n,k){
  return BigInt(abs(n).toString().length-1)*k<BigInt(MAX_EXACT_DIGITS);
}
function exactIntervalValue(tree,x){
  const rational=q=>[q,zero];
  const unknown=()=>{throw Error("Unsupported exact interval expression");};
  const asRational=([a,b])=>b.n===0n?a:unknown();
  const scale=([a,b],q)=>[a.mul(q),b.mul(q)];
  function trig(f,b){
    const tangent=f==="tan", period=tangent?4n:12n;
    const k=b.mul(new Q(tangent?4n:6n));
    if(k.d!==1n)return unknown();
    const index=Number(((k.n+(f==="cos"?3n:0n))%period+period)%period);
    // Sine at k*pi/6 (twice the value); cosine is a quarter-turn shift.
    // Tangent at k*pi/4; the odd half-turn of pi is undefined.
    const n=(tangent?[0,1,null,-1]:[0,1,null,2,null,1,0,-1,null,-2,null,-1])[index];
    if(n===null)return unknown();
    return rational(new Q(BigInt(n),tangent?1n:2n));
  }
  function go(t){
    switch(t[0]){
      case "num":return rational(literal(t[1]));
      case "id":if(t[1]==="x")return rational(x);
        if(t[1]==="pi")return [zero,one];
        return unknown();
      case "neg":return go(t[1]).map(q=>q.neg());
      case "op":{
        const a=go(t[2]),b=go(t[3]);
        switch(t[1]){
          case "+":return a.map((q,i)=>q.add(b[i]));
          case "-":return a.map((q,i)=>q.sub(b[i]));
          case "*":if(!a[1].n)return scale(b,a[0]);
            if(!b[1].n)return scale(a,b[0]);
            return unknown();
          case "/":return scale(a,one.div(asRational(b)));
          case "^":{
            const p=asRational(a),e=asRational(b);
            const k=abs(e.n);
            if(e.d!==1n||k>128n)return unknown();
            if(!proofPowerFits(p.n,k)||!proofPowerFits(p.d,k))return unknown();
            return rational(e.n>=0n?new Q(p.n**k,p.d**k):new Q(p.d**k,p.n**k));
          }
          default:return unknown();
        }
      }
      case "post":{
        const a=go(t[2]);
        if(t[1]==="%")return scale(a,new Q(1n,100n));
        const q=asRational(a);
        if(t[1]!=="!"||q.d!==1n||q.n<0n||q.n>120n)return unknown();
        let n=1n;for(let i=2n;i<=q.n;i++)n*=i;
        return rational(new Q(n));
      }
      case "fn":{
        const a=go(t[2]),f=t[1];
        if(["sin","cos","tan"].includes(f)){
          if(a[0].n!==0n)return unknown();
          return trig(f,a[1]);
        }
        const q=asRational(a);
        if(f==="abs")return rational(new Q(abs(q.n),q.d));
        if(f==="sqrt"){
          const n=root(q.n),d=root(q.d);
          if(n!==null&&d!==null)return rational(new Q(n,d));
        }
        return unknown();
      }
      default:return unknown();
    }
  }
  // Do not classify an approximate irrational root as an unequal rational tie.
  // Pi is symbolic only for proving rational-valued subexpressions.
  return asRational(go(tree));
}
// Classify evidence independently of the proof-attempt threshold.
function intervalEvidence(u,v,magnitude,equal){
  if(equal===true)return {sign:0,magnitude:0,confirmed:true};
  if(u===v){
    // A known unequal sample is finite, but its rounded residual is
    // unreliable. Do not use it as root evidence or to extend a bracket.
    return {sign:equal===false?null:0,magnitude,confirmed:false};
  }
  return {sign:u<v?-1:1,magnitude};
}
export function approximateEquation(src,a,b,grammar=HISTORY_GRAMMAR){
  if(!Number.isFinite(a)||!Number.isFinite(b)||a>=b||Math.max(Math.abs(a),Math.abs(b))>1e6||b-a<1e-8)
    return {kind:"badInterval"};
  const [left,right]=equationTrees(src,grammar);
  // Confirm equality at the displayed decimal coordinate, in radians.
  // A numerical tie or an unsupported proof is not exact evidence.
  function exactEquality(x){
    try{
      const coordinate=literal(String(x));
      const u=exactIntervalValue(left,coordinate),v=exactIntervalValue(right,coordinate);
      return u.n*v.d===v.n*u.d;
    }catch{/* Exact arithmetic may be outside its bounds. */}
    return null;
  }
  function probe(x){
    try{
      const env={x,angle:"rad",approx:true},u=+evaluate(left,env),v=+evaluate(right,env);
      if(!Number.isFinite(u)||!Number.isFinite(v))return null;
      const difference=u-v;
      // Algebraic sign comes from comparing finite sides, not a subtraction
      // that could overflow. Use an overflow-safe measure of closeness.
      const magnitude=Number.isFinite(difference)?Math.abs(difference):
        Math.abs(u/2-v/2); // when overflowed, still enormous and finite
      // The near-zero check only chooses when to attempt a proof. It never
      // accepts a root. For example, sin(pi) need not evaluate to floating 0.
      const equal=u===v||magnitude<=4*Number.EPSILON*Math.max(1,Math.abs(u),Math.abs(v))?
        exactEquality(x):null;
      return {x,...intervalEvidence(u,v,magnitude,equal)};
    }catch{return null;}
  }
  const divisions=768,step=(b-a)/divisions;
  const samples=Array.from({length:divisions+1},(_,i)=>probe(i===divisions?b:a+i*step));
  if(!samples.some(Boolean))return {kind:"noDomain"};
  if(samples.every(s=>s===null||s.sign===0))return {kind:"indeterminate"};
  const roots=[];
  function add(x){if(roots.length<32&&!roots.some(y=>Math.abs(x-y)<step/20))roots.push(x);}
  // Identically-zero runs on subintervals are not isolated roots. Keep only
  // an exactly confirmed zero with a signed finite neighbor and no adjacent zero.
  for(let i=0;i<samples.length;i++){
    const s=samples[i],before=samples[i-1],after=samples[i+1];
    if(s?.confirmed&&before?.sign!==0&&after?.sign!==0&&(before?.sign||after?.sign))add(s.x);
  }
  for(let i=0;i<divisions&&roots.length<32;i++){
    let lo=samples[i],hi=samples[i+1],best=null;
    // A single unconfirmed numerical zero can support an existing crossing,
    // but only when its two immediate, defined neighbors have opposite signs.
    if(hi?.sign===0&&!hi.confirmed){
      best=hi;
      hi=samples[i+2];
    }
    if(!lo?.sign||!hi?.sign||lo.sign===hi.sign)continue;
    const baseline=Math.min(lo.magnitude,hi.magnitude);
    if(best){add(best.x);continue;}
    for(let j=0;j<54;j++){
      const x=lo.x+(hi.x-lo.x)/2;
      if(x===lo.x||x===hi.x)break;
      const s=probe(x);
      if(!s||s.sign===null){best=null;break;}
      if(!best||s.magnitude<best.magnitude)best=s;
      if(!s.sign)break;
      if(s.sign===lo.sign)lo=s;else hi=s;
    }
    if(best&&(best.sign===0||best.magnitude<=baseline*1e-6))add(best.x);
  }
  return {kind:"approximate",roots:roots.sort((x,y)=>x-y)};
}
