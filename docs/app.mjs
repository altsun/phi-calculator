import { mountEditor, refreshEditor, keypadKey } from "./editor.mjs";
import { parse, evaluate, algebra, findZeros, solveEquation, approximateEquation, replayGrammar, trackHistoryGrammar, HISTORY_GRAMMAR, formatIntervalRoot } from "./math.mjs";
import { normalizeResultFormat, describeResult, normalizeDigitGrouping, resultGroups, digitSeparator } from "./result-format.mjs";
import { chooseLanguage, restoreLanguage, message as translate, mathError, mathOutcome } from "./i18n.mjs";
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem("phi:"+k))??f;}catch{return f;}};
const write=(k,v)=>{try{localStorage.setItem("phi:"+k,JSON.stringify(v));}catch{/* still usable */}};
let language=restoreLanguage(read);
const t=key=>translate(language,key);
const localized=new Map();
function textFor(el,render){localized.set(el,render);el.textContent=render();}
let angle=read("angle","deg")==="rad"?"rad":"deg",ans,mode="calc",history=read("history",[]);
if(!Array.isArray(history))history=[];
history=history.filter(v=>v&&typeof v.expression==="string"&&typeof v.value==="string"
  &&["calc","algebra"].includes(v.mode)).slice(0,50);
const expr=$("#expr"),result=$("#result"),message=$("#message");
let resultFormat=normalizeResultFormat(read("result-format","fraction"));
let digitGrouping=normalizeDigitGrouping(read("digit-grouping",true));
let currentResult={value:"0",resultKind:"exact"};
const formatButton=$("#result-format");
const groupButton=$("#digit-grouping");
function paintResult(target,entry,format){
  const groups=resultGroups(entry,format,digitGrouping);
  if(groups.length===1){target.textContent=groups[0];return;}
  // Generated separators stay out of selection, textContent and plain-text copy.
  target.replaceChildren(...groups.map((text,i)=>{
    const part=make("span",text,"digit-group");
    if(i+1<groups.length){
      const gap=make("span");
      gap.setAttribute("aria-hidden","true");
      gap.dataset.separator=digitSeparator(language);
      part.append(gap);
    }
    return part;
  }));
}
function showResult(){paintResult(result,currentResult,resultFormat);}
groupButton.setAttribute("aria-pressed",digitGrouping);
groupButton.onclick=()=>{
  digitGrouping=!digitGrouping;
  write("digit-grouping",digitGrouping);
  groupButton.setAttribute("aria-pressed",digitGrouping);
  showResult();showHistory();
};
function syncResultFormat(){
  formatButton.setAttribute("aria-pressed",resultFormat==="decimal");
  formatButton.setAttribute("aria-label",t("decimalResult"));
  formatButton.textContent=t(resultFormat==="decimal"?"resultDecimal":"resultFraction");
}
formatButton.onclick=()=>{
  resultFormat=resultFormat==="decimal"?"fraction":"decimal";
  write("result-format",resultFormat);syncResultFormat();showResult();
};

