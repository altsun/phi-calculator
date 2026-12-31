"""Loopback browser regression. Run after starting the README's local server."""
import os
from unittest import TestCase

from playwright.sync_api import expect, sync_playwright


def check_angle_units(page):
    language = page.locator("#language")
    button = page.locator("#angle")
    status = page.locator("#angle-status")

    def check(locale, unit, name):
        expect(page.locator("html")).to_have_attribute("lang", locale)
        expect(language).to_have_value(locale)
        for display in (button, status):
            expect(display).to_be_visible()
            expect(display).to_have_text(unit)
        expect(button).to_have_role("button")
        expect(button, f"Wrong {locale} {unit} accessible name").to_have_accessible_name(name, timeout=500)

    check("vi", "DEG", "Đơn vị góc: độ")
    button.press("Space")
    check("vi", "RAD", "Đơn vị góc: radian")
    language.select_option("en")
    check("en", "RAD", "Angle unit: radians")
    language.select_option("vi")
    check("vi", "RAD", "Đơn vị góc: radian")

    # A stale English name must fail even when both visible displays still say RAD.
    button.evaluate("el => el.setAttribute('aria-label', 'Angle unit: radians')")
    expect(button).to_have_accessible_name("Angle unit: radians")
    with TestCase().assertRaisesRegex(AssertionError, "^Wrong vi RAD accessible name"):
        check("vi", "RAD", "Đơn vị góc: radian")

    page.reload()
    check("vi", "RAD", "Đơn vị góc: radian")
    page.locator("#expr").fill("sin(π/2)")
    page.locator("#expr").press("Enter")
    expect(page.locator("#result")).to_have_text("≈ 1")
    button.press("Enter")
    check("vi", "DEG", "Đơn vị góc: độ")
    language.select_option("en")
    check("en", "DEG", "Angle unit: degrees")


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 320, "height": 780})
    base = os.environ.get("PHI_URL", "http://127.0.0.1:8042/")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base)
    lang = page.locator("#language")
    root = page.locator("html")
    expect(root).to_have_attribute("lang", "vi")
    page.locator("#theme").click()
    expr = page.locator("#expr")
    expr.fill("1/3+1/6")
    expr.press("Enter")
    expect(page.locator("#result")).to_have_text("1/2")
    expr.fill("1/0")
    expr.press("Enter")
    expect(page.locator("#message")).to_have_text("Không thể chia cho 0.")
    before = page.evaluate("Object.fromEntries(Object.entries(localStorage))")
    lang.select_option("en")
    expect(root).to_have_attribute("lang", "en")
    expect(root).to_have_attribute("data-theme", "carbon")
    expect(page.get_by_role("combobox", name="Language")).to_have_value("en")
    expect(page.get_by_role("button", name="Clear expression")).to_be_visible()
    expect(page.locator("#message")).to_have_text("Cannot divide by zero.")
    expect(expr).to_have_value("1/0")
    expect(page.locator("#result")).to_have_text("1/2")
    expect(page.locator("#history")).to_contain_text("1/2")
    assert page.evaluate("Object.fromEntries(Object.entries(localStorage))") == {
        **before, "phi:language": '"en"'
    }
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")

    page.get_by_role("button", name="Algebra", exact=True).click()
    page.locator("#poly").fill("x^2+1")
    page.get_by_role("button", name="Calculate", exact=True).click()
    expect(page.locator("#poly-result")).to_have_text("No real solutions")
    lang.select_option("vi")
    expect(page.locator("#poly-result")).to_have_text("Không có nghiệm thực")
    expect(page.locator("#history")).to_contain_text("Không có nghiệm thực")
    page.locator("#poly").fill("x^2+1=0")
    page.locator("#operation").select_option("factor")
    page.get_by_role("button", name="Tính", exact=True).click()
    lang.select_option("en")
    notice = "(no rational factor found) = 0"
    expect(page.locator("#poly-result")).to_contain_text(notice)
    expect(page.locator("#history")).to_contain_text(notice)
    lang.select_option("vi")
    expect(page.locator("#poly-result")).to_contain_text("(chưa tìm thấy nhân tử hữu tỉ) = 0")
    page.get_by_role("button", name="Đồ thị", exact=True).click()
    page.get_by_role("button", name="Tìm giao điểm").click()
    lang.select_option("en")
    expect(page.locator("#graph-result")).to_contain_text("Approximate intersections")
    expect(page.locator("#graph-result")).to_contain_text("(2; 0)")
    expect(page.locator("#graph-result")).to_contain_text("(3; 0)")
    page.get_by_role("button", name="Add function").click()
    expect(page.get_by_placeholder("Example: sin(x)").last).to_be_visible()
    expect(page.get_by_role("button", name="Remove this function").last).to_be_visible()

    page.reload()
    expect(lang).to_have_value("en")
    expect(page.locator("#history")).to_contain_text(notice)
    expect(page.locator("#history")).to_contain_text("No real solutions")
    expect(root).to_have_attribute("data-theme", "carbon")
    page.evaluate("localStorage.setItem('phi:language', '{bad json')")
    page.reload()
    expect(root).to_have_attribute("lang", "vi")

    blocked = browser.new_page()
    blocked.add_init_script(
        "Storage.prototype.setItem = () => { throw new Error('Storage unavailable'); };"
    )
    blocked.goto(base)
    blocked.locator("#language").select_option("en")
    expect(blocked.get_by_role("button", name="Graph", exact=True)).to_be_visible()
    blocked.reload()
    expect(blocked.locator("html")).to_have_attribute("lang", "vi")
    legacy = browser.new_page()
    legacy.on("pageerror", lambda error: errors.append(str(error)))
    legacy.add_init_script("delete Object.hasOwn;")
    legacy.goto(base)
    legacy.evaluate("""() => {
        localStorage.setItem('phi:language', JSON.stringify('en'));
        localStorage.setItem('phi:history', JSON.stringify([
            {mode: 'algebra', operation: 'solve', expression: 'x^2+1', value: 'Không có nghiệm thực'}
        ]));
    }""")
    legacy.reload()
    expect(legacy.locator("#history")).to_contain_text("No real solutions")
    legacy.locator("#expr").fill("1/0")
    legacy.locator("#expr").press("Enter")
    expect(legacy.locator("#message")).to_have_text("Cannot divide by zero.")
    legacy.get_by_role("button", name="Graph", exact=True).click()
    legacy.locator("#series input").first.fill("@")
    legacy.get_by_role("button", name="Plot graph").click()
    expect(legacy.locator("#graph-result")).to_have_text("Invalid character.")
    legacy.locator("#language").select_option("vi")
    expect(legacy.locator("#graph-result")).to_have_text("Ký tự không hợp lệ.")
    expect(legacy.locator("#history")).to_contain_text("Không có nghiệm thực")

    angles = browser.new_page(viewport={"width": 320, "height": 780})
    angles.on("pageerror", lambda error: errors.append(str(error)))
    angles.goto(base)
    check_angle_units(angles)
    assert not errors, errors
    browser.close()
    print("Chromium: DEG/RAD keyboard toggles, VI/EN names, reload and stale-name control passed.")
    print("Chromium: language switch, live content, preferences, history, 320px layout, and storage failure passed.")
