import assert from "node:assert/strict";
import {approximateEquation, evaluate, HISTORY_GRAMMAR, LEGACY_GRAMMAR, parse,
  replayGrammar, solveEquation} from "../docs/math.mjs";
import {visualParts} from "../docs/editor.mjs";

let vectors=0;
for(const count of [1,2,40,41,59,60]){
  for(const [digits,expected] of [["²²",16n],["²³",256n],["³²",512n]]){
    const expression=Array(count).fill("2"+digits).join("+");
    const legacy={expression};
    assert.equal(replayGrammar(legacy),LEGACY_GRAMMAR);
    assert.equal(String(evaluate(parse(expression,{grammar:replayGrammar(legacy)}))),String(BigInt(count)*expected));
    const visual=visualParts(expression,LEGACY_GRAMMAR)[0];
    assert.equal(visual.raw,expression);
    assert.deepEqual([visual.tree.from,visual.tree.to],[0,expression.length]);
    vectors++;
    const fresh={expression,grammar:HISTORY_GRAMMAR};
    assert.equal(replayGrammar(fresh),HISTORY_GRAMMAR);
    const exponent=BigInt(digits.replaceAll("²","2").replaceAll("³","3"));
    assert.equal(String(evaluate(parse(expression,{grammar:replayGrammar(fresh)}))),String(BigInt(count)*(2n**exponent)));
    vectors++;
  }
}
const long=Array(60).fill("1²³").join("+");
assert.equal(long.length,239);
assert.throws(()=>parse(long.replaceAll("²","^2").replaceAll("³","^3")),/240/);
assert.throws(()=>parse(long+"+1",{grammar:LEGACY_GRAMMAR}),/240/);
assert.equal(solveEquation("x+2²³=257",LEGACY_GRAMMAR).value,"x = 1");
assert.equal(solveEquation("x+2²³=257").kind,"unsupported");
assert.equal(approximateEquation("ln(x)=ln(x)",-1,1).kind,"indeterminate");
assert.equal(approximateEquation("sqrt(x)=sqrt(x)",-2,-1).kind,"noDomain");
assert.equal(approximateEquation("ln(x)=0",0.5,1.5).kind,"approximate");
assert.equal(approximateEquation("1e150+abs(x)+1e-18=1e150",-1,1).kind,"approximate");
assert.equal(approximateEquation("x=x",-1,1).kind,"indeterminate");
console.log(`${vectors} length/grammar vectors passed; legacy expansion rejected; five domain cases passed.`);
