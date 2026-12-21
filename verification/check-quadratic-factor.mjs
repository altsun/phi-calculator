import assert from "node:assert/strict";
import { algebra, solveEquation } from "../docs/math.mjs";

// Independent oracle: multiply integer/rational coefficient vectors and compare
// by cross products; no application parser, discriminant or root-search code.
const n = x => [BigInt(x), 1n];
const add = ([a,b],[c,d]) => [a*d+b*c,b*d];
const mul = ([a,b],[c,d]) => [a*c,b*d];
const equals = ([a,b],[c,d]) => a*d===b*c;
function multiply(a,b){
  const result=Array.from({length:a.length+b.length-1},()=>n(0));
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
    result[i+j]=add(result[i+j],mul(a[i],b[j]));
  }
  return result;
}
function readRat(value){
  const m=/^(-?\d+)(?:\/(\d+))?$/.exec(value);
  assert.ok(m,value);
  return [BigInt(m[1]),BigInt(m[2]??1)];
}
function readFactors(text){
  const exact=text.replace(/ = 0$/,"").replaceAll("−","-");
  return exact.split(" · ").map(chunk=>{
    assert.match(chunk,/^\([^()]+\)$/);
    const body=chunk.slice(1,-1);
    if(body==="x")return [n(0),n(1)];
    const linear=/^x ([+-]) (\d+(?:\/\d+)?)$/.exec(body);
    if(linear)return [readRat((linear[1]==="-"?"-":"")+linear[2]),n(1)];
    return [readRat(body)];
  });
}
function reexpand(text){
  return readFactors(text).reduce(multiply,[n(1)]);
}
function compare(result, expected, context){
  assert.equal(result.length,expected.length,context);
  assert.ok(expected.every((v,i)=>equals(v,result[i])),context);
}
function reconstruct(formula, coefficients, degree){
  const result=algebra(formula,"factor");
  assert.equal(readFactors(result).filter(v=>v.length===2).length,degree,formula);
  compare(reexpand(result),coefficients.map(n),formula);
  return result;
}
const expression=(a,b,c)=>`(${a})x^2+(${b})x+(${c})`;
let cases=0,doubles=0;
const forms=[[1,1000],[1,1001],[1,-1001],[1001,1],[1001,-1],[2,1],[3,0],[5,-3]];
for(const [a,b] of forms)for(const [c,d] of forms)for(const k of [-3,-1,1,2]){
  const co=[k*b*d,k*(a*d+b*c),k*a*c];
  reconstruct(expression(co[2],co[1],co[0]),co,2);
  const out=solveEquation(expression(co[2],co[1],co[0]));
  assert.equal(out.kind,"exact");
  const actual=[...out.value.matchAll(/ = (-?\d+(?:\/\d+)?)/g)].map(x=>readRat(x[1]));
  const expected=[[BigInt(-b),BigInt(a)],[BigInt(-d),BigInt(c)]];
  const repeat=equals(...expected);
  assert.equal(actual.length,repeat?1:2);
  assert.ok(expected.every(x=>actual.some(y=>equals(x,y))));
  assert.equal(out.value.includes("nghiệm kép"),repeat);
  doubles+=Number(repeat);
  cases++;
}
assert.ok(doubles>0&&doubles<cases);
const witnesses=[
  ["x^2-1000000",[-1000000,0,1],2],
  ["x^2-1002001",[-1002001,0,1],2],
  ["x^2-2002x+1002001",[1002001,-2002,1],2],
  ["1002001x^2-1",[-1,0,1002001],2],
  ["2x^2-3x+1",[1,-3,2],2],
  ["x^3-1002001x",[0,-1002001,0,1],3],
];
for(const [src,co,count] of witnesses)reconstruct(src,co,count);
assert.equal(algebra("x^2-1002001=0","factor"),"(x − 1001) · (x + 1001) = 0");
assert.equal(algebra("x^2+1","factor"),"x^2 + 1 (chưa tìm thấy nhân tử hữu tỉ)");
assert.equal(algebra("x^2-2","factor"),"x^2 − 2 (chưa tìm thấy nhân tử hữu tỉ)");
assert.match(algebra("x^2+1e130x-1","factor"),/chưa tìm thấy nhân tử/);
assert.equal(algebra("x^2-2","solve"),"x = (0 ± √(8)) / (2)  ≈  -1.41421356237, 1.41421356237");
assert.equal(algebra("x^2+1","solve"),"Không có nghiệm thực");
// Non-vacuity: these outputs all look like factors but change the coefficients.
const wants=witnesses[2][1].map(n);
for(const invalid of ["(x − 1001)","(x − 1000) · (x − 1001)","(2) · (x − 1001) · (x − 1001)"]){
  assert.throws(()=>compare(reexpand(invalid),wants,invalid),{name:"AssertionError"});
}
console.log(`PASS: ${cases} generated quadratics (${doubles} double roots), ${witnesses.length} exact witnesses, 3 independent negative controls`);
