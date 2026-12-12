import assert from "node:assert/strict";
import {approximateEquation, evaluate, parse, solveEquation} from "../docs/math.mjs";

const none={kind:"approximate",roots:[]};
let cases=0,oldFalseRoots=0;
// Independent oracle: the residual of base+|x-k|+p/10^n=base is
// strictly positive over the entire real line for p>0. No JS tolerance
// or calculator evaluator participates in that proof.
for(const base of [1,10,100]){
  for(const center of [-1,-0.5,0,0.5,1]){
    for(const digits of [17,18,19,20]){
      for(const units of [1,2,3]){
        const denom=10n**BigInt(digits);
        assert.ok(BigInt(units)>0n&&BigInt(units)<denom);
        const offset=`${units}e-${digits}`;
        const shape=`abs(x-(${center}))`;
        for(const expression of [`${base}+${shape}+${offset}=${base}`,`${base}=${base}+${shape}+${offset}`]){
          assert.equal(solveEquation(expression).kind,"unsupported",expression);
          assert.deepEqual(approximateEquation(expression,-1,1),none,expression);
          cases++;
        }
        if(base+Math.abs(center-center)+Number(offset)===base)oldFalseRoots++;
      }
    }
    // Removing the strict offset gives exactly one root at the sampled center,
    // including either endpoint. Reject a "discard all ties" implementation.
    const trueExpr=`${base}+abs(x-(${center}))=${base}`;
    assert.deepEqual(approximateEquation(trueExpr,-1,1),{kind:"approximate",roots:[center]},trueExpr);
    cases++;
  }
}
assert.equal(oldFalseRoots,180);
assert.deepEqual(approximateEquation("1+sin(x)^2+1e-18=1",-1,1),none);
assert.deepEqual(approximateEquation("ln(x)=0",0.5,1.5),{kind:"approximate",roots:[1]});
assert.ok(Math.abs(approximateEquation("ln(x)=1",0,4).roots[0]-Math.E)<1e-12);
assert.deepEqual(approximateEquation("1/(x-0.1)=0",-1,1),none);
assert.deepEqual(approximateEquation("x-1e-15=0",1e-15,1),{kind:"approximate",roots:[1e-15]});
assert.throws(()=>evaluate(parse("(1+1e-18)!")));
assert.equal(String(evaluate(parse("3!"))),"6");
console.log(`${cases} exact-oracle vectors passed; float-only equality accepts ${oldFalseRoots} deliberately false candidates.`);
