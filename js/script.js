// Enhanced JavaScript for Every Mind Matters Website

// DOM Elements
const mobileMenu = document.getElementById("mobile-menu")
const navMenu = document.getElementById("nav-menu")
const modal = document.getElementById("booking-modal")
// Matches the hamburger breakpoint in css/styles.css ("Calm refresh" block)
const MOBILE_NAV_MAX = 1100

// Initialize when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
  initializeWebsite()
  setupEventListeners()
  setupFormValidation()
  setupAnimations()
  setupAccessibility()
  setupIntersectionObserver()
  setupAnalyticsTracking()
  handleAnchorScrolling()
  setupLogoLoop()
})

// Logo loop: continuous rAF marquee for the partner ribbons (behaviour ported
// from React Bits LogoLoop). Markup is one .partners-list; clones are added
// here, so without JS or under reduced motion it stays a static scrollable row.
function setupLogoLoop() {
  const ribbons = document.querySelectorAll(".partners-ribbon")
  if (!ribbons.length) return

  const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)")
  const SMOOTH_TAU = 0.25 // seconds; easing time constant for hover stop/resume
  const controllers = []

  ribbons.forEach((ribbon) => {
    const track = ribbon.querySelector(".partners-track")
    const inner = ribbon.querySelector(".partners-ribbon-inner")
    const list = track && track.querySelector(".partners-list")
    if (!track || !inner || !list) return

    const speed = parseFloat(ribbon.dataset.speed) || 40 // px per second
    const sign = ribbon.dataset.direction === "right" ? -1 : 1
    let period = 0
    let copies = 0
    let offset = 0
    let velocity = 0
    let last = null
    let raf = 0
    let hovered = false
    let focused = false
    let inView = true
    let active = false
    let resizeObserver = null
    let viewObserver = null

    const clones = () => track.querySelectorAll(".partners-list[aria-hidden]")

    const measure = () => {
      const width = list.getBoundingClientRect().width
      if (!(width > 0)) return
      const needed = Math.max(2, Math.ceil(inner.clientWidth / width) + 2)
      if (needed === copies && Math.abs(width - period) < 0.5) return
      clones().forEach((el) => el.remove())
      for (let i = 1; i < needed; i++) {
        const copy = list.cloneNode(true)
        copy.setAttribute("aria-hidden", "true")
        track.appendChild(copy)
      }
      copies = needed
      // Exact period: distance between the first two list origins
      const second = track.querySelectorAll(".partners-list")[1]
      const exact = second
        ? second.getBoundingClientRect().left - list.getBoundingClientRect().left
        : width
      period = exact > 0 ? exact : width
      offset = ((offset % period) + period) % period
    }

    const frame = (now) => {
      raf = 0
      if (!active || !inView || document.visibilityState !== "visible") return
      if (last === null) last = now
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      const target = hovered || focused ? 0 : speed * sign
      velocity += (target - velocity) * (1 - Math.exp(-dt / SMOOTH_TAU))
      if (period > 0) {
        offset = (((offset + velocity * dt) % period) + period) % period
        track.style.transform = "translate3d(" + -offset + "px,0,0)"
      }
      raf = requestAnimationFrame(frame)
    }

    const sync = () => {
      const shouldRun = active && inView && document.visibilityState === "visible"
      if (shouldRun && !raf) {
        last = null
        raf = requestAnimationFrame(frame)
      } else if (!shouldRun && raf) {
        cancelAnimationFrame(raf)
        raf = 0
        last = null
      }
    }

    const onEnter = (e) => {
      if (e.pointerType === "mouse") hovered = true
    }
    const onLeave = () => {
      hovered = false
    }
    const onFocusIn = () => {
      focused = true
    }
    const onFocusOut = (e) => {
      focused = !!(e.relatedTarget && ribbon.contains(e.relatedTarget))
    }

    const start = () => {
      if (active) return
      const images = Array.from(list.querySelectorAll("img"))
      const pending = images.filter((img) => !img.complete)
      const begin = () => {
        if (active || reduceQuery.matches) return
        active = true
        measure()
        if (!(period > 0)) {
          active = false
          return
        }
        ribbon.classList.add("is-looping")
        resizeObserver = new ResizeObserver(measure)
        resizeObserver.observe(inner)
        resizeObserver.observe(list)
        viewObserver = new IntersectionObserver((entries) => {
          inView = entries[entries.length - 1].isIntersecting
          sync()
        })
        viewObserver.observe(ribbon)
        sync()
      }
      pending.forEach((img) => {
        const done = () => {
          if (active) measure()
          else if (!pending.some((p) => !p.complete)) begin()
        }
        img.addEventListener("load", done, { once: true })
        img.addEventListener("error", done, { once: true })
      })
      if (!pending.length) begin()
    }

    const stop = () => {
      active = false
      sync()
      if (resizeObserver) resizeObserver.disconnect()
      if (viewObserver) viewObserver.disconnect()
      resizeObserver = viewObserver = null
      clones().forEach((el) => el.remove())
      ribbon.classList.remove("is-looping")
      track.style.transform = ""
      copies = period = offset = velocity = 0
    }

    ribbon.addEventListener("pointerenter", onEnter)
    ribbon.addEventListener("pointerleave", onLeave)
    ribbon.addEventListener("focusin", onFocusIn)
    ribbon.addEventListener("focusout", onFocusOut)
    document.addEventListener("visibilitychange", sync)
    controllers.push({ start, stop })
  })

  const apply = () => {
    controllers.forEach((c) => (reduceQuery.matches ? c.stop() : c.start()))
  }
  reduceQuery.addEventListener("change", apply)
  apply()
}

