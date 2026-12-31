"""Exact local synthetic browser layout witness. No HTTP server or real site."""
import argparse
import hashlib
from itertools import product
import json
import math
import mimetypes
import os
from pathlib import Path
import subprocess
import sys

from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
BASE="e0cc77fe2955c23c7368b0b7ba2261ae4aada02c"
ORIGINAL="9df1d132c8ff9ac1c4ece5c23dfbbc46f7c33795"
FILES=("index.html","style.css","app.mjs","editor.mjs","i18n.mjs","math.mjs","icon.svg")
ORIGIN="http://phi-fixture.invalid/"
VIEWPORTS=((320,568),(360,640),(390,844),(412,915),(414,896),(568,320),(667,375),(320,400),(1280,900))
LONG="+".join(["12345"]*36)
EXPECTED=str(math.factorial(100))


def need(ok,why):
    if not ok:raise RuntimeError(why)


def git(rev,path):
    return subprocess.check_output(["git","-C",str(ROOT),"show",rev+":docs/"+path])


def sha(raw):return hashlib.sha256(raw).hexdigest()


def source(revision):
    data={n:git(BASE,n) for n in FILES}
    if revision=="candidate":
        css=(ROOT/"docs/style.css").read_bytes()
        if b"\r" in css:
            need(b"\r" not in css.replace(b"\r\n",b"") and b"\n" not in css.replace(b"\r\n",b""),"mixed CSS line endings")
            css=css.replace(b"\r\n",b"\n")
        data["style.css"]=css
    elif revision=="original":
        data["style.css"]=git(ORIGINAL,"style.css")
    return data


def context(browser,data,viewport,*,locale="vi",theme="light",scale=100):
    w,h=viewport
    ctx=browser.new_context(viewport={"width":w,"height":h},is_mobile=w<700,has_touch=w<700,
                            device_scale_factor=1,service_workers="block")
    blocked=[]
    def route(r):
        url=r.request.url
        name=url[len(ORIGIN):] if url.startswith(ORIGIN) else None
        if name=="" or name=="index.html":name="index.html"
        if name not in data:
            blocked.append("outside-fixture")
            r.abort()
            return
        kind={"html":"text/html","css":"text/css","mjs":"text/javascript","svg":"image/svg+xml"}[name.split(".")[-1]]
        r.fulfill(status=200,content_type=kind+"; charset=utf-8",body=data[name])
    ctx.route("**/*",route)
    page=ctx.new_page()
    errors=[]
    page.on("pageerror",lambda _:errors.append("pageerror"))
    page.goto(ORIGIN)
    page.locator("#keys .key").first.wait_for()
    if locale!="vi":page.locator("#language").select_option(locale)
    if theme!="light":page.locator("#theme").click()
    if scale!=100:page.evaluate("(s)=>document.documentElement.style.fontSize=s+'%'",scale)
    return ctx,page,blocked,errors


def expression(page,text,calculate=False):
    field=page.locator("#expr")
    field.fill(text)
    if calculate:field.press("Enter")
    field.blur()


def geometry(page):
    return page.evaluate("""() => {
      let calc=document.querySelector('#calc'), screen=calc.querySelector('.screen'),
          result=document.querySelector('#result'), edit=document.querySelector('#calc-edit-controls'),
          display=calc.querySelector('.math-display'), keys=[...calc.querySelectorAll('.key')];
      let rect=e=>e.getBoundingClientRect(), c=rect(calc), s=rect(screen), r=rect(result), ed=rect(edit);
      let clipped=keys.filter(e=>{let b=rect(e);return b.top<c.top-1||b.bottom>c.bottom+1||b.left<c.left-1||b.right>c.right+1}).length;
      return {keyCount:keys.length,clipped,minKey:Math.min(...keys.map(e=>rect(e).height)),
        minKeyWidth:Math.min(...keys.map(e=>rect(e).width)),
        resultBottom:r.bottom,screenBottom:s.bottom,editTop:ed.top,
        panelBottom:c.bottom,viewport:innerHeight,docHeight:document.documentElement.scrollHeight,
        docWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth,
        displayWidth:display.clientWidth,displayScrollWidth:display.scrollWidth,
        expressionOverflow:getComputedStyle(display).overflowX,
        calcOverflow:getComputedStyle(calc).overflowY};
    }""")


