"""Run against a local production build using Playwright and Python 3."""
import io, json, os, re, tempfile, wave
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = os.getenv("URL", "http://127.0.0.1:3050")
if not URL.startswith(("http://127.0.0.1:", "http://localhost:")):
    raise ValueError("Run these local diary checks against a local test server")


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def click(page, name):
    button(page, name).click()


def open_diary(page):
    click(page, "Open our diary")
    page.get_by_role("button", name=re.compile("(device only|device diary)")).click()
    page.locator(".spread").wait_for()


def saved(page):
    button(page, "Saved here").first.wait_for()


def exercise(browser, w, h):
    page = browser.new_page(viewport={"width": w, "height": h}, has_touch=True,
                            reduced_motion="reduce")
    page.set_default_timeout(6500)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL, wait_until="networkidle")
    open_diary(page)
    expect(page.locator(".headline")).to_contain_text("To my love")
    page.keyboard.press("ArrowRight")
    expect(page.locator(".headline")).to_contain_text("When we met")
    page.keyboard.press('Space')
    expect(page.locator(".headline")).to_contain_text("Birthday wishes")
    click(page, "Previous page")
    page.keyboard.press("e")
    expect(page.get_by_label("Memory date")).to_have_value("2026-06-25")
    click(page, "New page")
    expect(page.get_by_label("Memory date")).to_have_value("2026-09-10")
    page.get_by_label("Memory date").fill("2026-12-15")
    click(page, "Change mood")
    click(page, "Change weather")
    page.locator(".tiptap").click()
    page.keyboard.type("An ordinary evening")
    page.locator(".tiptap").press("End")
    page.keyboard.press("Shift+Home")
    click(page, "Bold")
    expect(page.locator('.tiptap strong')).to_have_text('An ordinary evening')
    click(page, "Preview")
    expect(page.locator(".reading strong")).to_have_text("An ordinary evening")
    click(page, "Edit")
    page.locator('input[accept="image/*"]').set_input_files(
        str(Path(__file__).resolve().parents[1] / "public/twilight.webp"))
    button(page, "Remove photo").wait_for()
    page.get_by_role("button", name=re.compile("^View whole photo")).click()
    click(page, "Zoom in")
    click(page, "Fit photo")
    click(page, "Close")
    buf = io.BytesIO()
    with wave.open(buf, "wb") as output:
        output.setparams((1, 2, 8000, 0, "NONE", "NONE"))
        output.writeframes(bytes(4000))
    page.locator('input[accept="audio/*"]').set_input_files(
        {"name": "quiet.wav", "mimeType": "audio/wav", "buffer": buf.getvalue()})
    button(page, "Remove audio").wait_for()
    page.locator("audio").evaluate("(el) => el.play()")
    saved(page)
    click(page, "Duplicate")
    expect(page.get_by_label("Memory date")).to_have_value("2026-12-16")
    click(page, "Remove photo")
    click(page, "Remove")
    click(page, "Remove audio")
    click(page, "Remove")
    click(page, "Delete page")
    click(page, "Keep page")
    click(page, "Delete page")
    click(page, "Remove page")
    saved(page)
    page.reload(wait_until="networkidle")
    open_diary(page)
    click(page, "Pages")
    page.get_by_label("Search pages").fill("ordinary")
    expect(page.locator(".list button")).to_have_count(1)
    page.locator(".list button").first.click()
    expect(page.locator(".reading strong")).to_have_text("An ordinary evening")
    expect(page.locator("audio")).to_have_count(1)
    click(page, "Gallery")
    expect(page.locator(".gallery button")).to_have_count(1)
    page.locator(".gallery button").click()
    click(page, "Read page")
    click(page, "Settings")
    with page.expect_download() as event:
        click(page, "Export backup")
    with tempfile.TemporaryDirectory() as path:
        data = Path(path) / "test.json"
        event.value.save_as(data)
        book = json.loads(data.read_text())
        assert len(book["entries"]) == 3
        assert book["entries"][0]["date"] == "25.06.2026"
        assert book["entries"][-1]["date"] == "15.12.2026"
        assert book["entries"][-1]["audio"].startswith("data:audio/")
        assert book["entries"][-1]["image"].startswith("data:image/")
        f = page.locator('input[accept*="application/json"]')
        f.set_input_files({"name": "bad.json", "mimeType": "application/json", "buffer": b'{"entries":[]}'})
        expect(page.get_by_role('dialog').get_by_role('alert')).to_contain_text('Invalid backup')
        f.set_input_files(str(data))
        click(page, "Restore")
        saved(page)
    click(page, "Our diary")
    expect(page.locator(".headline")).to_contain_text("To my love")
    page.locator(".spread").evaluate("""el=>{
        const touch=(type,x) => {
          const e=new Event(type,{bubbles:true});
          Object.assign(e,{touches:[{clientX:x,clientY:20}],changedTouches:[{clientX:x,clientY:20}]});
          el.dispatchEvent(e)
        };
        touch('touchstart',275);touch('touchend',35);
    }""")
    expect(page.locator(".headline")).to_contain_text("When we met")
    assert not errors, errors
    assert page.evaluate("document.body.scrollWidth<=innerWidth")
    page.close()
    print("PASS", browser.browser_type.name, w, "page turns, edits, dates, media, restore and persistence")


def migration(browser):
    p = browser.new_page()
    p.set_default_timeout(7500)
    p.goto(URL, wait_until="networkidle")
    old = {"entries": [{"id": "first", "text": "Keep this", "date": "25.06.2007",
                        "audio": "", "image": "", "weather": "sun", "mood": "love"}],
           "dedication": "Never replace my words", "dedicationPhoto": "", "coverOpened": False}
    p.evaluate("v=>localStorage.setItem('deka-notebook-v2',JSON.stringify(v))", old)
    p.reload(wait_until="networkidle")
    open_diary(p)
    expect(p.locator(".reading")).to_contain_text(old["dedication"])
    click(p, "Next page")
    p.locator(".sheet").wait_for(state="detached")
    expect(p.locator(".reading")).to_have_text("Keep this")
    click(p, "Writing desk")
    expect(p.get_by_label("Memory date")).to_have_value("2007-06-25")
    click(p, "Set first date to 25 June 2026")
    click(p, "Change date")
    saved(p)
    expect(p.get_by_label("Memory date")).to_have_value("2026-06-25")
    assert p.evaluate("JSON.parse(localStorage.getItem('deka-notebook-v2'))") == old
    click(p, "Delete page")
    click(p, "Remove page")
    saved(p)
    p.reload(wait_until="networkidle")
    open_diary(p)
    expect(button(p, "Next page")).to_be_disabled()
    click(p, "New page")
    expect(p.get_by_label("Memory date")).to_have_value("2026-06-25")
    p.close()
    print("PASS migration, date correction, deletion, new first page")


if __name__ == "__main__":
    import concurrent.futures
    def task(name):
        with sync_playwright() as pw:
            options = {}
            if name == "chromium" and os.getenv("CHROMIUM"):
                options["executable_path"] = os.environ["CHROMIUM"]
            browser = getattr(pw, name).launch(**options)
            try:
                if name == "chromium":
                    migration(browser)
                exercise(browser, *(dict(chromium=(1366, 768), webkit=(390, 844), firefox=(375, 800))[name]))
            finally:
                browser.close()
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        runs = [pool.submit(task, engine) for engine in ("chromium", "firefox", "webkit")]
        for name, run in zip(('chromium','firefox','webkit'), runs):
            try:
                run.result()
            except Exception as err:
                print('FAIL', name, str(err)[:900])
        assert all(not run.exception() for run in runs)
