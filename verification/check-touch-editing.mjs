import assert from "node:assert/strict";
import {editorInputMode} from "../docs/editor.mjs";

const events=["tap","blur","toggle","mouse","input","cancel"];
const reference={
  math:{tap:"touch",toggle:"text"},
  touch:{blur:"math",toggle:"text"},
  text:{toggle:"math"},
};
function check(step){
  let count=0;
  const seen=new Set();
  function visit(mode,expected,depth){
    seen.add(mode);
    if(!depth)return;
    for(const event of events){
      const next=step(mode,event);
      const oracle=reference[expected][event]??expected;
      assert.equal(next,oracle,`transition ${expected} + ${event}`);
      count++;
      visit(next,oracle,depth-1);
    }
  }
  visit("math","math",5);
  assert.equal(seen.size,3);
  return count;
}
const count=check(editorInputMode);
for(const mutation of [
  (m,e)=>e==="tap"?m:editorInputMode(m,e),
  (m,e)=>e==="blur"?m:editorInputMode(m,e),
  (m,e)=>e==="blur"?"math":editorInputMode(m,e),
  (m,e)=>e==="mouse"?"touch":editorInputMode(m,e),
])assert.throws(()=>check(mutation),{name:"AssertionError",message:/transition/});
console.log(`${count} bounded mode transitions; 3 reachable states; 4 rejected negative controls.`);
