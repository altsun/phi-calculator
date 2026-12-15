import { parse } from "./math.mjs";

const hole="□";
export const templates=[
  ["xʸ","^(□)","powerTemplate"],["a⁄b","(□)/(□)","fractionTemplate"],
  ["√","sqrt(□)","rootTemplate"],["logₐ","log(□,□)","logTemplate"],["|x|","abs(□)","absTemplate"],
];
export function insertTemplate(source,start,end,pattern) {
  const selected=source.slice(start,end);
  const replaced=selected?(pattern==="^(□)"?`(${selected})${pattern}`:pattern.replace(hole,()=>selected)):pattern;
  const value=source.slice(0,start)+replaced+source.slice(end);
  if(value.length>240)return {value:source,start,end};
  const i=replaced.indexOf(hole);
  if(i<0)return {value,start:start+replaced.length,end:start+replaced.length};
  return {value,start:start+i,end:start+i+1};
}
// Reuse the expression grammar to choose the complete operand to the left
// of the caret. In a partially filled parenthesis, restart only at a slot
// boundary. The selected source and right-hand suffix remain intact.
function previousOperand(source,caret,grammar){
  const prefix=source.slice(0,caret);
  const starts=[0,...[...prefix.matchAll(/[=(,|]/g)].map(m=>m.index+1)];
  for(const start of starts){
    let tree;
    try{tree=parse(prefix.slice(start),{visual:true,grammar});}catch{continue;}
    while((tree[0]==="op"&&tree[1]!=="^")||["neg","positive"].includes(tree[0]))
      tree=tree[0]==="op"?tree[3]:tree[1];
    if(tree[0]==="hole")return null;
    return {start:start+tree.from,group:tree[0]==="group"};
  }
  return null;
}
export function templateKey(source,start,end,pattern,grammar){
  const old={value:source,start,end};
  let picked=source.slice(start,end);
  let grouped=false;
  const empty=picked===hole;
  if(!picked){
    const left=previousOperand(source,start,grammar);
    if(left){start=left.start;picked=source.slice(start,end);grouped=left.group;}
  }else if(empty)picked="";
  const slot=picked||hole;
  const groupedSlot=grouped?slot:`(${slot})`;
  const replacements={
    "^(□)":`${groupedSlot}^(□)`,
    "(□)/(□)":`${groupedSlot}/(□)`,
    "sqrt(□)":`sqrt(${slot})`,
    "log(□,□)":`log(□,${slot})`,
    "abs(□)":`abs(${slot})`,
  };
  if(!templates.some(([,p])=>p===pattern))return old;
  const before=source.slice(0,start);
  const wrapped=replacements[pattern];
  const part=/[a-zπ]$/iu.test(before.trimEnd())&&/^[a-z]/iu.test(wrapped)?"*"+wrapped:wrapped;
  const value=before+part+source.slice(end);
  if(value.length>240)return old;
  const local=part.indexOf(hole);
  return local<0?{value,start:start+part.length,end:start+part.length}:
    {value,start:start+local,end:start+local+1};
}
export function keypadKey(source,start,end,key){
  const old={value:source,start,end};
  if(key==="AC")return {value:"",start:0,end:0};
  if(key==="⌫"){
    if((start===end&&start===0)||source.slice(start,end)===hole)return old;
    const from=start===end?start-1:start;
    const slot=["(",",","|"].includes(source[from-1])&&[")",",","|"].includes(source[end])&&
      !/[(),|]/.test(source.slice(from,end));
    const value=source.slice(0,from)+(slot?hole:"")+source.slice(end);
    return {value,start:from,end:from+(slot?1:0)};
  }
  const value=source.slice(0,start)+key+source.slice(end);
  if(value.length>240)return old;
  const at=start+key.length;
  return {value,start:at,end:at};
}
// Capture this before focus: focus handlers can synchronously repaint the glyph.
export function glyphSelection(glyph,x,emptyEnd){
  if(!glyph)return [emptyEnd,emptyEnd];
  const {from,to,left,right,hole}=glyph;
  if(hole)return [from,to];
  const at=x<(left+right)/2?from:to;
  return [at,at];
}
export function nextSlot(source,end){
  const i=source.indexOf(hole,end),start=i<0?source.length:i;
  return {value:source,start,end:start+(i<0?0:1)};
}
export function visualParts(source,grammar){
  const parts=[];
  let offset=0;
  function tryVisual(raw){
    if(!raw.trim()||raw==="=")return null;
    try{return parse(raw,{visual:true,partial:true,grammar});}catch{return null;}
  }
  for(const raw of source.split(/(=)/)){
    const tree=tryVisual(raw);
    if(tree||!raw||raw==="=")parts.push({raw,offset,tree});
    else{
      // If there are invalid tokens, keep the longest displayable prefix
      // and leave only the remainder as text. Never correct the input.
      let end=raw.length-1;
      const isWord=c=>/[\p{L}\p{N}.]/u.test(c??"");
      for(;end>0;end--){
        if(isWord(raw[end-1])&&isWord(raw[end]))continue;
        const prefix=raw.slice(0,end),candidate=tryVisual(prefix);
        if(candidate){parts.push({raw:prefix,offset,tree:candidate});break;}
      }
      parts.push({raw:raw.slice(end),offset:offset+end,tree:null});
    }
    offset+=raw.length;
  }
  return parts;
}
const tag=(name,cls,parent)=>{
  const e=document.createElement(name);if(cls)e.className=cls;
  if(parent)parent.append(e);return e;
};
const editors=new WeakMap();
export function refreshEditor(field){editors.get(field)?.();}
export function placeEditorControls(field, toolbar, outside) {
  if(outside)outside.prepend(toolbar);
  else field.after(toolbar);
}
// The rendered expression owns hit-testing, but the original HTML input
// owns selection and the native keyboard/clipboard during touch editing.
export function editorInputMode(mode,event) {
  if(event==="toggle")return mode==="text"?"math":"text";
  if(event==="tap"&&mode==="math")return "touch";
  if(event==="blur"&&mode==="touch")return "math";
  return mode;
}
// Cancel only the focus-changing compatibility event, not touch pointerdown
// (which still permits scrolling) or click (which places the native caret).
export function protectTouchClick(event,pending){
  if(pending&&event.button===0)event.preventDefault();
}
export function mountEditor(input,t,outside=null,grammarFor=()=>undefined) {
  const host=tag("div","math-field"),toolbar=tag("div","math-tools");
  input.before(host);host.append(input);
  const display=tag("div","math-display",host);
  display.setAttribute("aria-hidden","true");
  placeEditorControls(host,toolbar,outside);
  let mode="math",touchPending=false;
  const setMode=event=>{
    const next=editorInputMode(mode,event);
    if(next===mode)return;
    mode=next;
    host.classList.toggle("math-raw",mode!=="math");
    if(mode!=="math")input.setAttribute("inputmode","text");
    else if(originalInputMode===null)input.removeAttribute("inputmode");
    else input.setAttribute("inputmode",originalInputMode);
  };
  const originalInputMode=input.getAttribute("inputmode");
  // Only the input owns the expression and selection. The painted field is
  // a rendering of that source; pointer actions map back to source offsets.
  function render(){
    if(mode!=="math")return;
    display.replaceChildren();
    const focused=document.activeElement===input,a=input.selectionStart??0,b=input.selectionEnd??a;
    let caret=null;
    function glyph(parent,value,from,to){
      const e=tag("span","math-glyph",parent);e.textContent=value;e.dataset.from=from;e.dataset.to=to;
      if(focused&&b>a&&from<b&&to>a)e.classList.add("math-selected");
      if(focused&&a===b){
        const dist=Math.min(Math.abs(from-a),Math.abs(to-a));
        const edge=Math.abs(from-a)<=Math.abs(to-a)?"l":"r";
        if(!caret||dist<caret.dist||dist===0&&edge==="r")caret={e,dist,edge};
      }
      return e;
    }
    function plain(parent,txt,at){for(let i=0;i<txt.length;i++)glyph(parent,txt[i],at+i,at+i+1);}
    if(!input.value){
      if(focused){const e=glyph(display,"\u200b",0,0);e.classList.add("math-caret-l");}
      else display.textContent=input.placeholder;
    }
    for(const {tree,raw:source,offset} of visualParts(input.value,grammarFor())){
      if(!tree){plain(display,source,offset);continue;}
      function paint(parent,node,space=false){
        const [k,p,l,r]=node,from=node.from,to=node.to;
        const sym=(e,text,a,b)=>glyph(e,text,offset+a,offset+b);
        if(k==="hole"){
          const marker=sym(parent,hole,from,to);
          marker.classList.add("math-hole");if(node.virtual)marker.classList.add("math-virtual");
          return;
        }
        const closeGlyph=(target,sign,a,b)=>{
          const el=sym(target,sign,a,b);
          if(node.openEnd)el.classList.add("math-virtual");
        };
        if(k==="group"){
          if(!space)sym(parent,"(",from,p.from);
          paint(parent,p);
          if(!space)closeGlyph(parent,")",p.to,to);
          return;
        }
        if(k==="num"||k==="id"){
          const original=source.slice(from,to);
          if(p==="pi")sym(parent,"π",from,to);else if(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(original))sym(parent,p,from,to);
          else plain(parent,original,offset+from);
          return;
        }
        if(k==="op"){
          if(p==="^"){paint(parent,l);const e=tag("sup","math-exp",parent);paint(e,r,true);return;}
          if(p==="/"){
            const e=tag("span","math-frac",parent);
            paint(tag("span","math-numerator",e),l,true);
            paint(tag("span","math-denominator",e),r,true);return;
          }
          paint(parent,l);
          const written=source.slice(l.to,r.from).trim();
          if(written)sym(parent,{"+":"+","-":"−","*":"×"}[p],l.to,r.from);
          paint(parent,r);return;
        }
        if(k==="neg"||k==="positive"){sym(parent,k==="neg"?"−":"+",from,p.from);paint(parent,p);return;}
        if(k==="post"){paint(parent,l);sym(parent,p,l.to,to);return;}
        if(k==="logbase"){
          sym(parent,"log",from,p.from);
          paint(tag("sub","math-base",parent),p,true);
          sym(parent,"(",p.to,l.from);paint(parent,l);closeGlyph(parent,")",l.to,to);return;
        }
        if(k==="fn"){
          if(p==="sqrt"){
            const e=tag("span","math-radical",parent);sym(e,"√",from,l.from);paint(tag("span","math-radicand",e),l);return;
          }
          if(p==="abs"){sym(parent,"|",from,l.from);paint(parent,l);closeGlyph(parent,"|",l.to,to);return;}
          sym(parent,p+"(",from,l.from);paint(parent,l);closeGlyph(parent,")",l.to,to);return;
        }
        plain(parent,source.slice(from,to),offset+from);
      }
      paint(display,tree);
    }
    if(caret){
      caret.e.classList.add("math-caret-"+caret.edge);
      if(display.clientWidth){
        const x=caret.e.getBoundingClientRect(),box=display.getBoundingClientRect();
        if(x.right>box.right)display.scrollLeft+=x.right-box.right+8;
        else if(x.left<box.left)display.scrollLeft-=box.left-x.left+8;
      }
    }
  }
  editors.set(input,render);
  const change=()=>{render();input.dispatchEvent(new Event("input",{bubbles:true}));};
  function placeCaret(e,touch){
    const spans=[...display.querySelectorAll("[data-from]")];
    const distance=el=>{const r=el.getBoundingClientRect();
      return Math.max(r.left-e.clientX,0,e.clientX-r.right)+2*Math.max(r.top-e.clientY,0,e.clientY-r.bottom);};
    const el=e.target.closest("[data-from]")??spans.reduce((best,x)=>!best||distance(x)<distance(best)?x:best,null);
    const r=el?.getBoundingClientRect();
    const selected=glyphSelection(el?{from:Number(el.dataset.from),to:Number(el.dataset.to),
      left:r.left,right:r.right,hole:el.classList.contains("math-hole")}:null,e.clientX,input.value.length);
    // Compute from the visible glyphs before revealing the input, then focus
    // synchronously inside the tap's click so mobile browsers can edit it.
    if(touch)setMode("tap");
    input.focus({preventScroll:true});
    input.setSelectionRange(...selected);render();
  }
  display.addEventListener("pointerdown",e=>{
    if(e.isPrimary===false)return;
    touchPending=e.pointerType==="touch";
    if(touchPending||e.button!==0)return;
    e.preventDefault();
    placeCaret(e,false);
  });
  display.addEventListener("pointercancel",()=>{touchPending=false;});
  display.addEventListener("contextmenu",()=>{touchPending=false;});
  display.addEventListener("mousedown",e=>protectTouchClick(e,touchPending));
  display.addEventListener("click",e=>{
    const onTouch=touchPending;
    touchPending=false;
    if(onTouch&&e.detail>0)placeCaret(e,true);
  });
  input.addEventListener("blur",()=>{setMode("blur");render();});
  for(const event of ["focus","input","keyup","select"])input.addEventListener(event,render);
  function action(pattern) {
    const a=input.selectionStart??input.value.length,b=input.selectionEnd??a;
    const v=templateKey(input.value,a,b,pattern,grammarFor());
    input.value=v.value;input.focus({preventScroll:true});input.setSelectionRange(v.start,v.end);change();
  }
  for(const [label,pattern,key] of templates){
    const b=tag("button","outline",toolbar);b.type="button";b.textContent=label;b.dataset.i18nAriaLabel=key;b.setAttribute("aria-label",t(key));
    b.addEventListener("pointerdown",e=>e.preventDefault());b.onclick=()=>action(pattern);
  }
  const next=tag("button","outline math-next",toolbar);next.type="button";next.textContent="⇥";next.dataset.i18nAriaLabel="nextSlot";next.setAttribute("aria-label",t("nextSlot"));
  function advance(){
    const v=nextSlot(input.value,input.selectionEnd??0);
    input.focus({preventScroll:true});
    input.setSelectionRange(v.start,v.end);render();
  }
  next.onclick=advance;next.addEventListener("pointerdown",e=>e.preventDefault());
  input.addEventListener("keydown",e=>{if(e.key==="Tab"&&!e.shiftKey&&input.value.indexOf(hole,input.selectionEnd??0)>=0){e.preventDefault();advance();}});
  const toggle=tag("button","outline math-raw-toggle",toolbar);toggle.type="button";toggle.dataset.i18n="rawInput";toggle.textContent=t("rawInput");
  toggle.onclick=()=>{
    setMode("toggle");
    toggle.dataset.i18n=mode==="text"?"visualInput":"rawInput";toggle.textContent=t(toggle.dataset.i18n);
    input.focus({preventScroll:true});render();
  };
  render();
  return action;
}