const poly=$("#poly"),range=$("#solve-range");
const fieldGrammar=new WeakMap();
function grammarFor(field){return fieldGrammar.get(field)??HISTORY_GRAMMAR;}
function sourceChanged(field){
  fieldGrammar.set(field,trackHistoryGrammar(grammarFor(field),field.value));
}
for(const field of [expr,poly])field.addEventListener("input",()=>sourceChanged(field));
function restoreField(field,entry){
  fieldGrammar.set(field,replayGrammar(entry));
  field.value=entry.expression;
  refreshEditor(field);
}
mountEditor(expr,t,$("#calc-edit-controls"),()=>grammarFor(expr));
mountEditor(poly,t,null,()=>grammarFor(poly));
let pendingApprox=null;
function resetApprox(){
  pendingApprox=null;range.hidden=true;
}
function theme(value){
  document.documentElement.dataset.theme=value;write("theme",value);
  $("#theme").setAttribute("aria-pressed",value==="carbon");
  $("#theme").textContent=t(value==="carbon"?"light":"carbon");
  draw();
}
$("#theme").onclick=()=>theme(document.documentElement.dataset.theme==="carbon"?"light":"carbon");
function syncAngle(){
  $("#angle").textContent=$("#angle-status").textContent=angle.toUpperCase();
  $("#angle").setAttribute("aria-label",t(angle==="deg"?"degrees":"radians"));
}
syncAngle();
$("#angle").onclick=()=>{angle=angle==="deg"?"rad":"deg";syncAngle();write("angle",angle);};
function switchMode(next){
  mode=next;
  for(const b of all("[data-mode]"))b.setAttribute("aria-pressed",b.dataset.mode===mode);
  for(const id of ["calc","algebra","graph"])$("#"+id).hidden=id!==mode;
  if(mode==="graph")requestAnimationFrame(draw);
}
for(const b of all("[data-mode]"))b.onclick=()=>switchMode(b.dataset.mode);
function save(entry){
  if(history[0]?.expression!==entry.expression||history[0]?.value!==entry.value||history[0]?.operation!==entry.operation||history[0]?.grammar!==entry.grammar||history[0]?.resultKind!==entry.resultKind)
    history=[entry,...history].slice(0,50);
  write("history",history);showHistory();
}
function showHistory(){
  const list=$("#history");list.replaceChildren();$("#empty").hidden=history.length>0;$("#clear").disabled=!history.length;
  for(const h of history){const li=make("li"),b=make("button");b.type="button";
    const rendered=make("strong");
    if(h.mode==="algebra")rendered.textContent=mathOutcome(language,h.value);
    else paintResult(rendered,h,"fraction");
    b.append(make("span",h.expression),rendered);
    b.onclick=()=>{switchMode(h.mode);if(h.mode==="calc"){restoreField(expr,h);currentResult=h;showResult();textFor(message,()=>"");expr.focus();}
      else{resetApprox();restoreField(poly,h);$("#operation").value=h.operation;$("#poly-result").classList.remove("error");textFor($("#poly-result"),()=>mathOutcome(language,h.value));$("#poly").focus();}};
    li.append(b);list.append(li);}
}
showHistory();$("#clear").onclick=()=>{if(confirm(t("confirmClear"))){history=[];write("history",history);showHistory();}};
function calculate(){
  const src=expr.value.trim();if(!src)return;
  const grammar=grammarFor(expr);
  try{const value=evaluate(parse(src,{grammar}),{ans,angle});ans=value;currentResult=describeResult(value);
    showResult();textFor(message,()=>"");save({mode:"calc",expression:src,grammar,...currentResult});
  }catch(e){textFor(message,()=>mathError(language,e.message));}
}
function input(text){
  textFor(message,()=>"");
  if(text==="="){calculate();return;}
  const [a,b]=[expr.selectionStart??0,expr.selectionEnd??0];
  const change=keypadKey(expr.value,a,b,text);
  if(change.value!==expr.value){expr.value=change.value;sourceChanged(expr);}
  expr.focus({preventScroll:true});expr.setSelectionRange(change.start,change.end);refreshEditor(expr);
  if(text==="AC"){currentResult={value:"0",resultKind:"exact"};showResult();}
}
const buttons=[
  ["sci",[["sin","sin("],["cos","cos("],["tan","tan("],["sin⁻¹","asin("],["cos⁻¹","acos("],["tan⁻¹","atan("],
    ["ln","ln("],["log₁₀","log("],["n!","!"],
    ["π","π"],["e","e"],["(","("],[")",")"],["%","%"],["Ans","Ans"]]],
  ["keys",["AC","⌫","÷","×","7","8","9","−","4","5","6","+","1","2","3","=","0","."]]];
