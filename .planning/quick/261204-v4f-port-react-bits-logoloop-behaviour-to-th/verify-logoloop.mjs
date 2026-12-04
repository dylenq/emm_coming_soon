// Playwright check for the partner ribbon loop. Run: NODE_PATH=$(npm root -g) node verify-logoloop.mjs
import { createRequire } from "node:module"
import { spawn } from "node:child_process"
import { fileURLToPath } from "node:url"
import path from "node:path"
const require = createRequire(import.meta.url)
const { chromium } = require("playwright")

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..")
const port = 8765
const base = `http://127.0.0.1:${port}`
const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: root, stdio: "ignore" })
let failed = 0
const check = (name, ok, extra = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`)
  if (!ok) failed++
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const tx = (page) =>
  page.evaluate(() => {
    const m = new DOMMatrix(getComputedStyle(document.querySelector(".partners-track")).transform)
    return m.m41
  })

try {
  await sleep(800)
  const browser = await chromium.launch()
  const pages = ["index.html", "about.html", "gallery.html"]

  for (const scheme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: scheme })
    // Fast loop so the wrap point is reached in seconds (registered before script.js)
    await ctx.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        document.querySelectorAll(".partners-ribbon").forEach((r) => (r.dataset.speed = "1500"))
      })
    })
    for (const p of pages) {
      const page = await ctx.newPage()
      await page.goto(`${base}/${p}`)
      await page.waitForSelector(".partners-ribbon.is-looping", { timeout: 5000 }).catch(() => {})
      const tag = `${p} [${scheme}]`
      const info = await page.evaluate(() => ({
        looping: !!document.querySelector(".partners-ribbon.is-looping"),
        visible: document.querySelectorAll(".partners-track > ul.partners-list:not([aria-hidden])").length,
        clones: document.querySelectorAll(".partners-track > ul[aria-hidden='true']").length,
        filter: getComputedStyle(document.querySelector(".partner-item")).filter,
      }))
      check(`${tag} is-looping`, info.looping)
      check(`${tag} one non-hidden list`, info.visible === 1, `(${info.visible})`)
      check(`${tag} clones present`, info.clones >= 1, `(${info.clones})`)
      check(`${tag} grayscale filter`, /grayscale/.test(info.filter), info.filter)
      if (scheme === "light") {
        await page.locator(".partners-ribbon").scrollIntoViewIfNeeded()
        await sleep(600)
        const a = await tx(page)
        await sleep(500)
        const b = await tx(page)
        check(`${tag} transform advances`, a !== b, `(${a.toFixed(1)} -> ${b.toFixed(1)})`)

        // Wrap continuity: sample translateX per frame across more than one period
        const res = await page.evaluate(async () => {
          const ribbon = document.querySelector(".partners-ribbon")
          const lists = document.querySelectorAll(".partners-track > .partners-list")
          const P = lists[1].getBoundingClientRect().left - lists[0].getBoundingClientRect().left
          const track = document.querySelector(".partners-track")
          const xs = []
          const t0 = performance.now()
          await new Promise((resolve) => {
            const f = () => {
              xs.push(new DOMMatrix(getComputedStyle(track).transform).m41)
              if (performance.now() - t0 > (P / 1500) * 1000 * 1.3) resolve()
              else requestAnimationFrame(f)
            }
            requestAnimationFrame(f)
          })
          // unwrap: a wrap shows as a jump of about +P; the visual position equals the unwrapped one mod P
          const steps = []
          let wraps = 0
          for (let i = 1; i < xs.length; i++) {
            let d = xs[i] - xs[i - 1]
            if (d > P / 2) { d -= P; wraps++ }
            steps.push(Math.abs(d))
          }
          steps.sort((p, q) => p - q)
          return { P, wraps, median: steps[Math.floor(steps.length / 2)], max: steps[steps.length - 1], n: xs.length }
        })
        check(`${tag} wrap seamless`, res.wraps >= 1 && res.max < Math.max(3 * res.median, 6), JSON.stringify(res))

        // Hover eases to a stop, then resumes
        const box = await page.locator(".partners-ribbon-inner").boundingBox()
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        await sleep(1500)
        const h1 = await tx(page)
        await sleep(200)
        const h2 = await tx(page)
        check(`${tag} hover stops`, Math.abs(h2 - h1) < 0.5, `(delta ${(h2 - h1).toFixed(3)})`)
        await page.mouse.move(5, 5)
        await sleep(1500)
        const r1 = await tx(page)
        await sleep(200)
        const r2 = await tx(page)
        check(`${tag} resumes after leave`, Math.abs(r2 - r1) > 2, `(delta ${(r2 - r1).toFixed(2)})`)
      }
      await page.close()
    }
    await ctx.close()
  }

  // Reduced motion: static, no engine
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" })
    for (const p of pages) {
      const page = await ctx.newPage()
      await page.goto(`${base}/${p}`)
      await sleep(800)
      const looping = await page.evaluate(() => !!document.querySelector(".partners-ribbon.is-looping"))
      const clones = await page.evaluate(() => document.querySelectorAll(".partners-track > ul[aria-hidden]").length)
      const a = await tx(page)
      await sleep(500)
      const b = await tx(page)
      const ox = await page.evaluate(() => getComputedStyle(document.querySelector(".partners-ribbon-inner")).overflowX)
      check(`${p} [reduced] no loop, static, scrollable`, !looping && clones === 0 && a === b && ox === "auto", `(looping=${looping} clones=${clones} overflowX=${ox})`)
      await page.close()
    }
    await ctx.close()
  }

  // Mobile: no horizontal page overflow
  {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } })
    for (const p of pages) {
      const page = await ctx.newPage()
      await page.goto(`${base}/${p}`)
      await sleep(800)
      const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, looping: !!document.querySelector(".partners-ribbon.is-looping") }))
      check(`${p} [375px] no overflow, looping`, r.sw <= r.iw && r.looping, JSON.stringify(r))
      await page.close()
    }
    await ctx.close()
  }

  // contact.html has no ribbon: no console errors
  {
    const ctx = await browser.newContext()
    const page = await ctx.newPage()
    const errs = []
    page.on("console", (m) => m.type() === "error" && errs.push(m.text()))
    page.on("pageerror", (e) => errs.push(String(e)))
    await page.goto(`${base}/contact.html`)
    await sleep(800)
    // external CDN failures (offline) are not ours
    const own = errs.filter((e) => !/net::ERR|Failed to load resource/.test(e))
    check("contact.html no console errors", own.length === 0, own.join(" | "))
    await ctx.close()
  }
  await browser.close()
} finally {
  server.kill()
}
console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll checks passed")
process.exit(failed ? 1 : 0)