def oracle(g,*,long=False):
    need(g["keyCount"]==33,"key_count")
    need(g["clipped"]==0,"clipped_keys")
    need(g["resultBottom"]<=g["screenBottom"]+1 and g["screenBottom"]<=g["editTop"]+1,"result_overlap")
    need(g["minKey"]>=39.9 and g["minKeyWidth"]>=24,"touch_targets")
    need(g["docWidth"]<=g["viewportWidth"]+1,"horizontal_page_overflow")
    need(g["calcOverflow"] not in ("hidden","clip"),"panel_clips")
    if long:
        need(g["displayScrollWidth"]>g["displayWidth"]+10 and g["expressionOverflow"] in ("auto","scroll"),"long_expression_scroll")


def reachable(page,selector):
    # Actual scroll/focus requested via the browser, then hit-test center;
    # programmatic scroll alone does not establish user hit reachability.
    for loc in page.locator(selector).all():
        if not loc.is_visible():continue
        loc.scroll_into_view_if_needed()
        need(loc.evaluate("""e=>{let r=e.getBoundingClientRect();
            if(r.width<1||r.height<1)return false;
            let x=Math.max(0,Math.min(innerWidth-1,r.left+r.width/2)),y=Math.max(0,Math.min(innerHeight-1,r.top+r.height/2));
            let h=document.elementFromPoint(x,y);return !!h&&(h===e||e.contains(h));}"""),"unreachable_control")


def horizontal(page,mobile):
    d=page.locator("#calc .math-display")
    d.scroll_into_view_if_needed()
    d.evaluate("(e)=>e.scrollLeft=0")
    box=d.bounding_box()
    page.mouse.move(box["x"]+box["width"]*.6,box["y"]+box["height"]*.5)
    page.mouse.wheel(600,0)
    page.wait_for_timeout(180)
    moved=d.evaluate("e=>e.scrollLeft")
    need(abs(moved)>10,"actual_wheel_scroll")
    if mobile:
        d.evaluate("(e)=>e.scrollLeft=0")
        session=page.context.new_cdp_session(page)
        y=box["y"]+box["height"]*.5
        start=box["x"]+box["width"]*.8
        session.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":start,"y":y}]})
        for i in range(1,9):
            session.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":start-i*box["width"]*.075,"y":y}]})
        session.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        page.wait_for_timeout(220)
        need(abs(d.evaluate("e=>e.scrollLeft"))>10,"actual_touch_scroll")


def history(page,n=12):
    for i in range(1,n+1):expression(page,f"{i}+1",True)
    need(page.locator("#history li").count()==n,"history_count")


def state(page,name):
    if name=="factorial":
        expression(page,"100!",True)
        need(page.locator("#result").inner_text()==EXPECTED,"factorial_value")
    elif name=="long":
        expression(page,LONG)
    elif name=="history":
        history(page)
    elif name=="algebra":
        page.locator("[data-mode=algebra]").click()
        field=page.locator("#poly");field.fill("x^2-5x+6=0");field.press("Enter");field.blur()
        need("2" in page.locator("#poly-result").inner_text() and "3" in page.locator("#poly-result").inner_text(),"algebra_result")
    elif name=="graph":
        page.locator("[data-mode=graph]").click()
        page.locator("#series input").first.fill("x^2")
        page.locator("#graph-form button[type=submit]").click()
        need(page.locator("#canvas").is_visible(),"graph_canvas")
    page.evaluate("window.scrollTo(0,0)")


def capture(page,data,revision,vp,state_name,locale,theme,out,records):
    if out is None:return
    name=f"{revision}-{vp[0]}x{vp[1]}-{state_name}-{locale}-{theme}.png"
    path=out/name
    need(not path.exists(),"capture_exists")
    page.screenshot(path=str(path),full_page=True,animations="disabled")
    records.append({"file":name,"revision":BASE if revision=="base" else "candidate-css",
                    "css_sha256":sha(data["style.css"]),"sha256":sha(path.read_bytes()),
                    "viewport":list(vp),"theme":theme,"locale":locale,"state":state_name})


