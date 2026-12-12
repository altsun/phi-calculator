import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const source=await readFile(new URL("../docs/math.mjs",import.meta.url),"utf8");
const gate="if(!proofPowerFits(p.n,k)||!proofPowerFits(p.d,k))return unknown();";
assert.equal(source.split(gate).length,2);
const computation="return rational(e.n>=0n?new Q(p.n**k,p.d**k):new Q(p.d**k,p.n**k));";
assert.equal(source.split(computation).length,2);
const evaluatorGate='if(!proofPowerFits(a.n,k)||!proofPowerFits(a.d,k))throw Error("Kết quả chính xác quá lớn.");';
const evaluatorComputation="return b.n>=0n?new Q(a.n**k,a.d**k):new Q(a.d**k,a.n**k);";
assert.equal(source.split(evaluatorGate).length,2);
assert.equal(source.split(evaluatorComputation).length,2);
async function instrument(text){
  const script=text.replace(computation,"powerAttempts++; "+computation)
    .replace(evaluatorComputation,"evaluatorPowerAttempts++; "+evaluatorComputation) +
    "\nlet powerAttempts=0,evaluatorPowerAttempts=0; export {powerAttempts,evaluatorPowerAttempts,proofPowerFits,exactIntervalValue};";
  return import("data:text/javascript,"+encodeURIComponent(script));
}
const m=await instrument(source);
const limit=10n**256n;
// Independent bounded oracle: find the first exponent for which repeated
// multiplication of the smallest number with D digits reaches the limit.
let states=0;
for(let digits=1,smallest=1n;digits<=256;digits++,smallest*=10n){
  let n=1n, firstOversize=129;
  for(let k=1;k<=128;k++){
    n*=smallest;
    if(n>=limit){firstOversize=k;break;}
  }
  for(let k=0;k<=128;k++){
    assert.equal(m.proofPowerFits(smallest,BigInt(k)),k<firstOversize);
    assert.equal(m.proofPowerFits(-smallest,BigInt(k)),k<firstOversize);
    // For admitted inputs the raw power has at most 383 decimal digits.
    if(k<firstOversize&&k)assert.ok(digits*k<=383);
    states+=2;
  }
}
const cases=[
  [10n**255n,1n,"x^1", (10n**255n).toString(),1],
  [10n**255n,1n,"x^2", null,0],
  [1n,10n**255n,"x^-2",null,0],
  [1n,10n**255n,"x^2",null,0],
  [10n**255n,1n,"x^0","1",1],
  [-3n,2n,"x^-3","-8/27",1],
  [0n,1n,"x^2","0",1],
  [0n,1n,"x^-1",null,1],
  [9n*10n**127n,1n,"x^2", (81n*10n**254n).toString(),1],
  [9n*10n**84n,1n,"x^3", (729n*10n**252n).toString(),1],
  [99n*10n**84n,1n,"x^3",null,1],
];
function verifyCases(mod,inputs){
  for(const [n,d,expr,result,attempts] of inputs){
    const before=mod.powerAttempts;
    const call=()=>mod.exactIntervalValue(mod.parse(expr),new mod.Q(n,d)).toString();
    if(result===null)assert.throws(call);
    else { let actual; assert.doesNotThrow(()=>{actual=call();}); assert.equal(actual,result); }
    assert.equal(mod.powerAttempts-before,attempts,"raw power work: "+expr);
  }
}
verifyCases(m,cases);
const before=m.powerAttempts;
assert.deepEqual(m.approximateEquation("(1+1e-150)^64*1e-100=0",-1,1),
  {kind:"approximate",roots:[]});
assert.equal(m.powerAttempts-before,0);
assert.deepEqual(m.approximateEquation("cos(x)=1",-1,1).roots,[0]);
const mutants=[
  [source.replace(gate,""),[cases[1]]],
  [source.replace("||!proofPowerFits(p.d,k)",""),[cases[2],cases[3]]],
  [source.replace("length-1)*k","length)*k"),[cases[0],cases[8]]],
];
for(const [code,inputs] of mutants){
  assert.notEqual(code,source);
  const mutant=await instrument(code);
  assert.throws(()=>verifyCases(mutant,inputs),{name:"AssertionError"});
}
const logExpression="log((1+1e-150)^64,x+2)";
function verifyLogProbe(mod){
  const before=mod.evaluatorPowerAttempts;
  assert.throws(()=>mod.evaluate(mod.parse(logExpression),{x:0,approx:true,angle:"rad"}),
    /Cơ số log/);
  assert.equal(mod.evaluatorPowerAttempts-before,0,"log fallback must not build an oversized power");
}
verifyLogProbe(m);
const generalBefore=m.evaluatorPowerAttempts;
assert.deepEqual(m.approximateEquation(logExpression+"=0",-1,1),{kind:"noDomain"});
assert.equal(m.evaluatorPowerAttempts-generalBefore,0);
assert.deepEqual(m.approximateEquation("log(1+1e-18,x)=0",0.5,1.5).roots,[1]);
assert.equal(m.evaluate(m.parse("(9e127)^2")).toString(),(81n*10n**254n).toString());
assert.throws(()=>m.evaluate(m.parse("(1e150)^2")),/Kết quả chính xác quá lớn/);
const noEvaluatorGate=await instrument(source.replace(evaluatorGate,""));
assert.throws(()=>verifyLogProbe(noEvaluatorGate),{name:"AssertionError"});
console.log(`${states} signed digit/exponent states; ${cases.length} instrumented exact cases; log fallback checked; 4 mutants rejected.`);