for(const [id,entries] of buttons) for(const item of entries){
  const [label,value]=Array.isArray(item)?item:[item,item],b=make("button",label,"key");
  b.type="button";if(label==="=")b.classList.add("equal");
  if(["AC","⌫","÷","×","−","+"].includes(label))b.classList.add("operator");
  if(id==="keys"&&["0","."].includes(label))b.style.gridColumn="span 2";
  if(label==="⌫")b.dataset.i18nAriaLabel="backspace";
  if(label==="AC")b.dataset.i18nAriaLabel="clearExpression";
  b.onpointerdown=e=>e.preventDefault();b.onclick=()=>input(value);$("#"+id).append(b);
}
expr.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();calculate();}if(e.key==="Escape")input("AC");};
poly.addEventListener("input",()=>{
  if(pendingApprox!==null){resetApprox();textFor($("#poly-result"),()=>t("algebraInitial"));}
});
$("#operation").addEventListener("change",()=>{
  if(pendingApprox!==null){resetApprox();textFor($("#poly-result"),()=>t("algebraInitial"));}
});
$("#algebra-form").onsubmit=e=>{
  e.preventDefault();const out=$("#poly-result"),src=poly.value.trim(),operation=$("#operation").value;
  resetApprox();out.classList.remove("error");
  const grammar=grammarFor(poly);
  try{
    const solved=operation==="solve"?solveEquation(src,grammar):{kind:"exact",value:algebra(src,operation,grammar)};
    if(solved.kind==="unsupported"){
      pendingApprox=src;range.hidden=false;
      textFor(out,()=>t("approxOffer"));$("#interval-from").focus();return;
    }
    textFor(out,()=>mathOutcome(language,solved.value));save({mode:"algebra",operation,expression:src,grammar,value:solved.value});
  }catch(error){out.classList.add("error");textFor(out,()=>mathError(language,error.message));}
};
range.addEventListener("input",()=>{
  if(pendingApprox!==null){const out=$("#poly-result");out.classList.remove("error");textFor(out,()=>t("approxOffer"));}
});
range.onsubmit=e=>{
  e.preventDefault();const out=$("#poly-result");
  if(pendingApprox===null||pendingApprox!==poly.value.trim())return;
  out.classList.remove("error");
  try{
    const from=$("#interval-from"),to=$("#interval-to");
    const checked=approximateEquation(pendingApprox,from.valueAsNumber,to.valueAsNumber,grammarFor(poly));
    if(checked.kind!=="approximate"){textFor(out,()=>t(checked.kind));return;}
    textFor(out,()=>checked.roots.length?
      t("approxRoots")+": "+checked.roots.map(x=>"x ≈ "+formatIntervalRoot(x)).join(" · ")+"\n"+t("approxNotProof")
      :t("noApproxRoots"));
  }catch(error){out.classList.add("error");textFor(out,()=>mathError(language,error.message));}
};
$("#close-range").onclick=()=>{resetApprox();textFor($("#poly-result"),()=>t("algebraInitial"));poly.focus();};
for(const b of all("[data-example]"))b.onclick=()=>{fieldGrammar.delete(poly);poly.value=b.dataset.example;refreshEditor(poly);$("#operation").value=b.dataset.operation;$("#algebra-form").requestSubmit();};

