"""Test touch focus and real browser clipboard on a local Chromium instance."""
import os

from playwright.sync_api import expect, sync_playwright


def check_offset(field, start, end=None):
    assert field.evaluate("(e) => [e.selectionStart, e.selectionEnd]") == [
        start, start if end is None else end
    ]


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    base = os.environ.get("PHI_URL", "http://127.0.0.1:8042/")
    for width in (320, 390, 1024):
        touch = width != 1024
        ctx = browser.new_context(
            viewport={"width": width, "height": 800},
            has_touch=touch, is_mobile=touch,
            permissions=["clipboard-read", "clipboard-write"],
        )
        page = ctx.new_page()
        page.goto(base)
        if touch:
            # Actual keypad entry leaves the native input focused in Math mode.
            field = page.locator("#expr")
            host = field.locator("..")
            for key in ("1", "2", "+", "3", "4"):
                page.locator("#keys").get_by_role("button", name=key, exact=True).tap()
            expect(field).to_have_value("12+34")
            expect(field).to_be_focused()
            expect(host).to_have_class("math-field")
            glyph = host.locator('[data-from="1"][data-to="2"]')
            glyph.scroll_into_view_if_needed()
            box = glyph.bounding_box()
            page.touchscreen.tap(box["x"] + box["width"] * .25, box["y"] + box["height"] * .5)
            expect(host).to_have_class("math-field math-raw")
            expect(field).to_be_focused()
            check_offset(field, 1)
            page.evaluate("navigator.clipboard.writeText('9')")
            page.keyboard.press("Control+v")
            expect(field).to_have_value("192+34")
            field.blur()
            expect(host).to_have_class("math-field")
            page.reload()
        for tab, field_selector in (
            (None, "#expr"), ("Đại số", "#poly"), ("Đồ thị", "#series input")
        ):
            if tab:
                page.get_by_role("button", name=tab, exact=True).click()
            field = page.locator(field_selector).first
            host = field.locator("..")
            field.fill("12+34")
            field.blur()
            glyph = host.locator('[data-from="1"][data-to="2"]')
            glyph.scroll_into_view_if_needed()
            box = glyph.bounding_box()
            x, y = box["x"] + box["width"] * .25, box["y"] + box["height"] * .5
            if touch:
                # A cancelled touch must not arm the subsequent mouse click.
                glyph.dispatch_event("pointerdown", {"pointerType": "touch", "button": 0, "isPrimary": True})
                glyph.dispatch_event("pointercancel", {"pointerType": "touch"})
                glyph.dispatch_event("click", {"detail": 1})
                expect(field).not_to_be_focused()
                page.touchscreen.tap(x, y)
                expect(host).to_have_class("math-field math-raw")
                expect(field).to_have_attribute("inputmode", "text")
                assert field.evaluate("(e) => getComputedStyle(e).pointerEvents") == "auto"
            else:
                page.mouse.click(x, y)
                expect(host).to_have_class("math-field")
            expect(field).to_be_focused()
            check_offset(field, 1)
            page.evaluate("navigator.clipboard.writeText('9')")
            page.keyboard.press("Control+v")
            expect(field).to_have_value("192+34")
            check_offset(field, 2)
            page.evaluate("navigator.clipboard.writeText('sentinel')")
            page.keyboard.press("Shift+ArrowLeft")
            page.keyboard.press("Control+c")
            assert page.evaluate("navigator.clipboard.readText()") == "9"
            field.blur()
            expect(host).to_have_class("math-field")
            expect(host.locator(".math-display")).to_have_text("192+34")
            if field_selector == "#expr":
                text = page.get_by_role("button", name="Chữ", exact=True)
                text.click()
                field.blur()
                expect(host).to_have_class("math-field math-raw")
                page.get_by_role("button", name="Toán", exact=True).click()
                expect(host).to_have_class("math-field")
        ctx.close()
    browser.close()
print("Single tap/click, caret, clipboard, blur, and Text/Math toggle passed.")
