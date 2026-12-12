import assert from "node:assert/strict";
import { parse, evaluate, solveEquation } from "../docs/math.mjs";
import { visualParts } from "../docs/editor.mjs";

const marked=(node,kind)=>Array.isArray(node)&&(
  kind==="hole" ? node[0]==="hole"&&node.virtual===true||node.some(n=>marked(n,kind)) :
  kind==="power" ? node[0]==="op"&&node[1]==="^"||node.some(n=>marked(n,kind)) :
  node[0]===kind||node[1]===kind||node.some(n=>marked(n,kind))
);

function verifyDraft(layout, strict){
  let cases=0;
  for(const stem of ["(x)^(2)-5x","3^5", "x²", "sqrt(3^2)", "(1/(3^2))", "log(2,x^2)", "|x^2-1|"])
    for(const tail of ["+","-","*","/","^"," + ("," + sqrt("," + log(2,","   +  "]){
      const raw=stem+tail,parts=layout(raw);
      assert.equal(parts.map(p=>p.raw).join(""),raw);
      assert.equal(parts.length,1);
      assert.ok(marked(parts[0].tree,"power"),raw);
      assert.ok(marked(parts[0].tree,"hole"),raw);
      assert.throws(()=>strict(raw),undefined,raw);
      cases++;
    }
  for(const [raw,kind] of [["3^","power"],["1/","/"],["sqrt(2x+","sqrt"],["sqrt()","sqrt"],
    ["log(2,","logbase"],["log(,8)","logbase"],["|x-","abs"],["-","neg"]]){
    const parts=layout(raw);
    assert.equal(parts.map(p=>p.raw).join(""),raw);
    assert.ok(marked(parts[0].tree,kind),raw);
    assert.ok(marked(parts[0].tree,"hole"),raw);
    assert.throws(()=>strict(raw),undefined,raw);
    cases++;
  }
  return cases;
}

const count=verifyDraft(visualParts,parse);
const strictOnly=source=>{try{return [{raw:source,offset:0,tree:parse(source,{visual:true})}];}
  catch{return [{raw:source,offset:0,tree:null}];}};
assert.throws(()=>verifyDraft(strictOnly,parse),{name:"AssertionError"});
assert.throws(()=>verifyDraft(visualParts,s=>parse(s,{visual:true,partial:true})),{name:"AssertionError"});

let prefixes=0;
for(const full of ["(x)^(2)-5x+6=0","3^5+2","1/(x+2)","log(2,x^2)","sqrt((1)/(4))","abs(2x-3)=5","3^2 + @","x²+=0"]){
  for(let n=0;n<=full.length;n++){
    const raw=full.slice(0,n),parts=visualParts(raw);
    assert.equal(parts.map(x=>x.raw).join(""),raw);
    let consumed=0;
    for(const {raw:chunk,offset,tree} of parts){
      assert.equal(offset,consumed);
      consumed+=chunk.length;
      function offsets(t){
        assert.ok(t.from>=0&&t.to>=t.from&&t.to<=chunk.length);
        if(t.virtual)assert.equal(t.from,t.to);
        for(const child of t.filter(Array.isArray)){
          assert.ok(t.from<=child.from&&child.to<=t.to);offsets(child);
        }
      }
      if(tree)offsets(tree);
    }
    assert.equal(consumed,raw.length);
    prefixes++;
  }
}
assert.deepEqual(visualParts("3^2+@").map(x=>[x.raw,!!x.tree]),[["3^2+",true],["@",false]]);
assert.throws(()=>evaluate(parse("3^2+")));
assert.throws(()=>solveEquation("x^2+=0"));
assert.equal(+evaluate(parse("3^2+1")),10);
console.log(`${count} structured incomplete cases, ${prefixes} typing prefixes, two rejected controls; strict evaluation remains unchanged.`);