// Website Initialization
function initializeWebsite() {
  // Initialize navbar scroll effect
  handleNavbarScroll()

  // Setup intersection observer for animations
  setupIntersectionObserver()
}

// Event Listeners Setup
function setupEventListeners() {
  // Mobile Navigation
  if (mobileMenu && navMenu) {
    mobileMenu.addEventListener("click", toggleMobileMenu)

    // Close mobile menu when clicking on regular nav links (not dropdown toggles)
    document.querySelectorAll(".nav-link").forEach((link) => {
      // Only close mobile menu if it's not a dropdown toggle
      if (!link.classList.contains("dropdown-toggle")) {
        link.addEventListener("click", closeMobileMenu)
      }
    })
  }

  // Navbar scroll effect
  window.addEventListener("scroll", handleNavbarScroll, { passive: true })

  // Modal events
  window.addEventListener("click", handleModalClick)
  document.addEventListener("keydown", handleKeyboardEvents)

  // Form submissions
  const contactForm = document.getElementById("contact-form")

  if (contactForm) {
    contactForm.addEventListener("submit", handleContactFormSubmit)
  }

  // Track analytics events
  setupAnalyticsTracking()
  
  // Setup dropdown navigation after other event listeners
  setupDropdownNavigation()
}

// Handle Anchor Scrolling
function handleAnchorScrolling() {
  // Handle hash in URL on page load
  if (window.location.hash) {
    setTimeout(() => {
      scrollToAnchor(window.location.hash.substring(1))
    }, 100)
  }

  // Handle anchor links
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", function (e) {
      e.preventDefault()
      const targetId = this.getAttribute("href").substring(1)
      scrollToAnchor(targetId)

      // Update URL without triggering scroll
      history.pushState(null, null, `#${targetId}`)
    })
  })

  // Handle dropdown anchor links
  document.querySelectorAll('.dropdown-item[href*="#"]').forEach((link) => {
    link.addEventListener("click", function (e) {
      const href = this.getAttribute("href")
      if (href.includes("#")) {
        const [page, anchor] = href.split("#")
        if (page === "services.html" && window.location.pathname.includes("services")) {
          e.preventDefault()
          scrollToAnchor(anchor)
          history.pushState(null, null, `#${anchor}`)
        }
      }
    })
  })
}

