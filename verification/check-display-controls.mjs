import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {placeEditorControls} from "../docs/editor.mjs";
const src=name=>readFileSync(new URL("../docs/"+name,import.meta.url),"utf8");
const html=src("index.html"),app=src("app.mjs");
function verifyDisplay(index,js){
  // The calculator form has no nested markup after the output except its
  // message. Checking the literal boundaries also rejects a moved wrapper.
  const start=index.indexOf('class="screen"'),boundary=index.indexOf('<div id="calc-edit-controls"');
  assert.ok(start>=0&&boundary>start);
  const display=index.slice(start,boundary);
  assert.match(display,/<input id="expr"/);
  assert.match(display,/<output id="result"/);
  assert.match(display,/<span id="angle-status"/);
  assert.doesNotMatch(display,/<button\b/);
  assert.match(index.slice(boundary),/<button[^>]+id="angle"/);
  assert.match(js,/mountEditor\(expr,t,\$\("#calc-edit-controls"\)(?:,|\))/);
  assert.match(js,/#angle-status"\)\.textContent=angle\.toUpperCase\(\)/);
}
verifyDisplay(html,app);
assert.throws(()=>verifyDisplay(html.replace('<span id="angle-status"','<button id="angle-status"'),app),{name:"AssertionError"});
assert.throws(()=>verifyDisplay(html,app.replace('mountEditor(expr,t,$("#calc-edit-controls"),','mountEditor(expr,t,null,')),{name:"AssertionError"});
for(const tab of ["calc","algebra","graph"]) {
  const toolbar={},calls=[],field={after:x=>calls.push(["near-field",x])},
    outside={prepend:x=>calls.push(["keypad",x])};
  placeEditorControls(field,toolbar,tab==="calc"?outside:null);
  assert.deepEqual(calls,[[tab==="calc"?"keypad":"near-field",toolbar]]);
}
console.log("Calculator display is control-free; routing verified for three tabs and two rejected mutations.");
