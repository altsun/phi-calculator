import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Q, evaluate, parse } from "../../docs/math.mjs";
import { normalizeResultFormat, formatRational, describeResult, renderResult } from "../../docs/result-format.mjs";

// Independent rational oracle: determine exact decimal possibility by
// divisibility, not denominator factor counts. Verify integer cross-products
// and the nearest rounding interval, not implementation text construction.
function verify(n,d,render=formatRational) {
  const q=new Q(n,d), before=[q.n,q.d];
  assert.equal(render(q,"fraction"),String(q));
  const actual=render(q,"decimal");
  const magnitude=q.n<0n?-q.n:q.n;
  const exactPlaces=Array.from({length:129},(_,i)=>i).find(i=>(10n**BigInt(i))%q.d===0n);
  const exact=exactPlaces!==undefined;
  assert.equal(actual.startsWith("≈ "),!exact);
  const text=actual.replace(/^≈ /,"");
  assert.match(text,/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*[1-9])?$/);
  assert.equal(text.startsWith("-"),q.n<0n);
  const unsigned=text.replace(/^-/,""),[whole,frac=""]=unsigned.split(".");
  const written=BigInt(whole+frac);
  if(exact) {
    assert.equal(written*q.d,magnitude*10n**BigInt(frac.length));
    assert.equal(frac.length,exactPlaces);
  } else {
    const first=magnitude>=q.d?1:Array.from({length:129},(_,i)=>i+1).find(i=>magnitude*10n**BigInt(i)>=q.d);
    const places=first+11;
    assert.ok(frac.length<=places);
    const rounded=written*10n**BigInt(places-frac.length);
    const error=rounded*q.d-magnitude*10n**BigInt(places);
    assert.ok(error*2n<=q.d&&error*2n>=-q.d);
    if(error*2n===-q.d)assert.fail("half tie must round away from zero");
    assert.ok(rounded>0n);
  }
  assert.deepEqual([q.n,q.d],before);
}
let worlds=0;
for(let n=-64;n<=64;n++)for(let d=1;d<=128;d++){verify(BigInt(n),BigInt(d));worlds++;}

const known=[
  [1n,8n,"0.125"],[-1n,8n,"-0.125"],[1n,3n,"≈ 0.333333333333"],
  [2n,3n,"≈ 0.666666666667"],[-2n,3n,"≈ -0.666666666667"],
  [10n**250n+1n,1n,String(10n**250n+1n)],
  [1n,10n**250n,"0."+"0".repeat(249)+"1"],
  [1n,2n**800n,"0."+(5n**800n).toString().padStart(800,"0")],
  [1n,3n*10n**250n,"≈ 0."+"0".repeat(250)+"333333333333"],
  [0n,1n,"0"],
];
for(const [n,d,want] of known)assert.equal(formatRational(new Q(n,d),"decimal"),want);
for(const invalid of [null,undefined,{},[],false,0,"DECIMAL","mixed"])assert.equal(normalizeResultFormat(invalid),"fraction");
assert.equal(normalizeResultFormat("decimal"),"decimal");
const q=evaluate(parse("1/3"));
const saved=describeResult(q);
assert.deepEqual(saved,{value:"1/3",resultKind:"exact"});
for(const mode of ["fraction","decimal","fraction","decimal"])renderResult(saved,mode);
assert.deepEqual(saved,{value:"1/3",resultKind:"exact"});
assert.equal(String(evaluate(parse("Ans*3"),{ans:q})),"1");
assert.equal(renderResult(describeResult(Math.PI),"fraction"),"≈ 3.14159265359");
assert.equal(renderResult(describeResult(Math.PI),"decimal"),"≈ 3.14159265359");
for(const entry of [{value:"0.1"},{value:"1/3"},{value:"1/0",resultKind:"exact"},{value:"2/4",resultKind:"exact"},{value:"1e-3",resultKind:"exact"},{value:"1".repeat(257),resultKind:"exact"}]){
  assert.equal(renderResult(entry,"decimal"),entry.value);
}
const source=readFileSync(new URL("../../docs/result-format.mjs",import.meta.url),"utf8");
const absolute=source.replace('"./math.mjs"',JSON.stringify(new URL("../../docs/math.mjs",import.meta.url).href));
const mutants=[
  ['if (format !== "decimal" || value.d === 1n) return String(value);','return String(value);',[1n,8n]],
  ['if (rest === 1n) {','if (false) {',[1n,8n]],
  ['2n * (scaled % d) >= d','false',[2n,3n]],
  ['while (probe * 10n < d) { probe *= 10n; places++; }','void 0;',[1n,300n]],
  ['return "≈ " + sign + decimalText(rounded, places);','return sign + decimalText(rounded, places);',[1n,3n]],
];
for(const [old,replacement,[n,d]] of mutants){
  assert.equal(absolute.split(old).length,2);
  const m=await import("data:text/javascript,"+encodeURIComponent(absolute.replace(old,replacement)));
  assert.equal(m.formatRational(new Q(7n),"fraction"),"7");
  assert.throws(()=>verify(n,d,m.formatRational),{name:"AssertionError"});
}
console.log(`${worlds} bounded rational worlds; ${known.length} literal edge cases; 5/5 source mutants; FP/FN 0.`);
