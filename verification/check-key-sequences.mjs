import assert from "node:assert/strict";
import {keypadKey, templateKey, nextSlot, insertTemplate} from "../docs/editor.mjs";
import {parse,evaluate,display,solveEquation} from "../docs/math.mjs";
const patterns={fraction:"(□)/(□)",power:"^(□)",root:"sqrt(□)",log:"log(□,□)",abs:"abs(□)"};
const isTemplate=key=>Object.prototype.hasOwnProperty.call(patterns,key);
const empty={value:"",start:0,end:0};
const atEnd=value=>({value,start:value.length,end:value.length});
function run(keys,state=empty, useTemplate=templateKey, useKey=keypadKey, advance=nextSlot){
  for(const key of keys){
    const {value,start,end}=state;
    if(key==="next")state=advance(value,end);
    else if(isTemplate(key))state=useTemplate(value,start,end,patterns[key]);
    else state=useKey(value,start,end,key);
    assert.ok(state.start>=0&&state.end>=state.start&&state.end<=state.value.length);
    assert.ok(state.value.length<=240);
  }
  return state;
}
const result=v=>display(evaluate(parse(v)));
function verifySequences(useTemplate,useKey,advance){
  let count=0;
  function expect(keys,source,outcome){
    const state=run(keys,empty,useTemplate,useKey,advance);
    assert.equal(state.value,source,keys.join(" → "));
    assert.equal(result(state.value),String(outcome));
    count++;
  }
  for(const n of [1,2,3,4,5,6,7,8,9])for(const d of [1,2,3,4,5,6,7,8,9]){
    const gcd=(a,b)=>b?gcd(b,a%b):a;
    const reduced=gcd(n,d),normal=d/reduced===1?String(n/reduced):`${n/reduced}/${d/reduced}`;
    expect([String(n),"fraction",String(d)],`(${n})/(${d})`,normal);
    expect(["fraction",String(n),"next",String(d)],`(${n})/(${d})`,normal);
    expect([String(n),"fraction",String(d),"⌫",String(d)],`(${n})/(${d})`,normal);
    expect([String(n),"fraction","⌫",String(d)],`(${n})/(${d})`,normal);
    expect(["2","+",String(n),"fraction",String(d)],`2+(${n})/(${d})`,d/reduced===1?2+n/reduced:`${(2*d+n)/reduced}/${d/reduced}`);
    expect([String(n),"power",String(d)],`(${n})^(${d})`,String(BigInt(n)**BigInt(d)));
    expect(["power",String(n),"next",String(d)],`(${n})^(${d})`,String(BigInt(n)**BigInt(d)));
  }
  expect(["9","root"],"sqrt(9)",3);
  expect(["root","9"],"sqrt(9)",3);
  expect(["-","3","abs"],"-abs(3)",-3);
  expect(["abs","-","3"],"abs(-3)",3);
  expect(["8","log","2"],"log(2,8)",3);
  expect(["log","2","next","8"],"log(2,8)",3);
  expect(["1","fraction","2","next","+","3"],"(1)/(2)+3","7/2");
  expect(["1","fraction","2","+","3"],"(1)/(2+3)","1/5");
  expect(["1","fraction","2","next","⌫","⌫","3"],"(1)/(3)","1/3");
  expect(["root","1","fraction","4"],"sqrt((1)/(4))","1/2");
  expect(["log","2","next","8","power","2"],"log(2,(8)^(2))","6");
  return count;
}
const count=verifySequences(templateKey,keypadKey,nextSlot);
assert.throws(()=>verifySequences(insertTemplate,keypadKey,nextSlot),{name:"AssertionError"});
assert.throws(()=>verifySequences(templateKey,(s,a,b,k)=>k==="⌫"?{value:"",start:0,end:0}:keypadKey(s,a,b,k),nextSlot),{name:"AssertionError"});
assert.throws(()=>verifySequences(templateKey,keypadKey,(value)=>atEnd(value)),{name:"AssertionError"});

assert.deepEqual(run(["fraction"],empty),{value:"(□)/(□)",start:1,end:2});
assert.deepEqual(run(["1","fraction"],empty),{value:"(1)/(□)",start:5,end:6});
assert.deepEqual(run(["1","fraction","2"],empty),{value:"(1)/(2)",start:6,end:6});
assert.deepEqual(run(["1","fraction","AC"]),empty);
assert.equal(run(["fraction","4"],{value:"2+1+x",start:3,end:3}).value,"2+(1)/(4)+x");
assert.equal(run(["fraction","3"],{value:"1+2=0",start:0,end:3}).value,"(1+2)/(3)=0");
assert.equal(run(["fraction","4"],atEnd("x=3")).value,"x=(3)/(4)");
assert.equal(solveEquation(run(["fraction","4"],atEnd("x=3")).value).value,"x = 3/4");
assert.equal(run(["fraction","2"],atEnd("f(x)=x+1")).value,"f(x)=x+(1)/(2)");
assert.equal(run(["fraction"],atEnd("x".repeat(240))).value.length,240);
assert.throws(()=>result(run(["1","fraction","0"]).value), /chia cho 0/);
for(const v of ["(□)/(2)","(1)/(□)","log(□,8)","(2)^(□)"])assert.throws(()=>result(v));
console.log(`${count} modelled keypad sequences passed, plus selections and nested cases; three regressions rejected.`);
