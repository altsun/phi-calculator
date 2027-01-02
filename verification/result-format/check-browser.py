"""Synthetic offline Chromium result-format acceptance; no server or live page."""
import argparse
import hashlib
import importlib.util
import json
import math
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BASE = "afc4b8fd8d29be71e7cb728cb5ab8b942914bd56"
FILES = ("index.html", "style.css", "app.mjs", "editor.mjs", "i18n.mjs", "math.mjs", "icon.svg")
spec = importlib.util.spec_from_file_location("layout", ROOT / "verification/mobile-layout/check.py")
layout = importlib.util.module_from_spec(spec)
spec.loader.exec_module(layout)


def need(ok, reason):
    if not ok:
        raise RuntimeError(reason)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def data(base=False):
    if base:
        return {name: subprocess.check_output(["git", "-C", str(ROOT), "show", BASE+":docs/"+name])
                for name in FILES}
    return {name: (ROOT/"docs"/name).read_bytes() for name in (*FILES, "result-format.mjs")}


def calculate(page, expression):
    field = page.locator("#expr")
    field.fill(expression)
    field.press("Enter")
    field.blur()


def result(page, expected):
    need(page.locator("#result").inner_text() == expected, "result literal mismatch")


def geometry(page):
    layout.oracle(layout.geometry(page))
    format_control = page.locator("#result-format")
    need(format_control.evaluate("e=>e.getBoundingClientRect().height") >= 39.9, "format target")
    need(page.locator("#calc .screen button").count() == 0, "control in display")
    layout.reachable(page, "#calc .key,#calc-edit-controls button")


def capture(page, directory, name, records, source, viewport, locale, fmt):
    page.evaluate("window.scrollTo(0,0)")
    target = directory / (name + ".png")
    page.screenshot(path=str(target), full_page=True, animations="disabled")
    records.append({"file": target.name, "sha256": sha(target.read_bytes()),
                    "source_sha256": {k: sha(v) for k,v in source.items()},
                    "viewport": list(viewport), "locale": locale, "format": fmt,
                    "expression": "2/3"})


def grouped(page, selector, raw, expected):
    # Observe the actual generated separators as well as the reusable text.
    values = page.locator(selector).first.evaluate("""el => {
      const visible = node => {
        if (node.nodeType === Node.TEXT_NODE) return node.data;
        if (node.hasAttribute("data-separator")) {
          if (node.getBoundingClientRect().width <= 0) throw Error("invisible separator");
          return JSON.parse(getComputedStyle(node, "::before").content);
        }
        return Array.from(node.childNodes, visible).join("");
      };
      document.activeElement.blur();
      const selection = getSelection();
      selection.selectAllChildren(el);
      const selected = selection.toString();
      selection.removeAllRanges();
      return [el.innerText, selected, visible(el)];
    }""")
    need(values == [raw, raw, expected], "grouped display or selection mismatch")


