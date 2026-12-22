// Google Analytics, only with consent: nothing is requested from Google until the visitor presses Allow.
// The choice is kept in localStorage ('yes' | 'no'). "Cookie settings" in the footer reopens the question.
;(() => {
  const ID = "G-3C373SV5RP"
  const KEY = "emm-analytics"
  // The booking result pages have a booking id in the address, so they never load the tag.
  const PRIVATE = /^\/booking-/.test(location.pathname)
  // Live address only (it comes from site.config.json), so local and test copies are never counted.
  const canonical = document.querySelector('link[rel="canonical"]')
  const LIVE = !!canonical && new URL(canonical.href).host === location.host

  const read = () => { try { return localStorage.getItem(KEY) } catch { return null } }
  const write = (v) => { try { localStorage.setItem(KEY, v) } catch { /* private mode: ask again next visit */ } }
  // Addresses are sent without anything after "?" or "#".
  const clean = (url) => {
    try {
      const u = new URL(url)
      return u.origin === location.origin ? u.origin + u.pathname : u.origin + "/"
    } catch { return "" }
  }

  let loaded = false
  function load() {
    if (loaded || PRIVATE || !LIVE) return
    loaded = true
    window.dataLayer = window.dataLayer || []
    // Same shape as Google's snippet: gtag must push the arguments object.
    window.gtag = function () { window.dataLayer.push(arguments) }
    window.gtag("consent", "default", {
      analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
    })
    // The tag sends the page view itself. It uses these cleaned values only when they are set before "js";
    // any later and it sends the real address.
    window.gtag("set", {
      page_location: clean(location.href), page_referrer: clean(document.referrer), page_title: document.title,
      allow_google_signals: false, allow_ad_personalization_signals: false,
    })
    window.gtag("js", new Date())
    window.gtag("config", ID)
    const s = document.createElement("script")
    s.async = true
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID
    document.head.appendChild(s)
  }

  function stop() {
    if (window.gtag) window.gtag("consent", "update", { analytics_storage: "denied" })
    const parts = location.hostname.split(".")
    const domains = ["", ...parts.map((_, i) => parts.slice(i).join(".")).filter((d) => d.includes("."))]
    for (const c of document.cookie.split(";")) {
      const name = c.split("=")[0].trim()
      if (!name.startsWith("_ga")) continue
      for (const d of domains) document.cookie = `${name}=; Max-Age=0; path=/${d ? "; domain=." + d : ""}`
    }
    if (loaded) location.reload()
  }

  let box
  function ask(focus) {
    if (!box) {
      box = document.createElement("section")
      box.className = "consent"
      box.setAttribute("aria-label", "Cookie choice")
      box.innerHTML =
        '<p>May we count your visit with Google Analytics? It sets cookies and tells Google which pages you open here, ' +
        'including pages about specific services. <a href="cookies.html">Cookie Policy</a></p>' +
        '<div class="consent-actions"><button type="button" class="btn btn-secondary" data-consent="yes">Allow</button>' +
        '<button type="button" class="btn btn-secondary" data-consent="no">No thanks</button></div>'
      box.addEventListener("click", (e) => {
        const b = e.target.closest("[data-consent]")
        if (!b) return
        write(b.dataset.consent)
        box.hidden = true
        if (b.dataset.consent === "yes") load()
        else stop()
      })
      document.body.appendChild(box)
    }
    box.hidden = false
    if (focus) box.querySelector("button").focus()
  }

  document.querySelectorAll("[data-consent-open]").forEach((b) => {
    b.hidden = false
    b.addEventListener("click", () => ask(true))
  })

  const choice = read()
  if (choice === "yes") load()
  else if (choice !== "no" && !PRIVATE) ask(false)
})()
