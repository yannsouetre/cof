"""P9 (1.2.4, test S of 20 Nov.): at phone width (390 px) five public pages were wider than the screen —
psyche/how-many.de (115 px), psyche/how-many.fr (96), psyche/index.fr (36), psyche/how-many.es (19), memories/index.de (2):
a button label kept on one line (`.btns.row3 .btn`, nowrap) and, in German, the tables' long words. Measured in Chromium
(Playwright), offline; skipped where Playwright or its browser is missing. (A site test kept here because the command line's
tests are the ones this conversation may add — Development may move it.)"""
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
PAGES = ["psyche/how-many.de.html", "psyche/how-many.fr.html", "psyche/index.fr.html", "psyche/how-many.es.html", "memories/index.de.html"]


@pytest.fixture(scope="module")
def browser():
    sp = pytest.importorskip("playwright.sync_api")
    try:
        p = sp.sync_playwright().start()
        b = p.chromium.launch()
    except Exception as e:                                          # no browser downloaded here
        pytest.skip(f"Chromium for Playwright is not available: {e}")
    yield b
    b.close()
    p.stop()


@pytest.mark.parametrize("page", PAGES)
def test_no_horizontal_overflow_at_390px(browser, page):
    ctx = browser.new_context(viewport={"width": 390, "height": 844})
    pg = ctx.new_page()
    pg.route("**/*", lambda r: r.abort() if not r.request.url.startswith("file:") else r.continue_())   # offline: fonts are not needed
    pg.goto((ROOT / page).as_uri(), wait_until="load")
    pg.wait_for_timeout(200)
    width = pg.evaluate("document.documentElement.scrollWidth")
    ctx.close()
    assert width <= 390, f"{page}: {width - 390} px wider than the screen"