// Scroll to Anchor with Navbar Offset
function scrollToAnchor(targetId) {
  const targetElement = document.getElementById(targetId)
  if (targetElement) {
    const navbar = document.querySelector(".navbar")
    const navbarHeight = navbar ? navbar.offsetHeight : 80
    const elementPosition = targetElement.offsetTop - navbarHeight - 20

    window.scrollTo({
      top: elementPosition,
      behavior: "smooth",
    })

    // Add highlight effect
    targetElement.style.transition = "box-shadow 0.3s ease"
    targetElement.style.boxShadow = "0 0 0 3px rgba(128, 128, 128, 0.35)"

    setTimeout(() => {
      targetElement.style.boxShadow = ""
    }, 2000)

    // Track analytics
    trackEvent("Navigation", "Anchor Scroll", targetId)
  }
}

// Mobile Navigation Functions
function toggleMobileMenu() {
  mobileMenu.classList.toggle("active")
  navMenu.classList.toggle("active")

  // Prevent body scroll when menu is open
  if (navMenu.classList.contains("active")) {
    document.body.style.overflow = "hidden"
  } else {
    document.body.style.overflow = "auto"
  }
}

function closeMobileMenu() {
  mobileMenu.classList.remove("active")
  navMenu.classList.remove("active")
  document.body.style.overflow = "auto"
}

// Navbar Scroll Effect
function handleNavbarScroll() {
  const navbar = document.querySelector(".navbar")
  if (!navbar) return
  navbar.classList.toggle("scrolled", window.scrollY > 8)
}

// Smooth Scrolling
function scrollToSection(sectionId) {
  scrollToAnchor(sectionId)
  closeMobileMenu()
}

// Dropdown Navigation Functions
function setupDropdownNavigation() {
  const dropdowns = document.querySelectorAll(".nav-dropdown")

  dropdowns.forEach((dropdown) => {
    const toggle = dropdown.querySelector(".dropdown-toggle")
    const menu = dropdown.querySelector(".dropdown-menu")

    // Remove any existing event listeners to prevent duplicates
    const newToggle = toggle.cloneNode(true)
    toggle.parentNode.replaceChild(newToggle, toggle)
    
    // Handle mobile dropdown toggle
    if (window.innerWidth <= MOBILE_NAV_MAX) {
      // Use capture phase to prevent other event listeners from running
      newToggle.addEventListener("click", (e) => {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        
        // Close other dropdowns first
        dropdowns.forEach((otherDropdown) => {
          if (otherDropdown !== dropdown) {
            const otherMenu = otherDropdown.querySelector(".dropdown-menu")
            otherMenu.style.display = "none"
            otherDropdown.classList.remove("active")
          }
        })
        
        // Toggle current dropdown
        const isVisible = dropdown.classList.contains("active")
        if (isVisible) {
          dropdown.classList.remove("active")
          menu.style.display = "none"
        } else {
          dropdown.classList.add("active")
          menu.style.display = "block"
        }
      }, true) // Use capture phase
    } else {
      // Desktop behavior - allow normal navigation
      newToggle.addEventListener("click", (e) => {
        // Allow normal link behavior on desktop
        // The hover CSS will handle showing the dropdown
      })
    }

    // Close dropdown when clicking outside
    document.addEventListener("click", (e) => {
      if (!dropdown.contains(e.target)) {
        if (window.innerWidth <= MOBILE_NAV_MAX) {
          menu.style.display = "none"
          dropdown.classList.remove("active")
        }
      }
    })

    // Handle dropdown item clicks
    const dropdownItems = menu.querySelectorAll(".dropdown-item")
    dropdownItems.forEach((item) => {
      item.addEventListener("click", function () {
        // Close mobile menu if open
        closeMobileMenu()
        
        // Close dropdown menu
        menu.style.display = "none"
        dropdown.classList.remove("active")

        // Track analytics
        trackEvent("Navigation", "Dropdown Click", this.textContent.trim())
      })
    })
  })
}

// Modal Functions
function closeModal() {
  if (modal) {
    modal.style.display = "none"
    document.body.style.overflow = "auto"
    trackEvent("Modal", "Close", "booking")
  }
}

function handleModalClick(e) {
  if (e.target === modal) {
    closeModal()
  }
}

