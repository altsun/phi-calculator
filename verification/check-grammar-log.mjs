import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {evaluate, parse, HISTORY_GRAMMAR, LEGACY_GRAMMAR, replayGrammar, trackHistoryGrammar} from "../docs/math.mjs";

const expression="2²³";
const actions=["restore","editPair","nativeClear","keypadClear","toggle"];
function pick(tracker, word){
  let grammar=HISTORY_GRAMMAR,source="",legacy=false,raw=false;
  for(const action of word){
    if(action==="toggle")raw=!raw;
    if(action==="restore"){
      source=expression;legacy=true;grammar=replayGrammar({expression});
    }
    if(action==="nativeClear"||action==="keypadClear"){
      source="";legacy=false;grammar=tracker(grammar,source,raw);
    }
    if(action==="editPair"){
      source=expression;grammar=tracker(grammar,source,raw);
    }
  }
  return !source||String(evaluate(parse(source,{grammar})))===(legacy?"256":"8388608");
}
let states=0,bad=0;
for(const a of actions)for(const b of actions)for(const c of actions)for(const d of actions)for(const e of actions){
  const sequence=[a,b,c,d,e];
  assert.equal(pick(trackHistoryGrammar,sequence),true,sequence.join(","));
  if(!pick((g,s,raw)=>raw?g:trackHistoryGrammar(g,s),sequence))bad++;
  states++;
}
assert.ok(bad>0);
assert.equal(trackHistoryGrammar(LEGACY_GRAMMAR,"x"),HISTORY_GRAMMAR);
const app=readFileSync(new URL("../docs/app.mjs",import.meta.url),"utf8");
assert.match(app,/\[expr,poly\]\)field\.addEventListener\("input",\(\)=>sourceChanged\(field\)\)/);
assert.match(app,/expr\.value=change\.value;sourceChanged\(expr\)/);
let vectors=0;
for(const approx of [false,true]){
  for(const side of ["+","-"]){
    for(const n of [16,17,18,20,50,100,149]){
      for(const a of [1,2,3]){
        const v=`(1${side}${a}e-${n})`;
        const l=(x)=>evaluate(parse(x),{approx});
        // Independent exact identities log_v(v)=1 and log_v(1)=0.
        assert.equal(l(`log(${v},${v})`),1);
        assert.equal(Math.abs(l(`log(${v},1)`)),0);
        assert.throws(()=>l(`log(1,${v})`));
        assert.throws(()=>l(`log(${v},0)`));
        vectors+=4;
      }
    }
  }
  assert.equal(evaluate(parse("log(0.5,0.25)"),{approx}),2);
  assert.ok(Math.abs(evaluate(parse("log(1+1e-18,1+2e-16)"),{approx})-200)<1e-12);
  assert.equal(evaluate(parse("log(1+1e-18*x,1+1e-18*x)"),{approx,x:2}),1);
}
assert.equal(1+1e-18,1); // the float-only mutant rejects this legal base
console.log(`${states} input sequences, ${bad} renderer-only mutants rejected, and ${vectors} rational log checks passed.`);
