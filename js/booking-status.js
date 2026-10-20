// Polls the booking API until the PayHere notify callback has confirmed the booking.
;(() => {
  const API = "" // site and API share an origin (same container)
  const id = new URLSearchParams(location.search).get("id")
  const h1 = document.querySelector("h1"), msg = document.getElementById("bk-msg")
  const show = (t, m) => { h1.textContent = t; msg.textContent = m }
  if (!id) return show("Booking not found", "We couldn't find a booking to check. Please contact us.")
  let tries = 0
  const poll = async () => {
    try {
      const r = await fetch(`${API}/api/bookings/${encodeURIComponent(id)}`)
      if (r.status === 404) return show("Booking not found", "We couldn't find that booking. Please check the link or contact us.")
      if (!r.ok) throw new Error("status " + r.status) // transient server error: retry below
      const b = await r.json()
      if (b.status === "paid") {
        const when = new Date(b.start).toLocaleString("en-GB", { timeZone: "Asia/Colombo", dateStyle: "full", timeStyle: "short" })
        return show("Booking confirmed", `Your session is booked for ${when} (Sri Lanka time). Your Google Meet link will arrive by email shortly.`)
      }
      if (b.status === "conflict") return show("Time no longer available", "That time was taken while your payment was processing. We'll contact you to rebook or refund.")
      if (b.status === "failed") return show("Payment failed", "Your payment did not go through. Please try booking again.")
      if (b.status === "expired") return show("Booking expired", "We didn't receive your payment in time, so the time slot was released. If you were charged, we'll email you shortly or contact us. Otherwise please book again.")
    } catch {}
    if (++tries < 20) setTimeout(poll, 3000)
    else show("Still confirming", "Payment confirmation is taking longer than usual. If you were charged, we'll email you shortly, or contact us.")
  }
  poll()
})()