def check_groups(page, locale):
    group = page.locator("#digit-grouping")
    language = page.locator("#language")
    fmt = page.locator("#result-format")
    history = "#history strong"
    names = {"en":"Group digits", "vi":"Nhóm chữ số"}
    whole = {"en":"9,007,199,254,740,993", "vi":"9\u202f007\u202f199\u202f254\u202f740\u202f993"}
    raw = "9007199254740993"
    need(group.inner_text() == names[locale] and group.get_attribute("aria-pressed") == "true",
         "default-on localized grouping")
    calculate(page, raw)
    grouped(page, "#result", raw, whole[locale])
    grouped(page, history, raw, whole[locale])
    saved = page.evaluate("localStorage.getItem('phi:history')")
    group.press("Space")
    need(group.get_attribute("aria-pressed") == "false", "Space disables grouping")
    grouped(page, "#result", raw, raw)
    grouped(page, history, raw, raw)
    page.reload()
    need(group.get_attribute("aria-pressed") == "false", "remember grouping off")
    grouped(page, history, raw, raw)
    page.locator("#history button").first.click()
    group.press("Enter")
    for lang in ("en", "vi"):
        language.select_option(lang)
        need(group.inner_text() == names[lang], "localized grouping")
        grouped(page, "#result", raw, whole[lang])
        grouped(page, history, raw, whole[lang])
    need(page.locator("#expr").input_value() == raw, "raw replay")
    need(page.evaluate("localStorage.getItem('phi:history')") == saved, "history changed")
    if fmt.get_attribute("aria-pressed") == "true":
        fmt.click()
    calculate(page, "-1234567/10000")
    grouped(page, "#result", "-1234567/10000", "-1\u202f234\u202f567/10\u202f000")
    fmt.click()
    grouped(page, "#result", "-123.4567", "-123.4567")
    grouped(page, history, "-1234567/10000", "-1\u202f234\u202f567/10\u202f000")
    calculate(page, "Ans*10000")
    grouped(page, "#result", "-1234567", "-1\u202f234\u202f567")
    page.evaluate("""localStorage.setItem("phi:digit-grouping", '"false"')""")
    page.reload()
    need(group.get_attribute("aria-pressed") == "true", "invalid preference must default on")
    # A fresh page in this disposable context. No persisted settings available.
    page.add_init_script("""Object.defineProperty(window, "localStorage", {
        get() { throw new DOMException("blocked", "SecurityError"); }
    })""")
    page.reload()
    language.select_option("en")
    calculate(page, "1234")
    grouped(page, "#result", "1234", "1,234")
    group.click()
    grouped(page, "#result", "1234", "1234")
    grouped(page, history, "1234", "1234")
    group.click()
    grouped(page, "#result", "1234", "1,234")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", required=True, type=Path)
    parser.add_argument("--capture-dir", required=True, type=Path)
    args = parser.parse_args()
    need(args.chromium.is_file() and not args.capture_dir.exists(), "exact installed executable/fresh capture")
    args.capture_dir.mkdir(parents=True)
    base, candidate = data(True), data()
    receipts = []
    worlds = 0
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=str(args.chromium), headless=True,
            chromium_sandbox=True, args=["--disable-background-networking", "--disable-sync",
            "--disable-component-update", "--no-first-run", "--host-resolver-rules=MAP * ~NOTFOUND",
            "--no-proxy-server"])
        for viewport, locale in [((1280,900),"en"), ((320,568),"vi"), ((568,320),"en")]:
            key = f"{viewport[0]}x{viewport[1]}-{locale}"
            ctx, page, blocked, errors = layout.context(browser, base, viewport, locale=locale)
            calculate(page,"2/3");result(page,"2/3")
            capture(page,args.capture_dir,"before-"+key,receipts,base,viewport,locale,"fraction (only legacy format)")
            need(not blocked and not errors,"baseline network/page error")
            ctx.close()
            ctx,page,blocked,errors=layout.context(browser,candidate,viewport,locale=locale)
            button=page.locator("#result-format")
            expected_name="Decimal result (fraction when off)" if locale=="en" else "Kết quả thập phân (phân số khi tắt)"
            need(button.get_attribute("aria-label")==expected_name,"localized accessible name")
            need(button.get_attribute("aria-pressed")=="false","fresh format")
            calculate(page,"2/3");result(page,"2/3")
            geometry(page)
            capture(page,args.capture_dir,"after-fraction-"+key,receipts,candidate,viewport,locale,"fraction")
            storage=page.evaluate("localStorage.getItem('phi:history')")
            button.press("Space")
            result(page,"≈ 0.666666666667")
            need(button.get_attribute("aria-pressed")=="true","pressed semantics")
            need(page.locator("#expr").input_value()=="2/3","expression unchanged")
            need(page.evaluate("localStorage.getItem('phi:history')")==storage,"toggle changed history")
            geometry(page)
            capture(page,args.capture_dir,"after-decimal-"+key,receipts,candidate,viewport,locale,"decimal")
            button.press("Enter");result(page,"2/3")
            button.click();result(page,"≈ 0.666666666667")
            calculate(page,"Ans*3");result(page,"2")
            calculate(page,"1/8");result(page,"0.125")
            calculate(page,"1/10^100");result(page,"0."+"0"*99+"1")
            geometry(page)
            calculate(page,"100!");result(page,str(math.factorial(100)))
            geometry(page)
            calculate(page,"pi");result(page,"≈ 3.14159265359")
            button.click();result(page,"≈ 3.14159265359")
            button.click()
            # Failed evaluation must not replace last successful display.
            calculate(page,"1/0");result(page,"≈ 3.14159265359")
            need(page.locator("#message").inner_text()!="","missing error")
            # Existing exact history is displayed from canonical saved data;
            # it is never re-evaluated and the selected format stays active.
            page.locator("#history button").filter(has_text="1/8").first.click()
            result(page,"0.125")
            calculate(page,"Ans+1") # prior Ans is still pi, not history 1/8
            result(page,"≈ 4.14159265359")
            page.reload()
            need(button.get_attribute("aria-pressed")=="true","preference reload")
            page.evaluate("""localStorage.setItem('phi:history', JSON.stringify([
              {mode:'calc',expression:'1/3',value:'1/3'},
              {mode:'calc',expression:'1/8',value:'1/8',resultKind:'exact'}]))""")
            page.reload()
            page.locator("#history button").first.click();result(page,"1/3")
            page.locator("#history button").last.click();result(page,"0.125")
            page.locator("#calc .key").filter(has_text="AC").click();result(page,"0")
            need(button.get_attribute("aria-pressed")=="true","AC format retention")
            check_groups(page,locale)
            need(not errors and not blocked,"candidate page/network error")
            worlds += 1
            ctx.close()
        # Actual source mutation: remove only the immediate display update,
        # preserving preference change so the stale result is observable.
        mutant=dict(candidate)
        old=b'write("result-format",resultFormat);syncResultFormat();showResult();'
        need(mutant["app.mjs"].count(old)==1,"mutation anchor")
        mutant["app.mjs"]=mutant["app.mjs"].replace(old,b'write("result-format",resultFormat);syncResultFormat();')
        ctx,page,blocked,errors=layout.context(browser,mutant,(320,568))
        calculate(page,"2/3");result(page,"2/3")
        page.locator("#result-format").click()
        need(page.locator("#result-format").get_attribute("aria-pressed")=="true","mutation not reached")
        try:
            result(page,"≈ 0.666666666667")
        except RuntimeError:
            result(page,"2/3")
        else:
            raise RuntimeError("stale display mutant survived")
        need(not blocked and not errors,"mutation unrelated failure")
        ctx.close()
        version=browser.version
        browser.close()
    evidence={"base":BASE,"browser":version,"worlds":worlds,"source_mutants":1,
              "screenshots":receipts,"network":"all fixture routes fulfilled; no outside",
              "FP":0,"FN":0}
    (args.capture_dir/"receipt.json").write_text(json.dumps(evidence,sort_keys=True,indent=2)+"\n",encoding="utf8")
    print(json.dumps({k:v for k,v in evidence.items() if k!="screenshots"},sort_keys=True))


if __name__=="__main__":
    main()