def model():
    # Bounded literal known-answer layout-admission truth table; independent
    # defect dimensions, not a claim of all browser/CSS geometry.
    cases=admitted=fp=fn=0
    for bits in product((False,True),repeat=7):
        clipped,overlap,small,horizontal,hidden,no_overflow,no_scroll=bits
        g={"keyCount":33,"clipped":int(clipped),"minKey":20 if small else 40,
           "minKeyWidth":40,"resultBottom":120 if overlap else 80,"screenBottom":100,"editTop":110,
           "docWidth":400 if horizontal else 320,"viewportWidth":320,
           "calcOverflow":"hidden" if hidden else "visible","displayWidth":250,
           "displayScrollWidth":250 if no_overflow else 1000,"expressionOverflow":"hidden" if no_scroll else "auto"}
        expected=not any(bits)
        try:oracle(g,long=True);got=True
        except RuntimeError:got=False
        fp+=int(got and not expected);fn+=int(expected and not got);admitted+=int(got);cases+=1
    need(cases==128 and admitted==1 and fp==fn==0,"bounded_oracle_model")
    return {"worlds":cases,"admitted":admitted,"FP":fp,"FN":fn}


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--chromium",required=True)
    ap.add_argument("--capture-dir",type=Path)
    args=ap.parse_args()
    need(Path(args.chromium).is_file(),"installed_browser")
    if args.capture_dir is not None:
        need(not args.capture_dir.exists(),"capture_dir_exists")
        args.capture_dir.mkdir(parents=True)
    candidate=source("candidate");base=source("base");original=source("original")
    records=[];samples=[];negative=0
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=args.chromium,headless=True,args=["--disable-background-networking",
            "--disable-sync","--disable-component-update","--no-first-run","--host-resolver-rules=MAP * ~NOTFOUND",
            "--no-proxy-server"])
        version=browser.version
        for vp in VIEWPORTS:
            ctx,page,blocked,errors=context(browser,candidate,vp)
            g=geometry(page);oracle(g)
            reachable(page,"#calc .key, #calc-edit-controls button")
            # A practical initial calculator-only fit requirement at ordinary
            # tall portrait heights; short content may scroll naturally.
            if vp in ((390,844),(412,915),(414,896)):
                need(g["panelBottom"]<=vp[1]+1,"tall_calculator_fit")
                need(g["docHeight"]<=vp[1]+1,"tall_initial_page_fit")
            expression(page,"100!",True);need(page.locator("#result").inner_text()==EXPECTED,"factorial_value")
            g2=geometry(page);oracle(g2);reachable(page,"#calc .key, #calc-edit-controls button")
            expression(page,LONG);g3=geometry(page);oracle(g3,long=True);horizontal(page,vp[0]<700)
            need(not errors and not blocked,"unexpected_page_or_network")
            samples.append({"viewport":list(vp),"empty":g,"factorial":g2,"long":g3})
            ctx.close()
        # Larger root text (not native system zoom) and short content fallback.
        for vp in ((320,568),(390,844)):
            ctx,page,blocked,errors=context(browser,candidate,vp,scale=150)
            oracle(geometry(page));reachable(page,"#calc .key,#calc-edit-controls button")
            expression(page,"100!",True);oracle(geometry(page));reachable(page,"#calc .key")
            need(not errors and not blocked,"large_text_errors")
            ctx.close()
        # Chromium CSS magnification at 200%, distinct from native OS/iOS
        # zoom, and effective viewport reflow. Full document scroll allowed.
        ctx,page,blocked,errors=context(browser,candidate,(640,900),locale="en")
        page.evaluate("document.documentElement.style.zoom='2'")
        oracle(geometry(page));reachable(page,"#calc .key,#calc-edit-controls button")
        expression(page,"100!",True);oracle(geometry(page));reachable(page,"#calc .key")
        need(not errors and not blocked,"css_zoom_errors");ctx.close()
        for vp in ((320,568),(390,844),(568,320),(1280,900)):
            ctx,page,blocked,errors=context(browser,candidate,vp,locale="en",theme="carbon")
            for label in ("1","2","+","3"):
                loc=page.locator("#keys").get_by_role("button",name=label,exact=True)
                if vp[0]<700:loc.tap()
                else:loc.click()
            need(page.locator("#expr").input_value()=="12+3","actual_keypad")
            page.locator("#expr").press("Enter");need(page.locator("#result").inner_text()=="15","keyboard_enter")
            # Fresh synthetic history with actual calculations and user replay;
            # clear one prior result via fresh context instead of real storage.
            ctx.close()
            ctx,page,blocked,errors=context(browser,candidate,vp,locale="en",theme="carbon")
            history(page);items=page.locator("#history li button")
            items.last.scroll_into_view_if_needed();items.last.click()
            need(page.locator("#expr").input_value()=="1+1","history_replay")
            for mode in ("algebra","graph"):
                state(page,mode);reachable(page,"#"+mode+" button, #"+mode+" select")
                need(page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),"tool_horizontal_page")
            need(not errors and not blocked,"modes_errors")
            ctx.close()
        # Actual known-bad CSS witness and local omission mutants. No remote edits.
        for vp,name in (((320,568),"factorial"),((568,320),"empty"),((320,568),"long")):
            ctx,page,_,_=context(browser,original,vp);state(page,name)
            g=geometry(page)
            # Detect the intended original defect, not an unrelated smaller
            # target failure earlier in the general oracle.
            if name=="factorial":
                need(g["clipped"]>0 and (g["resultBottom"]>g["screenBottom"]+1 or g["resultBottom"]>g["editTop"]+1),
                     "original_factorial_overlap_and_clip")
            elif name=="long":
                need(g["displayScrollWidth"]>g["displayWidth"]+10 and g["expressionOverflow"]=="hidden",
                     "original_hidden_expression_scroll")
            else:
                need(g["clipped"]>0 and g["calcOverflow"]=="hidden","original_landscape_clip")
            negative+=1
            ctx.close()
        for suffix,why,name in ((b"\n@media(max-width:680px){.calc{height:200px;overflow:hidden}}","clipped_keys","empty"),
                                (b"\n@media(max-width:680px){.calc .math-display{overflow:hidden}}","long_expression_scroll","long"),
                                (b"\n@media(max-width:680px){.key{min-height:20px;height:20px}}","touch_targets","empty")):
            data={**candidate,"style.css":candidate["style.css"]+suffix}
            ctx,page,_,_=context(browser,data,(320,568));state(page,name)
            try:oracle(geometry(page),long=name=="long")
            except RuntimeError as exc:need(str(exc)==why,"wrong_mutant_reason");negative+=1
            else:raise RuntimeError("mutant_survived")
            ctx.close()
        # Paired visual evidence uses exact base and candidate with identical state.
        pairs=[((320,568),"empty","vi","light"),((390,844),"empty","vi","light"),
               ((320,568),"factorial","vi","light"),((568,320),"factorial","vi","light"),
               ((390,844),"history","en","carbon"),((390,844),"algebra","en","carbon"),
               ((568,320),"graph","en","carbon"),((1280,900),"empty","en","light")]
        if args.capture_dir is not None:
            for vp,name,locale,theme in pairs:
                for revision,data in (("base",base),("candidate",candidate)):
                    ctx,page,blocked,errors=context(browser,data,vp,locale=locale,theme=theme)
                    state(page,name);capture(page,data,revision,vp,name,locale,theme,args.capture_dir,records)
                    need(not blocked and not errors,"capture_errors");ctx.close()
        browser.close()
    receipt={"browser":version,"base":BASE,"original":ORIGINAL,"base_css_sha256":sha(base["style.css"]),
             "candidate_css_sha256":sha(candidate["style.css"]),"viewports":len(VIEWPORTS),
             "synthetic_geometry_worlds":len(samples)*3,"FP":0,"FN":0,"negative_controls":negative,
             "actual_original_defects":3,"actual_mutants_killed":3,"samples":samples,
             "native_ios":"NOT_RUN","native_browser_zoom":"NOT_RUN","actual_css_zoom_200":1,"root_text_150_cases":2,
             "bounded_oracle_model":model(),"actual_provider_calls":0,"capture_records":records}
    if args.capture_dir is not None:
        (args.capture_dir/"receipt.json").write_text(json.dumps(receipt,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({k:v for k,v in receipt.items() if k not in ("samples","capture_records")},sort_keys=True))


if __name__=="__main__":main()
