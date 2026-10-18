// Online booking: slots from Google Calendar, payment via PayHere (see booking-api/).
;(() => {
  const API = "" // site and API share an origin (same container)
  const $ = (id) => document.getElementById(id)
  const form = $("booking-form-v2")
  if (!form) return

  let catalog = [], pro = null, slot = null, opener = null, slotRequest = 0 // opener: the Book button that opened the modal

  const money = (n) => `LKR ${Number(n).toLocaleString("en-US")}`
  const setError = (m) => { $("bk-error").textContent = m || "" }
  // Show and hide through style.display, never the hidden attribute: .btn and any flex or grid box ignore [hidden].
  const show = (el, visible) => { el.style.display = visible ? "" : "none" }

  async function api(path, opts) {
    const r = await fetch(API + path, opts)
    const body = await r.json().catch(() => ({}))
    if (!r.ok) throw Object.assign(new Error(body.error || "Something went wrong"), { status: r.status })
    return body
  }

  // One cached fetch shared by the page-load button gating and the modal. It re-fetches until a load succeeds.
  async function loadCatalog() {
    if (!catalog.length) catalog = await api("/api/catalog")
    return catalog
  }

  function currentType() {
    return pro?.sessions.find((s) => s.id === $("bk-type").value)
  }

  function showPrice() {
    const t = currentType()
    $("bk-price").textContent = t ? `${money(t.priceLKR)} · ${t.minutes} minutes` : ""
  }

  async function loadSlots() {
    slot = null
    const request = ++slotRequest // only the latest request may draw: a newer one, or Back, supersedes a slow answer
    const box = $("bk-slots"), date = $("bk-date").value
    if (!date || !currentType()) return
    box.innerHTML = '<p class="bk-hint">Checking availability…</p>'
    try {
      const { slots } = await api(`/api/slots?pro=${pro.id}&type=${$("bk-type").value}&date=${date}`)
      if (request !== slotRequest) return
      if (!slots.length) { box.innerHTML = '<p class="bk-hint">No times available that day. Try another date.</p>'; return }
      box.innerHTML = ""
      for (const iso of slots) {
        const b = document.createElement("button")
        b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", "false")
        b.textContent = new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Asia/Colombo", hour: "2-digit", minute: "2-digit" })
        b.addEventListener("click", () => {
          box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", "false"))
          b.setAttribute("aria-checked", "true"); slot = iso
        })
        box.appendChild(b)
      }
    } catch {
      if (request !== slotRequest) return
      box.innerHTML = '<p class="bk-hint">Could not load times. Please try again shortly.</p>'
    }
  }

  // The modal's own close, used by the In person hand-off so it does not depend on script order. The x button, the
  // backdrop and Escape still close through the legacy handlers in script.js, which stay in place.
  function closeBookingModal() {
    $("booking-modal").style.display = "none"
    document.body.style.overflow = "auto"
    opener?.focus()
  }

  // A blank online form: first session type, no date, no slot, no error. The client's own details are left alone.
  function resetOnlineFields() {
    slot = null
    slotRequest += 1 // a slot list still on its way must not repopulate the cleared form
    setError("")
    $("bk-date").value = ""
    const types = $("bk-type")
    types.innerHTML = ""
    for (const s of pro.sessions) {
      const option = document.createElement("option")
      option.value = s.id
      option.textContent = s.label // text, never markup: catalog labels are typed by people
      types.appendChild(option)
    }
    types.value = pro.sessions.length ? pro.sessions[0].id : ""
    $("bk-slots").innerHTML = '<p class="bk-hint">Choose a date to see available times.</p>'
    $("bk-date").min = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" })
    showPrice()
  }

  // The first step: only the cards the server says exist, and a note for the one that does not. Never skipped (D-03).
  function showChoice() {
    $("modal-title").textContent = `Book a session with ${pro.name}`
    const online = $("bk-choice-online"), inPerson = $("bk-choice-inperson")
    show(online, pro.online)
    show(inPerson, pro.inPerson)
    online.setAttribute("aria-checked", "false")
    inPerson.setAttribute("aria-checked", "false")
    const note = !pro.online ? `Online sessions with ${pro.name} coming soon`
      : !pro.inPerson ? `In-person sessions with ${pro.name} coming soon` : ""
    $("bk-choice-note").textContent = note
    show($("bk-choice"), true)
    show(form, false)
    const first = pro.online ? online : inPerson
    first.focus()
  }

  function chooseOnline() {
    $("bk-choice-online").setAttribute("aria-checked", "true")
    $("bk-choice-inperson").setAttribute("aria-checked", "false")
    resetOnlineFields()
    show($("bk-choice"), false)
    show(form, true)
    $("bk-type").focus()
  }

  function chooseInPerson() {
    // The server already vets this link. Refusing anything but https here keeps a corrupted response from opening a page.
    if (typeof pro.docUrl !== "string" || !pro.docUrl.startsWith("https://")) return
    $("bk-choice-inperson").setAttribute("aria-checked", "true")
    $("bk-choice-online").setAttribute("aria-checked", "false")
    // Called straight from the click, so popup blockers allow it. noopener keeps the new tab away from this page.
    window.open(pro.docUrl, "_blank", "noopener")
    closeBookingModal()
  }

  window.openBookingModal = async function (proId) {
    setError("")
    try { await loadCatalog() }
    catch { alert("Booking is temporarily unavailable. Please contact us."); return }
    const found = catalog.find((p) => p.id === proId)
    if (!found || (!found.online && !found.inPerson)) return // nothing to offer, so the modal never opens
    pro = found
    form.reset()
    $("booking-modal").style.display = "block"
    document.body.style.overflow = "hidden"
    showChoice()
  }

  // Each Book button carries data-book="<practitioner id>" and its click is bound here, not inline in the page.
  function bindBookButtons() {
    document.querySelectorAll("[data-book]").forEach((btn) => {
      btn.addEventListener("click", () => {
        opener = btn
        return window.openBookingModal(btn.getAttribute("data-book"))
      })
    })
  }

  // Hide the Book button of a practitioner with neither option (style.display, because .btn sets display and beats
  // [hidden]). If the catalog cannot be loaded the buttons stay visible, so a click still reaches the alert above.
  async function gateBookButtons() {
    try { await loadCatalog() } catch { return }
    document.querySelectorAll("[data-book]").forEach((btn) => {
      const p = catalog.find((x) => x.id === btn.getAttribute("data-book"))
      if (!p || (!p.online && !p.inPerson)) btn.style.display = "none"
    })
  }

  // Returning from PayHere via Back restores the page from cache with the button still disabled
  window.addEventListener("pageshow", (e) => { if (e.persisted) $("bk-submit").disabled = false })

  $("bk-type").addEventListener("change", () => { showPrice(); loadSlots() })
  $("bk-date").addEventListener("change", loadSlots)

  $("bk-choice-online").addEventListener("click", chooseOnline)
  $("bk-choice-inperson").addEventListener("click", chooseInPerson)
  // Back clears the session type, date and slot (D-04) and keeps name, email, phone and notes.
  $("bk-back").addEventListener("click", () => {
    resetOnlineFields()
    showChoice()
  })

  form.addEventListener("submit", async (e) => {
    e.preventDefault(); setError("")
    if (!slot) return setError("Please choose a date and time.")
    if (!form.checkValidity()) return form.reportValidity()
    const btn = $("bk-submit"); btn.disabled = true
    try {
      const r = await api("/api/bookings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pro: pro.id, type: $("bk-type").value, start: slot,
          name: $("client-name").value.trim(), email: $("client-email").value.trim(),
          phone: $("client-phone").value.trim(), notes: $("session-notes").value.trim(),
        }),
      })
      const pay = $("bk-payhere"); pay.action = r.action; pay.innerHTML = ""
      for (const [k, v] of Object.entries(r.fields)) {
        const i = document.createElement("input"); i.type = "hidden"; i.name = k; i.value = v; pay.appendChild(i)
      }
      pay.submit()
    } catch (err) {
      btn.disabled = false
      setError(err.message)
      if (err.status === 409) loadSlots()
    }
  })

  bindBookButtons()
  gateBookButtons()
})()