// Form Validation
function setupFormValidation() {
  // Real-time email validation
  document.querySelectorAll('input[type="email"]').forEach((input) => {
    input.addEventListener("blur", function () {
      if (this.value && !validateEmail(this.value)) {
        showFieldError(this, "Please enter a valid email address")
      } else {
        clearFieldError(this)
      }
    })
  })

  // Real-time phone validation
  document.querySelectorAll('input[type="tel"]').forEach((input) => {
    input.addEventListener("blur", function () {
      if (this.value && !validatePhone(this.value)) {
        showFieldError(this, "Please enter a valid phone number")
      } else {
        clearFieldError(this)
      }
    })
  })

  // Clear errors on input
  document.querySelectorAll("input, select, textarea").forEach((field) => {
    field.addEventListener("input", function () {
      clearFieldError(this)
    })
  })
}

function validateEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return re.test(email)
}

function validatePhone(phone) {
  const re = /^[+]?[1-9][\d\s\-$$$$]{7,15}$/
  return re.test(phone.replace(/\s/g, ""))
}

function showFieldError(field, message) {
  clearFieldError(field)

  field.style.borderColor = "var(--error)"
  field.setAttribute("aria-invalid", "true")

  const errorEl = document.createElement("div")
  errorEl.className = "field-error"
  errorEl.textContent = message
  errorEl.style.color = "var(--error)"
  errorEl.style.fontSize = "0.875rem"
  errorEl.style.marginTop = "var(--space-xs)"

  field.parentNode.appendChild(errorEl)
}

function clearFieldError(field) {
  field.style.borderColor = "var(--primary-200)"
  field.removeAttribute("aria-invalid")

  const errorEl = field.parentNode.querySelector(".field-error")
  if (errorEl) {
    errorEl.remove()
  }
}

