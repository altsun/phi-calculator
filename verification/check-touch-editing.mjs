import assert from "node:assert/strict";
import {editorInputMode,protectTouchClick} from "../docs/editor.mjs";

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


// Bounded browser-event model, not a claim about native browser delivery.
// A focused input losing focus before click replaces the tapped target;
// an unfocused input has no blur to dispatch.
function checkFocusGuard(guard){
  let cases=0,witness=0;
  for(const startFocused of [false,true]){
    for(const gesture of ["tap","cancel","context-menu","mouse"]){
      for(const button of [0,1,2]){
        let prevented=false;
        guard({button,preventDefault(){prevented=true;}},gesture==="tap");
        const targetSurvives=!startFocused||prevented;
        // Independent requirements: never cancel other gestures/buttons;
        // a completed primary touch click must retain its target.
        if(gesture!=="tap"||button!==0)assert.equal(prevented,false,"non-tap default");
        else {
          assert.ok(targetSurvives,"primary tap target lost to blur");
          if(startFocused)witness++;
        }
        cases++;
      }
    }
  }
  assert.equal(witness,1);
  return cases;
}
console.log(`${checkFocusGuard(protectTouchClick)} compatibility-event cases; focused tap reachable.`);
assert.throws(()=>checkFocusGuard(()=>{}),/primary tap target lost/);
assert.throws(()=>checkFocusGuard(event=>event.preventDefault()),/non-tap default/);
