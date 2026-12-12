import assert from "node:assert/strict";
import {parse, evaluate, polynomial} from "../docs/math.mjs";
import {templates, keypadKey, nextSlot, templateKey, visualParts} from "../docs/editor.mjs";

const actions = [
  ...templates.map(([,pattern]) => state => templateKey(state.value,state.start,state.end,pattern)),
  ...["1","2","+","−","⌫","AC","@"].map(key => state => keypadKey(state.value,state.start,state.end,key)),
  state => nextSlot(state.value,state.end),
];
const seeds = [{value:"",start:0,end:0},{value:"3^5",start:3,end:3},
  {value:"1/2",start:2,end:3},{value:"x^2+1=0",start:5,end:5}];
function invariant(state, draw, compute) {
  const {value,start,end}=state;
  assert.ok(Number.isInteger(start)&&Number.isInteger(end)&&0<=start&&start<=end&&end<=value.length);
  assert.ok(value.length<=240);
  let offset=0;
  for(const part of draw(value)){
    assert.equal(part.offset,offset);
    assert.equal(part.raw,value.slice(offset,offset+part.raw.length));
    offset+=part.raw.length;
    if(!part.tree)continue;
    assert.throws(()=>compute(part.tree), {message:"Biểu thức chưa hoàn chỉnh."});
    function spans(node){
      assert.ok(Number.isInteger(node.from)&&Number.isInteger(node.to)&&node.from>=0&&node.to>=node.from&&node.to<=part.raw.length);
      if(node.virtual)assert.equal(node.from,node.to);
      for(const child of node.filter(Array.isArray)){
        assert.ok(node.from<=child.from&&child.to<=node.to);
        spans(child);
      }
    }
    spans(part.tree);
  }
  assert.equal(offset,value.length);
  if(value.includes("□"))assert.throws(()=>parse(value),undefined,value);
}
let frontier=seeds,transitions=0;
const seen=new Set(seeds.map(x=>JSON.stringify(x)));
for(let depth=0;depth<4;depth++){
  const discovered=[];
  for(const state of frontier)for(const step of actions){
    const result=step(state);transitions++;
    const key=JSON.stringify(result);
    if(seen.has(key))continue;
    seen.add(key);discovered.push(result);
    invariant(result,visualParts,evaluate);
  }
  frontier=discovered;
}
for(const source of ["1","3^5","(x)^(2)-5x+","sqrt(9","log(2,","|x-"]){
  const draft=parse(source,{visual:true,partial:true});
  assert.throws(()=>polynomial(draft),{message:'Biểu thức chưa hoàn chỉnh.'});
  assert.throws(()=>evaluate(draft),{message:'Biểu thức chưa hoàn chỉnh.'});
}
assert.equal(+evaluate(parse("3^5")),243);

const chosen=seeds[1];
assert.throws(()=>invariant(chosen,s=>visualParts(s.slice(1)),evaluate),{name:"AssertionError"});
assert.throws(()=>invariant(chosen,visualParts,e=>evaluate(JSON.parse(JSON.stringify(e)))),{name:"AssertionError"});
assert.throws(()=>invariant({...chosen,start:5},visualParts,evaluate),{name:"AssertionError"});
console.log(`${transitions} transitions, ${seen.size} distinct states through four edits; source/span/compute isolation holds, and three weakened controls are rejected.`);