// Form Submission Handlers
async function handleContactFormSubmit(e) {
  e.preventDefault()

  const form = e.target
  const errorEl = document.getElementById("contact-error")
  if (errorEl) errorEl.textContent = ""
  const data = Object.fromEntries(new FormData(form))

  const api = "" // site and API share an origin (same container)

  // Show loading state
  const submitBtn = form.querySelector('button[type="submit"]')
  const originalText = submitBtn.innerHTML
  submitBtn.innerHTML = '<span class="loading"></span> Sending Message...'
  submitBtn.disabled = true

  try {
    const r = await fetch(api + "/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })
    const body = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(body.error || "")

    showSuccessMessage(form, "Thank you for your message! We'll get back to you within 24 hours.")
    form.reset()
    trackEvent("Form", "Submit", "Contact Form")
  } catch (err) {
    // Network failures throw TypeError ("Failed to fetch"); only show messages from the server
    const msg = (err.name === "Error" && err.message) || "Could not send your message. Please email or call us instead."
    if (errorEl) errorEl.textContent = msg
    else alert(msg)
  } finally {
    submitBtn.innerHTML = originalText
    submitBtn.disabled = false
  }
}

function showSuccessMessage(container, message) {
  const successEl = document.createElement("div")
  successEl.className = "success-message"
  successEl.textContent = message

  if (container === document.body) {
    successEl.style.position = "fixed"
    successEl.style.top = "100px"
    successEl.style.left = "50%"
    successEl.style.transform = "translateX(-50%)"
    successEl.style.zIndex = "3000"
    successEl.style.maxWidth = "500px"
  }

  container.insertBefore(successEl, container.firstChild)

  // Remove message after 5 seconds
  setTimeout(() => {
    successEl.remove()
  }, 5000)
}

// Service Details Functions
function showServiceDetails(service) {
  const details = {
    corporate: {
      title: "Corporate Training & Workshops",
      content: `
                🏢 Workplace Mental Health Solutions
                
                Our comprehensive corporate programs include:
                • Stress management workshops
                • Team building activities focused on mental wellness
                • Mental health awareness training for managers
                • Leadership development with emotional intelligence
                • Work-life balance seminars
                • Crisis intervention training
                • Employee assistance program setup
                
                📞 Contact us for customized corporate packages tailored to your organization's needs.
                
                💼 We work with companies of all sizes, from startups to Fortune 500 companies.
            `,
    },
    mindfulness: {
      title: "Mindfulness & Meditation Programs",
      content: `
                🧘‍♀️ Cultivate Present-Moment Awareness
                
                Our mindfulness programs offer:
                • Beginner-friendly meditation classes
                • Advanced mindfulness techniques
                • Mindfulness-Based Stress Reduction (MBSR)
                • Workplace mindfulness programs
                • Online guided meditation sessions
                • Walking meditation groups
                • Mindful eating workshops
                
                🌱 Learn to cultivate inner peace, reduce anxiety, and improve focus through evidence-based mindfulness practices.
                
                ⏰ Classes available both in-person and online with flexible scheduling.
            `,
    },
    yoga: {
      title: "Therapeutic Yoga Classes",
      content: `
                🧘‍♂️ Yoga for Mind, Body & Soul
                
                Our yoga offerings include:
                • Hatha yoga for beginners
                • Vinyasa flow classes
                • Therapeutic yoga for trauma recovery
                • Yoga for anxiety and depression
                • Private yoga instruction
                • Chair yoga for accessibility
                • Prenatal yoga classes
                
                🏥 Classes held at our wellness center and partner medical facilities.
                
                💚 All levels welcome - our certified instructors provide modifications for every body and ability.
            `,
    },
    fitness: {
      title: "Holistic Fitness & Nutrition Planning",
      content: `
                💪 Integrated Wellness Approach
                
                Our comprehensive wellness plans include:
                • Personalized fitness assessments
                • Mental health-focused exercise programs
                • Nutritional counseling and meal planning
                • Custom workout plans for depression/anxiety
                • Group fitness classes with mental health focus
                • Ongoing support and progress monitoring
                • Integration with therapy sessions
                
                🎯 We believe physical wellness and mental health are deeply connected.
                
                📊 Regular check-ins and plan adjustments ensure optimal results for your unique needs.
            `,
    },
  }

  if (details[service]) {
    // Create a more sophisticated modal or alert
    const content = details[service].content.replace(/•/g, "\n•").trim()
    alert(`${details[service].title}\n\n${content}`)

    // Track analytics
    trackEvent("Service", "View Details", service)
  }
}

// Consent Form Function
function showConsentForm() {
  const consentContent = `
        📋 CLIENT CONSENT FORM - Every Mind Matters
        
        By proceeding with booking, I understand and agree to the following:
        
        🔒 CONFIDENTIALITY
        All information shared during sessions will be kept strictly confidential except as required by law or when there is imminent danger to self or others.
        
        🎯 TREATMENT APPROACH
        I understand the nature of the therapeutic services being provided and that therapy involves discussing difficult topics and emotions.
        
        ⚖️ RISKS AND BENEFITS
        I understand that while therapy can be highly beneficial, there are no guarantees of specific outcomes. Some sessions may temporarily increase emotional discomfort.
        
        📅 CANCELLATION POLICY
        I agree to provide 24-hour notice for cancellations. Late cancellations may incur fees.
        
        💳 PAYMENT TERMS
        I understand the fee structure, payment policies, and insurance coverage details.
        
        🚨 EMERGENCY PROCEDURES
        I understand the procedures for mental health emergencies and after-hours crisis support.
        
        📱 COMMUNICATION
        I consent to communication via phone/email for appointment reminders and treatment-related matters.
        
        ✅ By checking the consent box, I acknowledge that I have read, understood, and agree to these terms.
        
        For full terms and conditions, please visit our website or request a printed copy.
    `

  alert(consentContent)
  trackEvent("Legal", "View Consent Form", "Booking Modal")
}

// Additional Page Functions
function showPage(page) {
  const pages = {
    products:
      "🛍️ Wellness Products & Resources\n\nOur curated products and resources are designed to support your mental and physical well-being. From books to apps, we have a wide range of tools to help you on your journey.",
    services:
      "🏥 Available Services\n\nExplore our range of services including therapy, coaching, workshops, and more. Each service is tailored to meet your specific needs.",
    about:
      "🌟 About Us\n\nLearn more about the team behind Every Mind Matters. Our mission is to provide accessible and effective mental health solutions.",
    contact: "📞 Contact Us\n\nGet in touch with us through our contact form or visit our office. We're here to help!",
  }

  if (pages[page]) {
    alert(pages[page])
    trackEvent("Page", "View", page)
  }
}

function setupAnimations() {
  // Motion lives in CSS: the hero enters once on load, cards answer hover.
  // No scroll-triggered fade-ins (tasteskill: content never waits on scroll).
}

function setupAccessibility() {
  // Add keyboard navigation support
  document.querySelectorAll(".btn, .nav-link, .dropdown-item").forEach((element) => {
    element.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        element.click()
      }
    })
  })

  // Add ARIA labels where needed
  const mobileMenuBtn = document.getElementById("mobile-menu")
  if (mobileMenuBtn) {
    mobileMenuBtn.setAttribute("aria-label", "Toggle mobile menu")
    mobileMenuBtn.setAttribute("aria-expanded", "false")
  }
}

