"""Run against a local Phi server. Uses the installed Playwright Chromium."""
import os

from playwright.sync_api import expect, sync_playwright


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    base = os.environ.get("PHI_URL", "http://127.0.0.1:8042/")
    for width in (320, 390, 1024):
        page = browser.new_page(viewport={"width": width, "height": 800})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(base)
        # Simulate a user coming from the production version without the editor.
        page.evaluate("""localStorage.setItem('phi:history', JSON.stringify([
            {mode:'calc', expression:'1+1', value:'2'},
            {mode:'calc', expression:'2²³', value:'256'},
            {mode:'calc', expression:Array(60).fill('1²³').join('+'), value:'60'}]));""")
        page.reload()
        expect(page.locator("#history")).to_contain_text("1+1")
        calc = page.locator("#calc")
        expect(calc.locator(".screen button")).to_have_count(0)
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")

        def press(name):
            calc.get_by_role("button", name=name, exact=True).click()

        page.locator("#history button").last.click()
        expect(calc.locator("#expr")).to_have_value("+".join(["1²³"] * 60))
        press("=")
        expect(calc.locator("#result")).to_have_text("60")
        press("Xóa biểu thức")
        calc.locator("#expr").fill("2²³")
        press("=")
        expect(calc.locator("#result")).to_have_text("8388608")
        press("Xóa biểu thức")

        press("Chữ")
        for clear in ("keypad", "native"):
            page.locator("#history button").filter(has_text="256").first.click()
            expect(calc.locator("#expr")).to_have_value("2²³")
            press("=")
            expect(calc.locator("#result")).to_have_text("256")
            if clear == "keypad":
                press("Xóa biểu thức")
            else:
                calc.locator("#expr").fill("")
            calc.locator("#expr").fill("2²³")
            press("=")
            expect(calc.locator("#result")).to_have_text("8388608")
        calc.locator("#expr").fill("log(1+1e-18,1+1e-18)")
        press("=")
        expect(calc.locator("#result")).to_have_text("≈ 1")
        press("Xóa biểu thức")
        press("Toán")

        press("1")
        press("Chèn phân số")
        press("2")
        expect(calc.locator(".math-numerator")).to_have_text("1")
        expect(calc.locator(".math-denominator")).to_have_text("2")
        press("=")
        expect(calc.locator("#result")).to_have_text("1/2")
        press("Xóa một ký tự")
        press("3")
        press("=")
        expect(calc.locator("#result")).to_have_text("1/3")

        page.get_by_role("button", name="Đại số", exact=True).click()
        poly = page.locator("#poly")
        poly.fill("(x)^(2)-5x+")
        expect(page.locator("#algebra .math-exp")).to_have_text("2")
        expect(page.locator("#algebra .math-virtual.math-hole")).to_have_count(1)
        page.get_by_role("button", name="Tính", exact=True).click()
        expect(page.locator("#poly-result")).to_have_class("answer error")
        poly.press("End")
        poly.press_sequentially("6=0")
        page.get_by_role("button", name="Tính", exact=True).click()
        expect(page.locator("#poly-result")).to_contain_text("x₁ = 2")
        poly.fill("sqrt(x)=-1")
        page.get_by_role("button", name="Tính", exact=True).click()
        expect(page.locator("#solve-range")).to_be_hidden()
        expect(page.locator("#poly-result")).to_have_text("Vô nghiệm")
        poly.fill("ln(x)=1")
        page.get_by_role("button", name="Tính", exact=True).click()
        expect(page.locator("#solve-range")).to_be_visible()
        page.locator("#interval-from").fill("0")
        page.locator("#interval-to").fill("4")
        page.get_by_role("button", name="Tìm gần đúng", exact=True).click()
        expect(page.locator("#poly-result")).to_contain_text("x ≈ 2.7182818")
        page.locator("#interval-to").fill("1")
        expect(page.locator("#solve-range")).to_be_visible()
        expect(page.locator("#poly-result")).not_to_contain_text("2.7182818")
        page.get_by_role("button", name="Tìm gần đúng", exact=True).click()
        expect(page.locator("#poly-result")).to_contain_text("Chưa tìm thấy nghiệm")

        for expression, result in (
            ("1+abs(x)+1e-18=1", "Chưa tìm thấy nghiệm"),
            ("1+abs(x)=1", "x ≈ 0"),
        ):
            poly.fill(expression)
            page.get_by_role("button", name="Tính", exact=True).click()
            page.locator("#interval-from").fill("-1")
            page.locator("#interval-to").fill("1")
            page.get_by_role("button", name="Tìm gần đúng", exact=True).click()
            expect(page.locator("#poly-result")).to_contain_text(result)

        page.get_by_role("button", name="Đồ thị", exact=True).click()
        graph = page.locator(".series-row input").first
        graph.fill("log(2,x)")
        expect(page.locator("#graph .math-base")).to_have_text("2")
        page.get_by_role("button", name="Tìm nghiệm", exact=True).click()
        expect(page.locator("#graph-result")).to_contain_text("f1: 1")
        graph.fill("x^2+@")
        expect(page.locator("#graph .math-exp")).to_have_text("2")
        expect(page.locator("#graph .math-display").first).to_contain_text("@")
        assert not errors, errors
        page.close()
    browser.close()
    print("Calculator, Algebra, Graph, and legacy storage passed at 320, 390, and 1024 CSS px.")
