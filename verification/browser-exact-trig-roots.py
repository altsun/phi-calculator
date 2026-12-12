"""Run the real math module inside Chromium without any network access."""
import base64
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


source = (Path(__file__).resolve().parents[1] / "docs" / "math.mjs").read_bytes()
module_url = "data:text/javascript;base64," + base64.b64encode(source).decode("ascii")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    context = browser.new_context(offline=True)
    context.route("**/*", lambda route: route.abort())
    page = context.new_page()
    # Import the exact module bytes in an isolated about:blank page.
    result = page.evaluate('''async moduleUrl => {
      const m = await import(moduleUrl);
      const cases = [
        ['cos(x)=1', -1, 1, [0]],
        ['1=cos(x)', -1, 1, [0]],
        ['cos(x)=1', 0, 1, [0]],
        ['cos(x)=1', -1, 0, [0]],
        ['cos(x-0.5)=1', -1, 1, [0.5]],
        ['sin(pi+x)^2=0', -1, 1, [0]],
        ['(sin(pi/6+x)-1/2)^2=0', -0.125, 0.125, [0]],
        ['(cos(pi/3+x)-1/2)^2=0', -0.125, 0.125, [0]],
        ['(tan(pi/4+x)-1)^2=0', -0.125, 0.125, [0]],
        ['cos(x)=1+1e-18', -1, 1, []],
        ['1+sin(x)^2+1e-18=1', -1, 1, []],
        ['cos(x+1e-18)=1', -1, 1, []],
        ['1+abs(x)+1e-18=1', -1, 1, []],
        ['tan(pi/2+x)^2=0', -0.5, 0.5, []],
        ['ln(x)=0', 0.5, 1.5, [1]],
        ['log(1+1e-18,x)=0', 0.5, 1.5, [1]],
        ['(1+1e-150)^64*1e-100=0', -1, 1, []],
      ];
      for (const [expr,a,b,roots] of cases) {
        const actual = m.approximateEquation(expr,a,b);
        if (actual.kind !== 'approximate' ||
            JSON.stringify(actual.roots) !== JSON.stringify(roots))
          throw new Error(expr + ': ' + JSON.stringify(actual));
      }
      if (m.approximateEquation('cos(0)+x=1+x',-1,1).kind !== 'indeterminate')
        throw new Error('coincident samples reported as isolated roots');
      if (m.approximateEquation('log((1+1e-150)^64,x+2)=0',-1,1).kind !== 'noDomain')
        throw new Error('oversized log-base fallback changed its bounded result');
      if (m.solveEquation('cos(x)=1').kind !== 'unsupported')
        throw new Error('trig incorrectly advertised as exact solve');
      if (typeof m.evaluate(m.parse('cos(0)')) !== 'number' ||
          Math.abs(m.evaluate(m.parse('sin(30)')) - .5) > 1e-12)
        throw new Error('calculator angle/evaluation regression');
      return cases.length + 4;
    }''', module_url)
    print(f"Chromium {browser.version}: {result} actual-module regression checks passed.")
    browser.close()
