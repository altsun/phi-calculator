import assert from "node:assert/strict";
import { parse,evaluate,display,algebra,findZeros } from "../docs/math.mjs";

const calc=(src,opt)=>evaluate(parse(src),opt);
let states=0;
for(const a of [-3,-1,0,1,3]) for(const b of [1,2,3,6])
for(const c of [-3,-1,0,1,3]) for(const d of [1,2,3,6]) {
  const A=BigInt(a), B=BigInt(b), C=BigInt(c), D=BigInt(d);
  for(const [op,n,den] of [["+",A*D+B*C,B*D],["-",A*D-B*C,B*D],["*",A*C,B*D],["/",A*D,B*C]]){
    const src=`(${a}/${b})${op}(${c}/${d})`;
    if(den===0n)assert.throws(()=>calc(src));
    else {const q=calc(src);assert.equal(q.n*den,n*q.d);assert(q.d>0n);}
    states++;
  }
}
for(const [s,v] of [["-2^2","-4"],["2^3^2","512"],["2^-2","1/4"],["1/3+1/6","1/2"],["50%","1/2"],["2(3+4)","14"],["5!","120"],["sqrt(9/16)","3/4"],["0.1+0.2","3/10"]])assert.equal(display(calc(s)),v);
assert(Math.abs(+calc("sin(30)")-.5)<1e-12);
assert(Math.abs(+calc("sin(pi/2)",{angle:"rad"})-1)<1e-12);
for(const s of ["1/0","sqrt(-1)","x","2+","(2","foo(2)","tan(90)", "1;2","2".repeat(241)])assert.throws(()=>calc(s));
assert.equal(algebra("x²−5x+6=0","solve"),"x₁ = 2   ·   x₂ = 3");
assert.equal(algebra("2x+1=0","solve"),"x = -1/2");
assert.equal(algebra("(x+2)(x-3)","expand"),"x^2 − x − 6");
assert.equal(algebra("x^3-4x","factor"),"(x) · (x − 2) · (x + 2)");
assert.equal(algebra("0=0","solve"),"Vô số nghiệm");
assert.equal(algebra("1=0","solve"),"Vô nghiệm");
assert.match(algebra("x^2-2","solve"),/√/);
assert.throws(()=>algebra("x/x","expand"));
const roots=findZeros(x=>(x-2)*(x-3),-4,6).roots;
assert.equal(roots.length,2); assert(Math.abs(roots[0]-2)<1e-6&&Math.abs(roots[1]-3)<1e-6);
assert.equal(findZeros(x=>1/(x-.27),-2,2).roots.length,0);
const tangent=findZeros(x=>(x-.2718)**2,-2,2).roots;
assert.equal(tangent.length,1); assert(Math.abs(tangent[0]-.2718)<1e-6);
assert(findZeros(()=>0,-1,1).coincident);
for(const changed of [
  ()=>{const q=calc("1/3+1/6");assert.equal(q.n*3n,2n*q.d);},
  ()=>assert.equal(display(calc("-2^2")),"4"),
  ()=>assert.equal(findZeros(x=>1/(x-.27),-2,2).roots.length,1),
])assert.throws(changed,{name:"AssertionError"});
console.log(`${states} exact arithmetic states; algebra, parser and graph checks passed; 3 negative controls rejected.`);