const canvas=$("#canvas"),ctx=canvas.getContext("2d");
const colors=["#325fd7","#d66335","#219877","#a657c6"];
let graphs=[], serial=0, view={cx:0,cy:0,w:16,h:12}, markers=[], cursor, pointer;
function series(value=""){
  if($("#series").children.length>=4)return;
  const id="f"+(++serial),row=make("div",undefined,"series-row"),l=make("label"),i=make("input");
  i.id=id;i.maxLength=240;i.autocomplete="off";i.spellcheck=false;i.dataset.i18nPlaceholder="functionExample";i.placeholder=t("functionExample");i.value=value;l.htmlFor=id;
  const remove=make("button","×","outline");remove.type="button";
  remove.onclick=()=>{if($("#series").children.length>1){row.remove();labels();loadGraph();}};
  row.append(l,i,remove);$("#series").append(row);mountEditor(i,t);labels();
}
function labels(){
  const rows=all(".series-row");
  rows.forEach((row,i)=>{
    const name=`f${i+1}(x)`,label=row.firstElementChild,remove=row.lastElementChild;
    label.textContent=name;label.style.color=colors[i];
    remove.setAttribute("aria-label",`${t("removeFunction")} ${name}`);
    remove.disabled=rows.length<2;
  });
  $("#add").disabled=rows.length>=4;
}
function graphNote(render,err=false){const q=$("#graph-result");textFor(q,render);q.classList.toggle("error",err);}
function loadGraph(){
  try{
    const next=all(".series-row input").map((f,i)=>{
      const source=f.value.trim().replace(/^y\s*=\s*/i,"");if(!source)return null;
      const tree=parse(source);return {name:`f${i+1}`,color:colors[i],fn:x=>+evaluate(tree,{x,angle:"rad",approx:true})};
    }).filter(Boolean);
    if(!next.length){graphNote(()=>t("graphEmpty"),true);return false;}
    graphs=next;markers=[];graphNote(()=>t("graphInitial"));draw();return true;
  }catch(e){graphNote(()=>mathError(language,e.message),true);return false;}
}
series("x^2-5x+6");series("0");loadGraph();
$("#add").onclick=()=>{series();all(".series-row input").at(-1)?.focus();};
$("#graph-form").onsubmit=e=>{e.preventDefault();loadGraph();};
const safe=(fn,x)=>{try{return fn(x);}catch{return NaN;}};
const nice=x=>{const e=10**Math.floor(Math.log10(x));return ([1,2,5,10].find(n=>n*e>=x)??10)*e;};
const label=n=>String(Number(n.toPrecision(7)));
function draw(){
  if(!ctx||$("#graph").hidden)return;
  const bounds=canvas.getBoundingClientRect(),w=bounds.width,h=bounds.height,d=Math.min(devicePixelRatio||1,2);
  if(!w||!h)return;
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}
  ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
  const style=getComputedStyle(canvas), x0=view.cx-view.w/2, y0=view.cy+view.h/2;
  const px=x=>(x-x0)*w/view.w, py=y=>(y0-y)*h/view.h;
  const line=(x,y,a,b)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();};
  ctx.lineWidth=1;ctx.strokeStyle=style.getPropertyValue("--grid");ctx.fillStyle=style.getPropertyValue("--muted").trim();
  ctx.font="12px system-ui";const sx=nice(view.w/8),sy=nice(view.h/7);
  for(let x=Math.ceil(x0/sx)*sx;x<=x0+view.w;x+=sx){line(px(x),0,px(x),h);ctx.fillText(label(x),px(x)+4,Math.max(15,Math.min(h-6,py(0)+15)));}
  for(let y=Math.floor(y0/sy)*sy;y>=y0-view.h;y-=sy){line(0,py(y),w,py(y));if(Math.abs(y)>1e-10)ctx.fillText(label(y),Math.max(4,Math.min(w-45,px(0)+4)),py(y)-4);}
  ctx.strokeStyle=style.getPropertyValue("--muted").trim();
  if(px(0)>=0&&px(0)<=w)line(px(0),0,px(0),h);
  if(py(0)>=0&&py(0)<=h)line(0,py(0),w,py(0));
  for(const {fn,color} of graphs){
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=2.4;let old=null;
    for(let i=0;i<=w;i+=1){const y=py(safe(fn,x0+i*view.w/w));
      if(!Number.isFinite(y)||Math.abs(y)>h*15){old=null;continue;}
      if(old===null||Math.abs(y-old)>h*.85)ctx.moveTo(i,y);else ctx.lineTo(i,y);old=y;}
    ctx.stroke();
  }
  ctx.fillStyle=style.getPropertyValue("--accent").trim();
  for(const {x,y} of markers){ctx.beginPath();ctx.arc(px(x),py(y),4.5,0,2*Math.PI);ctx.fill();}
  if(cursor){ctx.strokeStyle=style.getPropertyValue("--muted").trim();ctx.lineWidth=.8;
    if(px(cursor.x)>=0&&px(cursor.x)<=w)line(px(cursor.x),0,px(cursor.x),h);
    if(py(cursor.y)>=0&&py(cursor.y)<=h)line(0,py(cursor.y),w,py(cursor.y));}
}
function resetGraph(){view={cx:0,cy:0,w:16,h:12};cursor=null;changedView();}
function changedView(){
  if(markers.length)graphNote(()=>t("viewChanged"));
  markers=[];draw();
}
function zoom(f){if(view.w*f>1e-4&&view.w*f<1e6){view.w*=f;view.h*=f;changedView();}}
$("#zoom-in").onclick=()=>zoom(.8);$("#zoom-out").onclick=()=>zoom(1.25);$("#reset").onclick=resetGraph;
canvas.addEventListener("wheel",e=>{if(e.ctrlKey){e.preventDefault();zoom(e.deltaY>0?1.18:.85);}},{passive:false});
canvas.onkeydown=e=>{
  if(["+","=","-"].includes(e.key)){e.preventDefault();zoom(e.key==="-"?1.25:.8);return;}
  const moves={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]};
  const dir=moves[e.key];if(!dir)return;e.preventDefault();view.cx+=dir[0]*view.w;view.cy+=dir[1]*view.h;changedView();
};
canvas.onpointerdown=e=>{pointer={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{
  if(pointer?.id!==e.pointerId)return;const b=canvas.getBoundingClientRect(),dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  if(!pointer.moved&&Math.hypot(dx,dy)<4)return;pointer.moved=true;
  view.cx-=dx*view.w/b.width;view.cy+=dy*view.h/b.height;pointer.x=e.clientX;pointer.y=e.clientY;changedView();
};
canvas.onpointerup=e=>{
  if(pointer?.id!==e.pointerId)return;
  if(!pointer.moved){const b=canvas.getBoundingClientRect(),x=view.cx+((e.clientX-b.left)/b.width-.5)*view.w,
    y=view.cy-( (e.clientY-b.top)/b.height-.5)*view.h;
    cursor={x,y};textFor($("#coordinates"),()=>`x ≈ ${label(x)} · y ≈ ${label(y)}`);draw();}
  pointer=null;
};
canvas.onpointercancel=()=>{pointer=null;};
function analyze(cross){
  if(!loadGraph())return;
  if(cross&&graphs.length<2){graphNote(()=>t("crossNeedsTwo"),true);return;}
  const pairs=[];
  for(let i=0;i<graphs.length;i++)if(cross){for(let j=i+1;j<graphs.length;j++)pairs.push([graphs[i],graphs[j]]);}
  else pairs.push([graphs[i],null]);
  const lines=[],x0=view.cx-view.w/2,x1=view.cx+view.w/2,y0=view.cy-view.h/2,y1=view.cy+view.h/2;
  for(const [a,b] of pairs){
    const result=findZeros(x=>a.fn(x)-(b?b.fn(x):0),x0,x1);
    const name=b?`${a.name} / ${b.name}`:a.name;
    if(result.coincident){lines.push(()=>name+": "+t("coincident"));continue;}
    const visible=result.roots.map(x=>({x,y:b?safe(a.fn,x):0})).filter(p=>p.y>=y0&&p.y<=y1);
    markers.push(...visible);
    lines.push(()=>name+": "+(visible.length?visible.map(p=>b?`(${label(p.x)}; ${label(p.y)})`:label(p.x)).join(" · "):t("notFound")));
  }
  graphNote(()=>[t(cross?"approxCross":"approxRoots"),...lines.map(line=>line())].join("\n"));draw();
}
$("#roots").onclick=()=>analyze(false);$("#cross").onclick=()=>analyze(true);
new ResizeObserver(draw).observe(canvas);
theme(read("theme","light")==="carbon"?"carbon":"light");

function applyLanguage(){
  document.documentElement.lang=language;
  $("#language").value=language;
  for(const el of all("[data-i18n]")) if(!localized.has(el))el.textContent=t(el.dataset.i18n);
  for(const attr of ["aria-label","placeholder","content"])for(const el of all(`[data-i18n-${attr}]`))
    el.setAttribute(attr,t(el.getAttribute(`data-i18n-${attr}`)));
  for(const [el,render] of localized)el.textContent=render();
  syncAngle();syncResultFormat();showResult();labels();showHistory();for(const field of all(".math-field input"))refreshEditor(field);
  $("#theme").textContent=t(document.documentElement.dataset.theme==="carbon"?"light":"carbon");
}
$("#language").onchange=e=>{
  language=chooseLanguage(e.target.value,write);
  applyLanguage();
};
applyLanguage();