function setupIntersectionObserver() {
  // Observe sections for navigation highlighting
  const sections = document.querySelectorAll("section[id]")
  const navLinks = document.querySelectorAll('.nav-link[href^="#"]')

  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.getAttribute("id")
          navLinks.forEach((link) => {
            link.classList.remove("active")
            if (link.getAttribute("href") === `#${id}`) {
              link.classList.add("active")
            }
          })
        }
      })
    },
    {
      threshold: 0.3,
      rootMargin: "-80px 0px -80px 0px",
    },
  )

  sections.forEach((section) => {
    sectionObserver.observe(section)
  })
}

function handleKeyboardEvents(e) {
  // Handle Escape key to close modal
  if (e.key === "Escape" && modal && modal.style.display === "block") {
    closeModal()
  }

  // Handle Enter key on mobile menu toggle
  if (e.key === "Enter" && e.target === mobileMenu) {
    toggleMobileMenu()
  }
}

function setupAnalyticsTracking() {
  // Track page views
  trackEvent("Page", "View", document.title)

  // Track button clicks
  document.querySelectorAll(".btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      trackEvent("Button", "Click", btn.textContent.trim())
    })
  })

  // Track form interactions
  document.querySelectorAll("form").forEach((form) => {
    form.addEventListener("submit", () => {
      trackEvent("Form", "Submit", form.id || "Unknown Form")
    })
  })
}

// Dummy function for trackEvent
function trackEvent(category, action, label) {
  // In a real implementation, this would send data to your analytics service
  // Example: gtag('event', action, { event_category: category, event_label: label })
}

// Handle window resize for dropdown behavior
// Rebuild only when the layout crosses the mobile breakpoint. Phones fire
// resize while scrolling (the address bar shows and hides), and rebuilding the
// nav on each of those caused visible stutter.
let navWasMobile = window.innerWidth <= MOBILE_NAV_MAX
let resizeTimer
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => {
    const isMobile = window.innerWidth <= MOBILE_NAV_MAX
    if (isMobile !== navWasMobile) {
      navWasMobile = isMobile
      setupDropdownNavigation()
    }
  }, 150)
})

// Handle browser back/forward buttons for anchor navigation
window.addEventListener("popstate", () => {
  if (window.location.hash) {
    scrollToAnchor(window.location.hash.substring(1))
  }
})

// Page transitions: remember where a link was clicked so the next page can
// zoom out of that point (CSS in the "Page transitions" block; the inline
// head script reads it on arrival).
document.addEventListener(
  "click",
  (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const link = e.target.closest("a[href]")
    if (!link || link.target === "_blank" || link.hasAttribute("download")) return
    const url = new URL(link.href, location.href)
    if (url.origin !== location.origin || (url.pathname === location.pathname && url.hash)) return
    const r = link.getBoundingClientRect()
    const x = ((r.left + r.width / 2) / innerWidth) * 100
    const y = ((r.top + r.height / 2) / innerHeight) * 100
    document.documentElement.style.setProperty("--vt-x", `${x}%`)
    document.documentElement.style.setProperty("--vt-y", `${y}%`)
    try {
      sessionStorage.setItem("emm-vt", JSON.stringify({ x, y, t: Date.now() }))
    } catch {}
  },
  true,
)
