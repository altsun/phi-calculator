import assert from "node:assert/strict";
import { approximateEquation, solveEquation, parse, evaluate, formatIntervalRoot, replayGrammar,
  HISTORY_GRAMMAR, LEGACY_GRAMMAR } from "../docs/math.mjs";
import { templateKey, keypadKey, glyphSelection, visualParts } from "../docs/editor.mjs";

let wraps=0;
for(const left of ["x","π","Ans","2","(3)","sin(3)"]){
  for(const [pattern,replacement,expected] of [
    ["sqrt(□)",null,2],["abs(□)",null,4],["log(□,□)","2",2],
  ]){
    const original=left+"(4)";
    const edited=templateKey(original,original.length,original.length,pattern);
    const done=replacement ? keypadKey(edited.value,edited.start,edited.end,replacement).value:edited.value;
    const env={x:5,ans:7,angle:"rad"};
    assert.ok(Math.abs(+evaluate(parse(done),env)-+evaluate(parse(left),env)*expected)<1e-11,done);
    assert.equal(done.startsWith(left),true);
    wraps++;
  }
}
assert.equal(templateKey("(4)",3,3,"sqrt(□)").value,"sqrt((4))");
assert.deepEqual(keypadKey("(1)",3,3,"⌫"),{value:"(1",start:2,end:2});
assert.deepEqual(keypadKey("(1)/(2)",6,6,"⌫"),{value:"(1)/(□)",start:5,end:6});
for(const left of [-200,0,70,1000])for(let width=1;width<10;width++){
  const g={left,right:left+width,from:5,to:8,hole:false};
  assert.deepEqual(glyphSelection(g,left+width*.25,99),[5,5]);
  assert.deepEqual(glyphSelection(g,left+width*.75,99),[8,8]);
  assert.deepEqual(glyphSelection({...g,hole:true},left,99),[5,8]);
}
assert.deepEqual(glyphSelection(null,42,12),[12,12]);
for(const raw of ["||x||","|||x|||","| |x| + 2 |"]){
  const showing=visualParts(raw);
  assert.equal(showing.length,1);assert.equal(showing[0].raw,raw);
  assert.equal(showing[0].tree[0],"fn");assert.equal(showing[0].tree[2][0],parse(raw)[2][0]);
}
assert.equal(visualParts("||")[0].tree[2].virtual,true);
for(const expr of ["x^7*x^7=1","1e150*1e150*x=1e150*1e150","x^16=2","1e308+x=2"])
  assert.equal(solveEquation(expr).kind,"unsupported");
for(const expr of ["1/0=2","sqrt(x)=1/0","log(1,x)=3","x^=2"])assert.throws(()=>solveEquation(expr));
assert.deepEqual(approximateEquation("abs(x)+1e308=-1e308",-1,1),{kind:"approximate",roots:[]});
for(const raw of ["abs(x)+1e-12=0","sqrt(x^2)+1e-12=0","1/(x-0.1)=0","floor(x)=0.5"])
  assert.deepEqual(approximateEquation(raw,-1,1),{kind:"approximate",roots:[]},raw);
assert.deepEqual(approximateEquation("abs(x)=0",-1,1),{kind:"approximate",roots:[0]});
assert.deepEqual(approximateEquation("x=0",0,1),{kind:"approximate",roots:[0]});
assert.deepEqual(approximateEquation("x=1",0,1),{kind:"approximate",roots:[1]});
assert.equal(approximateEquation("sqrt(x)=1",-4,-1).kind,"noDomain");

let brackets=0;
for(const scale of ["1e-200","1","1e200","1e300"]){
  for(const target of [0.03125,0.078125,0.2,0.5,0.75,0.90625]){
    const out=approximateEquation(`${scale}*(x-${target})=0`,0,1);
    assert.equal(out.kind,"approximate");
    assert.equal(out.roots.length,1);
    assert.ok(Math.abs(out.roots[0]-target)<1e-9);
    brackets++;
  }
}
const small=approximateEquation("x+sin(0)=1e-15",5e-16,2e-8).roots[0];
assert.ok(small>5e-16&&small<2e-8);
for(const x of [small,1e-300,-1e-300,Number.MIN_VALUE,-Number.MIN_VALUE,1.9999999999999998,1e308,0])
  assert.equal(Number(formatIntervalRoot(x)),x);

for(const expression of ["2²³","3³²","(1+1)²²","2²³²"]){
  const grammar=replayGrammar({expression});
  const oldParserInput=expression.replaceAll("²","^2").replaceAll("³","^3");
  assert.equal(grammar,LEGACY_GRAMMAR);
  assert.deepEqual(parse(expression,{grammar}),parse(oldParserInput));
  assert.equal(replayGrammar({expression,grammar:HISTORY_GRAMMAR}),HISTORY_GRAMMAR);
}
assert.equal(String(evaluate(parse("2²³",{grammar:replayGrammar({expression:"2²³"})}))),"256");
assert.equal(String(evaluate(parse("2²³"))),"8388608");

// Counterexamples for the previous splicing, residual and root formatting.
assert.throws(()=>parse("xsqrt((4))"));
assert.notEqual(1e308-(-1e308),1e308/2-(-1e308)/2);
assert.equal(String(Number((Math.abs(small)<1e-14?0:small).toPrecision(12))),"0");
console.log(`${wraps} implicit multiplication cases, 108 placement cases, ${brackets} numerical brackets, plus legacy history and domain regressions passed.`);
