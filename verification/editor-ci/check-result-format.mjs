import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Q, evaluate, parse } from "../../docs/math.mjs";
import { normalizeResultFormat, formatRational, describeResult, renderResult, resultGroups, digitSeparator, normalizeDigitGrouping } from "../../docs/result-format.mjs";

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

// Literal strings are independent of the formatter, including VI U+202F.
// A separator is a display boundary and must never enter the copied text.
const lines = readFileSync(new URL("../result-format/digit-groups.tsv", import.meta.url), "utf8")
  .trimEnd().split(/\r?\n/);
assert.equal(lines.shift(), "entry\tformat\tstored\toff\ten\tvi");
assert.equal(lines.length, 25);
for (const line of lines) {
  const [kind,format,value,raw,en,vi] = line.split("\t");
  const entry = Object.freeze(kind === "legacy" ? {value} : {value,resultKind:kind});
  for (const [language,on] of [["vi",vi],["en",en]]) {
    for (const enabled of [false,true]) {
      const parts = resultGroups(entry,format,enabled);
      assert.equal(parts.join(""),raw);
      assert.equal(parts.join(digitSeparator(language)),enabled ? on : raw);
    }
  }
}
for (const value of [undefined,null,0,1,"false","off",true,[],{}]) assert.equal(normalizeDigitGrouping(value),true);
assert.equal(normalizeDigitGrouping(false),false);

// Every permissible integer width. Build witnesses from right to left and
// verify each group by distance from the units digit, without reformatting.
for (let n=1; n<=256; n++) {
  const digits = "9876543210".repeat(26).slice(0,n);
  const entry = {value:digits,resultKind:"exact"};
  const parts = resultGroups(entry,"fraction",true);
  assert.equal(parts.join(""),digits);
  assert.equal(parts.length,Math.ceil(n/3));
  for (let i=1; i<=parts.length; i++) {
    assert.equal(parts[parts.length-i],digits.slice(Math.max(0,n-3*i),n-3*(i-1)));
  }
}
const edits = [
  ["value !== false", "true", m => m.normalizeDigitGrouping(false), false, true],
  ['language === "en"', 'language === "vi"', m => m.digitSeparator("en"), ",", "\u202f"],
  ["!grouping ||", "false ||", m => m.resultGroups({value:"1000"},"fraction",false).join(","), "1000", "1,000"],
  ["const groups = [prefix]", 'const groups = [""]',
    m => m.resultGroups({value:"-1234"},"fraction",true).join(","), "-1,234", "1,234"],
  ["appendInteger(denominator)", "groups[groups.length-1] += denominator",
    m => m.resultGroups({value:"1/1000"},"fraction",true).join(","), "1/1,000", "1/1000"],
  ["appendInteger(whole)", "appendInteger(String(Number(whole)))",
    m => m.resultGroups({value:"9007199254740993",resultKind:"exact"},"fraction",true).join(","),
    "9,007,199,254,740,993", "9,007,199,254,740,992"],
];
const real = {normalizeDigitGrouping,digitSeparator,resultGroups};
for (const [anchor,change,probe,want,wrong] of edits) {
  assert.equal(probe(real),want);
  assert.equal(absolute.split(anchor).length,2);
  const mutated = await import("data:text/javascript,"+encodeURIComponent(absolute.replace(anchor,change)));
  assert.notEqual(want,wrong);
  assert.equal(probe(mutated),wrong);
}
console.log("100 grouped/ungrouped strings, 10 preferences, 256 widths and 6/6 targeted mutations passed.");
