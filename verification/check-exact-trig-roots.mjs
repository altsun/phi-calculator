import assert from "node:assert/strict";
import {mkdtemp, readFile, writeFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import * as math from "../docs/math.mjs";

// Independent oracle: reduce a sixth-turn to the acute angle using reflection
// and odd/even symmetry. Derive the rational values from unit-circle geometry
// (0, 30, 60, 90 degrees), not the production residue lookup or Math.sin/cos.
const modulo=(k,n)=>((k%n)+n)%n;
function oracle(f,k){
  if(f==="tan"){
    if(k%2!==0)return [k%4===1||k%4===-3?1n:-1n,1n];
    return k%4===0?[0n,1n]:null; // even quarter-turn: zero or pole
  }
  if(f==="sin"){
    const turn=modulo(k,12), sign=turn>=6?-1n:1n;
    const acute=Math.min(turn%6,6-turn%6);
    if(acute===0)return [0n,1n];
    if(acute===1)return [sign,2n];
    if(acute===3)return [sign,1n];
    return null; // sqrt(3)/2 is not rational
  }
  const turn=modulo(k,12), angle=Math.min(turn,12-turn);
  if(angle===0)return [1n,1n];
  if(angle===6)return [-1n,1n];
  if(angle===3)return [0n,1n];
  if(angle===2)return [1n,2n];
  if(angle===4)return [-1n,2n];
  return null;
}
const exact=(roots)=>({kind:"approximate",roots});
const noRoots=exact([]);
const source=await readFile(new URL("../docs/math.mjs",import.meta.url),"utf8");
const work=await mkdtemp(join(tmpdir(),"phi-exact-trig-"));
let proofs=0,roots=0,rejections=0,controls=0,evidenceStates=0;

// Test the private proof evaluator without adding a public calculator API.
// The only instrumentation is an export in an isolated temporary module.
async function load(name,code){
  const file=join(work,`${name}.mjs`);
  await writeFile(file,code+"\nexport {exactIntervalValue as proofValue, intervalEvidence};\n");
  return import(pathToFileURL(file).href);
}
const expectQ=(q,n,d,label)=>{
  assert.equal(q.n*d,n*q.d,label);
  assert.ok(q.d>0n,label);
};
const solve=(m,expr,a,b,expected)=>assert.deepEqual(m.approximateEquation(expr,a,b),expected,expr);
const verifyNoFloat=(m)=>{
  const original=[Math.sin,Math.cos,Math.tan];
  try{
    Math.sin=Math.cos=Math.tan=()=>{throw Error("floating trig in proof");};
    for(const f of ["sin","cos","tan"]){
      const divisor=f==="tan"?4:6;
      // Every residue class repeated in both directions; exact angle is k*pi/d.
      for(let k=-36;k<=36;k++){
        const expr=`${f}((${k})*pi/${divisor}+x-1/2)`;
        const q=oracle(f,k), at=new m.Q(1n,2n);
        if(q)expectQ(m.proofValue(m.parse(expr),at),...q,expr);
        else assert.throws(()=>m.proofValue(m.parse(expr),at),undefined,expr);
        proofs++;
      }
    }
    for(const [expr,n,d] of [
      ["cos(x)",1n,1n],["sin(x)",0n,1n],["tan(x)",0n,1n],
      ["cos(pi-pi+x)",1n,1n],["cos(sin(x))",1n,1n],
      ["sin(pi/6)+cos(pi/3)",1n,1n],["tan(-pi/4)",-1n,1n],
      ["sqrt(cos(x))/2",1n,2n],["(cos(x)+2)!",6n,1n],
      ["1+sin(x)^2+1e-18",1000000000000000001n,1000000000000000000n],
    ]){
      expectQ(m.proofValue(m.parse(expr),new m.Q(0n)),n,d,expr);
      proofs++;
    }
    for(const expr of ["cos(1e-18)","cos(pi+1e-18)","cos(3.141592653589793)",
      "tan(pi/2)","tan(-3*pi/2)","cos(e-e)","(cos(1e-18))!",
      "(1+1e-18)!","(sin(pi/3))^2","sin(pi^2)","cos(0/0)",
      "0*ln(-1)","sqrt(-1)","cos(1e-151)","cos((1e150)^128)"]){
      assert.throws(()=>m.proofValue(m.parse(expr),new m.Q(0n)),undefined,expr);
      proofs++;
    }
  }finally{[Math.sin,Math.cos,Math.tan]=original;}
};

// Exhaust the three proof outcomes and every ordered pair of these finite
// representatives. The classification depends only on equality/order and
// exact proof status; magnitudes include underflow-scale and overflow-scale.
function verifyEvidence(m){
  const finite=[-Number.MAX_VALUE,-1,-Number.MIN_VALUE,0,Number.MIN_VALUE,1,Number.MAX_VALUE];
  for(const u of finite)for(const v of finite)for(const equal of [true,false,null]){
    const magnitude=Number.isFinite(u-v)?Math.abs(u-v):Math.abs(u/2-v/2);
    const evidence=m.intervalEvidence(u,v,magnitude,equal);
    assert.equal(evidence.confirmed===true,equal===true);
    if(equal===true){assert.equal(evidence.sign,0);assert.equal(evidence.magnitude,0);}
    else if(u===v){assert.equal(evidence.sign,equal===false?null:0);assert.equal(evidence.confirmed,false);}
    else assert.equal(evidence.sign,Math.sign(u-v));
    evidenceStates++;
  }
}

function verifyRoots(m){
  // (f(theta+t)-v)^2 has exactly one zero on |t|<=1/8 for
  // the listed rational values: f is strictly monotonic locally, or at a
  // unique extremum. The interval stays away from every tangent pole.
  for(const f of ["sin","cos","tan"]){
    const divisor=f==="tan"?4:6;
    for(let k=-12;k<=12;k++){
      const target=oracle(f,k);
      if(!target)continue;
      for(const c of [-0.5,0,0.5]){
        const [n,d]=target;
        const value=`(${n}/${d})`;
        const theta=`(${k})*pi/${divisor}+x-(${c})`;
        const expr=`(${f}(${theta})-${value})^2`;
        for(const equation of [`${expr}=0`,`0=${expr}`]){
          solve(m,equation,c-0.125,c+0.125,exact([c]));
          roots++;
        }
        // Strictly positive residual for all real points in its domain.
        // Rational 1e-18 is not zero even when added to floating 1.
        for(const equation of [`1+${expr}+1e-18=1`,`1=1+${expr}+1e-18`]){
          solve(m,equation,c-0.125,c+0.125,noRoots);
          rejections++;
        }
      }
    }
  }
  for(const [expr,a,b,c] of [
    ["cos(x)=1",-1,1,0],["1=cos(x)",-1,1,0],
    ["cos(x)=1",0,1,0],["cos(x)=1",-1,0,0],
    ["cos(x-0.5)=1",-1,1,0.5],["cos(2*x+1)=1",-1,1,-0.5],
    ["cos(pi+x)=-1",-1,1,0],["sin(pi+x)^2=0",-1,1,0],
    ["sin(x)^2=0",-1,1,0],["tan(x)^2=0",-1,1,0],
    ["cos(sin(x))=1",-1,1,0],["1+abs(x)=1",-1,1,0],
    ["x-1e-15=0",1e-15,1,1e-15],["sqrt(x^2)=0",-1,1,0],
    ["sin(pi+x)=0",-0.125,0.125,0],
  ]){solve(m,expr,a,b,exact([c]));roots++;}
  // These examples either have no real root or no root at the sampled 0.
  // Some have an off-grid real root: [] means no candidate found, not none exists.
  for(const [expr,a,b] of [
    ["cos(x)=1+1e-18",-1,1], ["1+sin(x)^2+1e-18=1",-1,1],
    ["cos(x+1e-18)=1",-1,1], ["cos(pi+x+1e-18)=-1",-1,1],
    ["cos(x+3.141592653589793)=-1",-1,1],
    ["cos(x)=1-1e-18",-1,1], ["x+cos(0)=1+1e-18",-1,1],
    ["1=1+abs(x)+1e-18",-1,1], ["abs(x)+1e-12=0",-1,1],
    ["tan(pi/2+x)^2=0",-0.5,0.5], ["(cos(x+1e-18)-1)^2=0",-1,1],
    ["1/(x-0.1)=0",-1,1], ["cos(x)=1",0.01,1],
    ["(sin(pi/3+x)-0.8660254037844386)^2=0",-0.125,0.125],
    ["(cos(x+1e-18))!=1",-1,1],
  ]){
    const result=m.approximateEquation(expr,a,b);
    assert.ok(["approximate","indeterminate","noDomain"].includes(result.kind),expr);
    if(result.kind==="approximate")assert.deepEqual(result.roots,[],expr);
    else assert.equal(result.roots,undefined,expr);
    rejections++;
  }
  assert.equal(m.approximateEquation("cos(0)+x=1+x",-1,1).kind,"indeterminate");
  assert.equal(m.approximateEquation("sqrt(x)=1",-4,-1).kind,"noDomain");
  assert.equal(m.approximateEquation("cos(x)=1",1,-1).kind,"badInterval");
  solve(m,"ln(x)=0",0.5,1.5,exact([1]));
  assert.ok(Math.abs(m.approximateEquation("ln(x)=1",0,4).roots[0]-Math.E)<1e-12);
  const small=m.approximateEquation("x+sin(0)=1e-15",5e-16,2e-8).roots[0];
  assert.ok(small>5e-16&&small<2e-8);
  for(const scale of ["1e-200","1","1e200","1e300"]){
    for(const target of [0.03125,0.078125,0.2,0.5,0.75,0.90625]){
      const result=m.approximateEquation(`${scale}*(x-${target})=0`,0,1);
      assert.equal(result.kind,"approximate");assert.equal(result.roots.length,1);
      assert.ok(Math.abs(result.roots[0]-target)<1e-9);
      controls++;
    }
  }
  assert.equal(m.solveEquation("cos(x)=1").kind,"unsupported");
  // Normal calculator evaluation must still be numeric and use its angle mode.
  assert.equal(typeof m.evaluate(m.parse("cos(0)")),"number");
  assert.ok(Math.abs(m.evaluate(m.parse("sin(30)"))-.5)<1e-12);
  assert.ok(Math.abs(m.evaluate(m.parse("sin(pi/2)"),{angle:"rad"})-1)<1e-12);
}

try{
  const m=await load("proof",source);
  verifyNoFloat(m);
  verifyEvidence(m);
  verifyRoots(math);
  const mutants=[
    ["no-trig-proof", "return trig(f,a[1]);", "return unknown();",
      m=>solve(m,"cos(x)=1",-1,1,exact([0]))],
    ["float-ties-are-proof", "confirmed:false};", "confirmed:true};",
      m=>solve(m,"cos(x+1e-18)=1",-1,1,noRoots)],
    ["ignore-rational-angle", "if(a[0].n!==0n)return unknown();", "// deliberately ignore nonzero rational part",
      m=>solve(m,"cos(x+1e-18)=1",-1,1,noRoots)],
    ["wrong-cosine-shift", 'f==="cos"?3n:0n', 'f==="cos"?9n:0n',
      m=>solve(m,"cos(x)=1",-1,1,exact([0]))],
    ["false-tie-extends-bracket", "sign:equal===false?null:0", "sign:0",
      m=>solve(m,"x+cos(0)=1+1e-18",-1,1,noRoots)],
    ["no-proof-for-nonzero-residual", "u===v||magnitude<=4*Number.EPSILON*Math.max(1,Math.abs(u),Math.abs(v))", "u===v",
      m=>solve(m,"sin(pi+x)^2=0",-1,1,exact([0]))],
    ["tangent-pole-is-zero", "tangent?[0,1,null,-1]", "tangent?[0,1,0,-1]",
      m=>assert.throws(()=>m.proofValue(m.parse("tan(pi/2)"),new m.Q(0n)))],
  ];
  for(const [name,before,after,check] of mutants){
    assert.equal(source.split(before).length,2,`${name}: mutation must match exactly once`);
    const mutant=await load(name,source.replace(before,after));
    check(m); // positive control: the same assertion passes on real code
    assert.throws(()=>check(mutant),{name:"AssertionError"},name);
    console.log(`Rejected mutant: ${name}`);
  }
  console.log(`${proofs} exact proof/domain vectors; ${evidenceStates} evidence states; ${roots} sampled-root vectors; ${rejections} rejection vectors; ${controls} bracket controls; ${mutants.length} mutants rejected.`);
}finally{await rm(work,{recursive:true,force:true});}
