// Playwright check for the React Bits ports. Run: NODE_PATH=$(npm root -g) node verify-reactbits.mjs
import { createRequire } from "node:module"
import { spawn, spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
const require = createRequire(import.meta.url)
const { chromium } = require("playwright")

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, "../../..")
const port = 8765
const apiPort = 8766
const base = `http://127.0.0.1:${port}`
const apiBase = `http://127.0.0.1:${apiPort}`
const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: root, stdio: "ignore" })
let api = null
let failed = 0
const check = (name, ok, extra = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`)
  if (!ok) failed++
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const PAGES = ["index", "about", "services", "service-counselling", "professionals", "faq", "contact"]
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 375, height: 800 },
]
const SCHEMES = ["light", "dark"]
const HEADINGS = ".hero h1, .page-header h1, .section-title"
const REVEAL_SELECTORS =
  ".section-header, .timeline-item, .target-item, .benefit-item, .faq-item, .cta-content, .contact-grid > *, .service-preview-card, .feature-card, .about-card, .value-card, .package-card, .professional-card, .service-card"
// WebGL2 in headless needs the software rasteriser
const LAUNCH = { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }

// Resource-load failures (external CDN, the static server has no /api) are
// network noise, not script errors; everything else counts.
const watch = (page, bag) => {
  page.on("pageerror", (e) => bag.push("pageerror: " + e.message))
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource/.test(m.text())) bag.push("console: " + m.text())
  })
}

const scrollThrough = async (page) => {
  const h = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y <= h; y += 350) {
    await page.evaluate((v) => window.scrollTo(0, v), y)
    await sleep(90)
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await sleep(1400)
}

const lum = (r, g, b) => {
  const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

// Worst-case contrast of hero text against the composed canvas + scrim:
// hide the text, screenshot the hero, then test every pixel behind each line.
async function heroContrast(page) {
  await page.addStyleTag({ content: ".hero-content { visibility: hidden !important }" })
  const shot = (await page.screenshot()).toString("base64")
  await page.evaluate(() => {
    document.querySelectorAll(".hero-content").forEach((el) => (el.style.visibility = ""))
  })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = "data:image/png;base64," + b64
    await img.decode()
    const c = document.createElement("canvas")
    c.width = img.width
    c.height = img.height
    const cx = c.getContext("2d", { willReadFrequently: true })
    cx.drawImage(img, 0, 0)
    const dpr = img.width / window.innerWidth
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
    const L = (r, g, b) => 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    const out = []
    const targets = [...document.querySelectorAll(".hero h1, .hero p, .hero .btn-secondary")]
    for (const el of targets) {
      const col = getComputedStyle(el).color.match(/[\d.]+/g).map(Number)
      const lt = L(col[0], col[1], col[2])
      const rects = []
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      let n
      while ((n = walker.nextNode())) {
        if (!n.nodeValue.trim()) continue
        const r = document.createRange()
        r.selectNodeContents(n)
        for (const q of r.getClientRects()) rects.push(q)
      }
      let worst = Infinity
      for (const q of rects) {
        const x0 = Math.max(0, Math.floor(q.left * dpr)), x1 = Math.min(img.width - 1, Math.ceil(q.right * dpr))
        const y0 = Math.max(0, Math.floor(q.top * dpr)), y1 = Math.min(img.height - 1, Math.ceil(q.bottom * dpr))
        if (x1 <= x0 || y1 <= y0) continue
        const d = cx.getImageData(x0, y0, x1 - x0, y1 - y0).data
        for (let i = 0; i < d.length; i += 4 * 3) {
          const lb = L(d[i], d[i + 1], d[i + 2])
          const hi = Math.max(lt, lb), lo = Math.min(lt, lb)
          worst = Math.min(worst, (hi + 0.05) / (lo + 0.05))
        }
      }
      out.push({ el: el.tagName.toLowerCase() + (el.className ? "." + String(el.className).split(" ")[0] : ""), worst })
    }
    return out
  }, shot)
}

try {
  await sleep(800)
  const browser = await chromium.launch(LAUNCH)

  // ---- (c) JS disabled ----
  const baselineText = {}
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: vp, javaScriptEnabled: false })
    for (const p of PAGES) {
      const page = await ctx.newPage()
      await page.goto(`${base}/${p}.html`)
      await sleep(300)
      const tag = `${p} [${vp.width}px, JS off]`
      const info = await page.evaluate(
        ([sel, headings]) => ({
          hidden: [...document.querySelectorAll(sel)].filter((e) => getComputedStyle(e).opacity !== "1").length,
          h: [...document.querySelectorAll(headings)].filter((e) => getComputedStyle(e).opacity !== "1" || getComputedStyle(e).visibility !== "visible").length,
          canvas: document.querySelectorAll("canvas.hero-aurora").length,
          words: document.querySelectorAll(".rb-word, .rb-reveal, .rb-spotlight").length,
          sw: document.documentElement.scrollWidth,
          iw: window.innerWidth,
          texts: [...document.querySelectorAll(headings)].map((e) => e.textContent.replace(/\s+/g, " ").trim()),
          count: document.querySelector("[data-countup]")?.textContent.trim() ?? null,
        }),
        [REVEAL_SELECTORS, HEADINGS]
      )
      if (vp.width === 1440) baselineText[p] = info.texts
      check(`${tag} content and headings visible`, info.hidden === 0 && info.h === 0, `(hidden ${info.hidden}, headings ${info.h})`)
      check(`${tag} no canvas, no injected effect nodes`, info.canvas === 0 && info.words === 0)
      check(`${tag} no horizontal overflow`, info.sw <= info.iw, `(${info.sw} <= ${info.iw})`)
      if (p === "about") check(`${tag} count-up reads 500+`, info.count === "500+", `(${info.count})`)
      await page.close()
    }
    await ctx.close()
  }

  // ---- (a) 2 viewports x 2 schemes ----
  for (const vp of VIEWPORTS) {
    for (const scheme of SCHEMES) {
      const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme })
      for (const p of PAGES) {
        const errors = []
        const page = await ctx.newPage()
        watch(page, errors)
        await page.goto(`${base}/${p}.html`)
        await sleep(1800)
        const tag = `${p} [${vp.width}px, ${scheme}]`
        await scrollThrough(page)
        const info = await page.evaluate((headings) => {
          const revs = [...document.querySelectorAll(".rb-reveal")]
          return {
            revs: revs.length,
            notIn: revs.filter((e) => !e.classList.contains("rb-in")).length,
            notOpaque: revs.filter((e) => getComputedStyle(e).opacity !== "1").length,
            heads: [...document.querySelectorAll(headings)].map((e) => ({
              split: e.classList.contains("rb-split"),
              label: e.getAttribute("aria-label"),
              text: e.textContent.replace(/\s+/g, " ").trim(),
              words: e.querySelectorAll(".rb-word").length,
              wordsHidden: [...e.querySelectorAll(".rb-word")].filter((w) => getComputedStyle(w).opacity !== "1").length,
            })),
            em: document.querySelectorAll(".hero h1 em").length,
            em3: document.querySelectorAll(".hero h1 em .rb-word").length,
            sw: document.documentElement.scrollWidth,
            iw: window.innerWidth,
          }
        }, HEADINGS)
        check(`${tag} no console or page errors`, errors.length === 0, errors.join(" | ").slice(0, 200))
        check(`${tag} all ${info.revs} .rb-reveal revealed to opacity 1`, info.revs > 0 && info.notIn === 0 && info.notOpaque === 0, `(not in ${info.notIn}, not opaque ${info.notOpaque})`)
        const base0 = baselineText[p] || []
        // After the entrance each heading is restored: own markup, no stale aria-label
        const labelOk = info.heads.length === base0.length && info.heads.every((h, i) => !h.split && h.label === null && h.words === 0 && h.text === base0[i])
        check(`${tag} headings restored to their own text, no leftover aria-label`, labelOk, labelOk ? "" : JSON.stringify(info.heads.map((h) => [h.split, h.label, h.words])).slice(0, 160))
        const sectionTitlesPlayed = info.heads.every((h) => h.wordsHidden === 0)
        check(`${tag} all heading words visible after scroll`, sectionTitlesPlayed)
        if (p === "index") check(`${tag} hero <em> survives`, info.em === 1, `(em ${info.em})`)
        check(`${tag} no horizontal overflow`, info.sw <= info.iw, `(${info.sw} <= ${info.iw})`)
        await page.close()
      }
      await ctx.close()
    }
  }

  // ---- (a2) paths a direct load never takes ----
  {
    const ctx = await browser.newContext({ viewport: VIEWPORTS[0] })
    // mid-entrance: the split heading carries its text in aria-label
    let page = await ctx.newPage()
    await page.goto(`${base}/about.html`)
    const mid = await page.evaluate(() => {
      const h = document.querySelector(".page-header h1")
      return { label: h.getAttribute("aria-label"), words: h.querySelectorAll(".rb-word[aria-hidden=true]").length, text: h.textContent.replace(/\s+/g, " ").trim() }
    })
    check("about h1 mid-entrance: aria-label equals text, words aria-hidden", mid.words > 0 && mid.label === mid.text, JSON.stringify(mid))
    await page.close()

    // the hero h1 must not blink out when its entrance ends and the markup is restored
    page = await ctx.newPage()
    await page.goto(`${base}/index.html`)
    await sleep(700)
    const blink = await page.evaluate(async () => {
      const h = document.querySelector(".hero h1")
      let min = 1
      const t0 = performance.now()
      while (performance.now() - t0 < 3500) {
        if (!h.querySelector(".rb-word")) min = Math.min(min, parseFloat(getComputedStyle(h).opacity))
        await new Promise((r) => requestAnimationFrame(r))
      }
      return { min, restored: !h.querySelector(".rb-word") }
    })
    check("index hero h1 stays visible after its entrance is restored", blink.restored && blink.min === 1, JSON.stringify(blink))
    await page.close()

    // internal navigation (the .vt-arrival path)
    page = await ctx.newPage()
    const errors = []
    watch(page, errors)
    await page.goto(`${base}/index.html`)
    await sleep(1500)
    await Promise.all([page.waitForURL(/about\.html/), page.click('.nav-menu a[href="about.html"]')])
    const arrived = await page.evaluate(() => document.documentElement.classList.contains("vt-arrival"))
    // straight after arriving: the first screen is already complete, nothing hidden or split
    const early = await page.evaluate(() => {
      const h = document.querySelector(".page-header h1")
      const above = [...document.querySelectorAll("main *, section *")].filter((e) => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.height > 0 && !e.classList.contains("rb-spotlight") })
      return { h: getComputedStyle(h).opacity === "1" && !h.querySelector(".rb-word"), hidden: above.filter((e) => getComputedStyle(e).opacity === "0").length, revealsAbove: above.filter((e) => e.classList.contains("rb-reveal")).length }
    })
    check("nav click index -> about: first screen complete on arrival, no entrance replayed", early.h && early.hidden === 0 && early.revealsAbove === 0, JSON.stringify(early))
    await sleep(2500)
    const nav = await page.evaluate(() => {
      const vis = (e) => getComputedStyle(e).opacity === "1"
      const h = document.querySelector(".page-header h1")
      const inView = [...document.querySelectorAll(".rb-reveal")].filter((e) => {
        const r = e.getBoundingClientRect()
        return r.top < innerHeight * 0.8 && r.bottom > 0
      })
      return { h: vis(h) && h.querySelectorAll(".rb-word").length === 0 && !h.hasAttribute("aria-label"), inView: inView.length, hidden: inView.filter((e) => !vis(e)).length }
    })
    check("nav click index -> about: arrives via .vt-arrival", arrived)
    check("nav click index -> about: h1 visible and restored, in-view reveals shown, no errors", nav.h && nav.hidden === 0 && errors.length === 0, JSON.stringify(nav) + errors.join("|").slice(0, 120))
    // back to the home page by click: heading and aurora are there at once
    await Promise.all([page.waitForURL(/index\.html/), page.click('.nav-menu a[href="index.html"]')])
    const home = await page.evaluate(() => {
      const h = document.querySelector(".hero h1"), c = document.querySelector("canvas.hero-aurora")
      return { h: getComputedStyle(h).opacity, words: h.querySelectorAll(".rb-word").length, canvas: c ? getComputedStyle(c).opacity : null }
    })
    check("nav click about -> index: hero heading and aurora present on arrival", home.h === "1" && home.words === 0 && home.canvas === "1", JSON.stringify(home))
    await sleep(1500)
    const f1 = await page.evaluate(() => +document.querySelector("canvas.hero-aurora").dataset.frames)
    await sleep(500)
    const f2 = await page.evaluate(() => +document.querySelector("canvas.hero-aurora").dataset.frames)
    check("nav click about -> index: aurora loop runs after the zoom", f2 > f1, `(${f1} -> ${f2})`)
    await page.close()

    // script.min.js fails to load while the inline head script still runs
    page = await ctx.newPage()
    await page.route(/script\.min\.js/, (r) => r.abort())
    await page.goto(`${base}/index.html`)
    await sleep(3200)
    const dead = await page.evaluate(() => {
      const all = [...document.querySelectorAll("main *, section *")].filter((e) => e.tagName !== "CANVAS" && e.offsetParent !== null)
      return all.filter((e) => getComputedStyle(e).opacity === "0").map((e) => e.tagName + "." + e.className).slice(0, 5)
    })
    check("index with script.min.js blocked: nothing left at opacity 0", dead.length === 0, dead.join(", "))
    await page.close()

    // booking status page: its polled h1 is never split
    page = await ctx.newPage()
    await page.goto(`${base}/booking-confirmed.html?id=x`)
    await sleep(1500)
    const bk = await page.evaluate(() => {
      const h = document.querySelector("h1")
      return { label: h.getAttribute("aria-label"), words: h.querySelectorAll(".rb-word").length, op: getComputedStyle(h).opacity }
    })
    check("booking-confirmed h1 is not split and has no aria-label", bk.label === null && bk.words === 0 && bk.op === "1", JSON.stringify(bk))
    await page.close()
    await ctx.close()
  }

  // ---- (b) reduced motion ----
  {
    const ctx = await browser.newContext({ viewport: VIEWPORTS[0], reducedMotion: "reduce" })
    for (const p of PAGES) {
      const errors = []
      const page = await ctx.newPage()
      watch(page, errors)
      await page.goto(`${base}/${p}.html`)
      await sleep(400)
      const tag = `${p} [reduced motion]`
      const early = await page.evaluate(
        ([sel, headings]) => ({
          hiddenTargets: [...document.querySelectorAll(sel)].filter((e) => getComputedStyle(e).opacity !== "1").length,
          hiddenHeads: [...document.querySelectorAll(headings)].filter((e) => getComputedStyle(e).opacity !== "1").length,
          revClass: document.querySelectorAll(".rb-reveal").length,
          wordsHidden: [...document.querySelectorAll(".rb-word")].filter((e) => getComputedStyle(e).opacity !== "1").length,
          count: document.querySelector("[data-countup]")?.textContent.trim() ?? null,
          f1: document.querySelector("canvas.hero-aurora")?.dataset.frames ?? null,
        }),
        [REVEAL_SELECTORS, HEADINGS]
      )
      await sleep(600)
      const late = await page.evaluate(() => ({
        anims: document.getAnimations().filter((a) => a.playState === "running").map((a) => a.animationName || a.constructor.name),
        f2: document.querySelector("canvas.hero-aurora")?.dataset.frames ?? null,
        count: document.querySelector("[data-countup]")?.textContent.trim() ?? null,
      }))
      check(`${tag} nothing hidden at load`, early.hiddenTargets === 0 && early.hiddenHeads === 0 && early.wordsHidden === 0 && early.revClass === 0, JSON.stringify(early).slice(0, 140))
      check(`${tag} no running animations`, late.anims.length === 0, late.anims.join(","))
      check(`${tag} no console or page errors`, errors.length === 0, errors.join(" | ").slice(0, 200))
      if (p === "about") check(`${tag} count-up reads 500+ immediately`, early.count === "500+" && late.count === "500+", `(${early.count} / ${late.count})`)
      if (p === "index") {
        check(`${tag} aurora draws exactly one static frame`, early.f1 !== null && late.f2 !== null && Number(late.f2) >= 1 && early.f1 === late.f2, `(frames ${early.f1} -> ${late.f2})`)
      }
      await page.close()
    }
    await ctx.close()
  }

  // ---- (d) spotlight hover and touch ----
  {
    const ctx = await browser.newContext({ viewport: VIEWPORTS[0] })
    const page = await ctx.newPage()
    await page.goto(`${base}/index.html`)
    await sleep(1200)
    const card = page.locator(".service-preview-card").first()
    await card.scrollIntoViewIfNeeded()
    await sleep(1000)
    const box = await card.boundingBox()
    const read = () => card.evaluate((el) => ({ x: el.style.getPropertyValue("--rb-x"), y: el.style.getPropertyValue("--rb-y") }))
    await page.mouse.move(box.x + 30, box.y + 30)
    await sleep(150)
    const a = await read()
    await page.mouse.move(box.x + box.width - 40, box.y + box.height - 40)
    await sleep(500)
    const b = await read()
    const glow = await card.evaluate((el) => {
      const s = getComputedStyle(el.querySelector(".rb-spotlight"))
      return { bg: s.backgroundImage, op: s.opacity }
    })
    check("hover moves --rb-x/--rb-y", a.x !== "" && b.x !== "" && (a.x !== b.x || a.y !== b.y), `(${a.x},${a.y} -> ${b.x},${b.y})`)
    check("hover draws a radial gradient at full opacity", /radial-gradient/.test(glow.bg) && glow.op === "1", `(opacity ${glow.op})`)
    await ctx.close()

    const touch = await browser.newContext({ viewport: VIEWPORTS[1], hasTouch: true, isMobile: true })
    const tp = await touch.newPage()
    await tp.goto(`${base}/index.html`)
    await sleep(1200)
    const n = await tp.evaluate(() => document.querySelectorAll(".rb-spotlight").length)
    check("touch emulation adds no .rb-spotlight", n === 0, `(${n})`)
    await touch.close()
  }

  // ---- (e) contrast + (g) screenshots ----
  for (const vp of VIEWPORTS) {
    for (const scheme of SCHEMES) {
      const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme })
      const page = await ctx.newPage()
      await page.goto(`${base}/index.html`)
      await sleep(3500)
      const tag = `hero [${vp.width}px, ${scheme}]`
      const live = await page.evaluate(() => document.querySelector("canvas.hero-aurora")?.dataset.frames ?? null)
      check(`${tag} aurora canvas is drawing`, live !== null && Number(live) > 0, `(frames ${live})`)
      await page.screenshot({ path: path.join(here, `hero-${vp.width}-${scheme}.png`) })
      const worstAll = []
      for (let i = 0; i < 3; i++) {
        worstAll.push(...(await heroContrast(page)))
        await sleep(1500)
      }
      const byEl = {}
      for (const r of worstAll) byEl[r.el] = Math.min(byEl[r.el] ?? Infinity, r.worst)
      for (const [el, w] of Object.entries(byEl)) check(`${tag} contrast ${el} >= 4.5`, w >= 4.5, `(worst ${w.toFixed(2)}:1)`)
      await ctx.close()
    }
  }

  // ---- aurora pauses when hidden / off-screen ----
  {
    const ctx = await browser.newContext({ viewport: VIEWPORTS[0] })
    const page = await ctx.newPage()
    await page.goto(`${base}/index.html`)
    await sleep(1500)
    const f = () => page.evaluate(() => Number(document.querySelector("canvas.hero-aurora").dataset.frames))
    const f0 = await f()
    await sleep(400)
    const f1 = await f()
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await sleep(500)
    const g0 = await f()
    await sleep(500)
    const g1 = await f()
    check("aurora loop runs on-screen", f1 > f0, `(${f0} -> ${f1})`)
    check("aurora loop pauses when hero is off-screen", g1 === g0, `(${g0} -> ${g1})`)
    await ctx.close()
  }

  // ---- (f) booking modal + API tests ----
  {
    const dbDir = mkdtempSync(path.join(tmpdir(), "emm-verify-"))
    api = spawn("node", ["server.js"], {
      cwd: path.join(root, "booking-api"),
      env: { ...process.env, DEV_FAKE_CALENDAR: "1", STATIC_DIR: root, PORT: String(apiPort), DB_PATH: path.join(dbDir, "b.db"), SITE_ORIGIN: apiBase, API_BASE_URL: apiBase },
      stdio: "ignore",
    })
    await sleep(2000)
    const ctx = await browser.newContext({ viewport: VIEWPORTS[0] })
    const page = await ctx.newPage()
    const errors = []
    watch(page, errors)
    await page.goto(`${apiBase}/professionals.html`)
    await sleep(1500)
    const btn = page.locator("[data-book]").first()
    await btn.scrollIntoViewIfNeeded()
    await btn.click()
    await page.waitForFunction(() => document.getElementById("booking-modal").style.display === "block", null, { timeout: 5000 }).catch(() => {})
    const opened = await page.evaluate(() => document.getElementById("booking-modal").style.display === "block")
    check("booking modal opens", opened)
    let slots = 0
    if (opened) {
      const online = page.locator("#bk-choice-online")
      if (await online.isVisible().catch(() => false)) await online.click()
      await sleep(300)
      for (let d = 1; d <= 14 && !slots; d++) {
        const date = new Date(Date.now() + d * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" })
        await page.fill("#bk-date", date)
        await page.dispatchEvent("#bk-date", "change")
        await sleep(500)
        slots = await page.locator("#bk-slots button").count()
      }
    }
    check("booking modal lists slots", slots > 0, `(${slots} slots)`)
    check("professionals page no script errors", errors.length === 0, errors.join(" | ").slice(0, 200))
    await ctx.close()
    const t = spawnSync("npm", ["test"], { cwd: path.join(root, "booking-api"), encoding: "utf8" })
    const tail = (t.stdout || "").split("\n").filter((l) => /^(ℹ|#) (pass|fail)|^✖ (?!failing)/.test(l)).join(" ").slice(0, 300)
    check("booking-api npm test", t.status === 0, tail)
  }

  await browser.close()
} catch (e) {
  console.log("FAIL  script error: " + (e && e.stack ? e.stack : e))
  failed++
} finally {
  server.kill()
  if (api) api.kill()
}
console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll checks passed")
process.exit(failed ? 1 : 0)
