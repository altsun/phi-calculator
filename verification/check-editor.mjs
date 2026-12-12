import assert from "node:assert/strict";
import {parse, solveEquation, approximateEquation, display, evaluate} from "../docs/math.mjs";
import {insertTemplate, visualParts, templates} from "../docs/editor.mjs";

const clean = t => ["group", "positive"].includes(t[0]) ? clean(t[1]) :
  t.map(v => Array.isArray(v) ? clean(v) : v);
const rows=["0","3^5","-3^2","(-3)^2","2^-3^2","1/2x","1/(2x)","(1+2)/(3-4)",
  "√(4/9)","abs(-2)","|x-1|","log(2,8)","log(1/2,8)","log(100)","3⁵","2⁻³","π","sin(30)",
  "2x(x+2)","2.1e-2","1÷3+1÷6","2·x","8/4/2","2^3^2"];
let conversions=0;
for(const literal of rows){
  for(const raw of [literal,`(${literal})`,`+${literal}`,`${literal} = x^2`]){
    const parts=visualParts(raw);
    assert.equal(parts.map(p=>p.raw).join(""),raw);
    let offset=0;
    for(const side of raw.split(/(=)/)){
      let strict=null;
      try{strict=parse(side);}catch{}
      if(strict){
        const p=parts.find(part=>part.offset===offset&&part.raw===side);
        assert.ok(p?.tree,"complete expressions use one structured part");
        assert.deepEqual(clean(p.tree),strict);
        function spans(n){
          assert.ok(n.from>=0&&n.to<=side.length&&n.from<n.to);
          for(const child of n.filter(Array.isArray)){
            assert.ok(n.from<=child.from&&child.to<=n.to);spans(child);
          }
        }
        spans(p.tree);
      }
      offset+=side.length;
    }
    conversions++;
  }
}
for(const p of ["3^","sqrt(","3^(","x   + ?","log(2,","|x","a= =5"]){
  const rendered=visualParts(p);assert.equal(rendered.map(x=>x.raw).join(""),p);
  assert.throws(()=>parse(p));
}
assert.equal(display(evaluate(parse("3⁵"))),"243");
assert.equal(display(evaluate(parse("log(2,8)"))),"3");
assert.equal(display(evaluate(parse("|-4|"))),"4");
assert.throws(()=>evaluate(parse("log(1,8)")));
assert.throws(()=>evaluate(parse("log(2,0)")));
assert.throws(()=>evaluate(parse("log(-2,8)")));
assert.throws(()=>parse("log(□,8)"));
assert.ok(visualParts("log(□,8)")[0].tree);

function verifyEdits(insert){
  let cases=0;
  for(const raw of ["","3","x+1","log(2,x)","a".repeat(240)])
    for(let a=0;a<=(raw.length>20?2:raw.length);a++)
      for(let b=a;b<=(raw.length>20?3:raw.length);b++)
        for(const [,pattern] of templates){
          const inserted=insert(raw,a,b,pattern),unchanged=pattern.length+raw.length-(a===b?0:1)>240;
          assert.equal(inserted.value.slice(0,a),raw.slice(0,a));
          if(unchanged){assert.deepEqual(inserted,{value:raw,start:a,end:b});}
          else{
            const expected=pattern==="^(□)"&&a!==b?`(${raw.slice(a,b)})^(□)`:
              pattern.replace("□",()=>a===b?"□":raw.slice(a,b));
            assert.equal(inserted.value,raw.slice(0,a)+expected+raw.slice(b));
            const pending=expected.indexOf("□");
            assert.equal(inserted.start,a+(pending<0?expected.length:pending));
            assert.equal(inserted.end,inserted.start+(pending<0?0:1));
          }
          cases++;
        }
  return cases;
}
const editCases=verifyEdits(insertTemplate);
assert.throws(()=>verifyEdits((...args)=>({...insertTemplate(...args),start:0,end:0})),{name:"AssertionError"});
assert.throws(()=>verifyEdits((...args)=>({...insertTemplate(...args),value:"3"})),{name:"AssertionError"});

function verifyExact(solve) {
  let cases=0;
  const fn=(kind,a,b,c,base)=>{
    const linear=`${a}*x+${b}`;
    const wrapped=kind==="abs"?`abs(${linear})`:kind==="sqrt"?`sqrt(${linear})`:`log(${base},${linear})`;
    // Independently count and check every solution. These integer/rational
    // affine inputs make each inverse target representable exactly.
    const baseFraction=base===0.5?[1n,2n]:[BigInt(base??1),1n];
    const exponent=BigInt(Math.abs(c));
    const logTarget=c<0?[baseFraction[1]**exponent,baseFraction[0]**exponent]:
      [baseFraction[0]**exponent,baseFraction[1]**exponent];
    const pairs=kind==="abs"?(c<0?[]:c===0?[[0n,1n]]:[[-BigInt(c),1n],[BigInt(c),1n]]):
      kind==="sqrt"?(c<0?[]:[[BigInt(c*c),1n]]):[logTarget];
    for(const flipped of [false,true]){
      const result=solve(flipped?`${c}=${wrapped}`:`${wrapped}=${c}`);
      assert.equal(result.kind,"exact");
      if(!pairs.length){assert.equal(result.value,"Vô nghiệm");assert.equal(result.roots,undefined);}
      else{
        assert.equal(result.roots.length,pairs.length);
        const ordered=pairs.map(([n,d])=>{
          const numerator=n-BigInt(b)*d,denominator=BigInt(a)*d;
          return denominator<0n?[-numerator,-denominator]:[numerator,denominator];
        }).sort(([a,b],[c,d])=>a*d<c*b?-1:a*d>c*b?1:0);
        result.roots.forEach((q,i)=>{
          const [numerator,denominator]=ordered[i];
          assert.equal(q.n*denominator,numerator*q.d);
        });
      }
      cases++;
    }
  };
  for(const a of [-3,-2,-1,1,2,3])for(let b=-2;b<=2;b++)for(let c=-3;c<=4;c++){
    fn("abs",a,b,c);fn("sqrt",a,b,c);
    for(const base of [0.5,2,3])fn("log",a,b,c,base);
  }
  return cases;
}
const exactCases=verifyExact(solveEquation);
assert.throws(()=>verifyExact(()=>({kind:"unsupported"})),{name:"AssertionError"});
for(const expr of ["sqrt(x^2)=x+1","log(2,x)=1/2","abs(x^2)=4","ln(x)=2","log(1,x)=3"])
  assert.equal(solveEquation(expr).kind,"unsupported",expr);
for(const expr of ["3^=","x=1=2","sqrt(□)=2"]) assert.throws(()=>solveEquation(expr),undefined,expr);
const approx=approximateEquation("ln(x)=1",0,4);
assert.equal(approx.kind,"approximate");assert.equal(approx.roots.length,1);
assert.ok(Math.abs(approx.roots[0]-Math.E)<1e-7);
assert.deepEqual(approximateEquation("1/(x-0.1)=0",-1,1),{kind:"approximate",roots:[]});
assert.equal(approximateEquation("sqrt(x)=1",-4,-1).kind,"noDomain");
assert.equal(approximateEquation("x=x",-4,4).kind,"indeterminate");
assert.equal(approximateEquation("x=1",5,4).kind,"badInterval");
console.log(`${conversions} presentation cases, ${editCases} bounded edits, ${exactCases} exact equation cases; approximate, invalid and negative controls pass.`);
