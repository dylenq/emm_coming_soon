// SoftAurora hero canvas: dependency-free WebGL2 port of the React Bits
// SoftAurora shader (two greys). Loaded by index.html only. Without WebGL2
// (or JS) the hero stays plain; under reduced motion it draws one static
// frame; the loop pauses off-screen and while the tab is hidden.
;(function () {
  var hero = document.querySelector(".hero")
  if (!hero) return

  var VERTEX = [
    "#version 300 es",
    "const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));",
    "void main() {",
    "  gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);",
    "}",
  ].join("\n")

  var FRAGMENT = [
    "#version 300 es",
    "precision highp float;",
    "uniform vec2 uResolution;",
    "uniform float uFlow;",
    "uniform float uHue;",
    "uniform float uScale;",
    "uniform float uBrightness;",
    "uniform vec3 uColor1;",
    "uniform vec3 uColor2;",
    "uniform float uNoiseFreq;",
    "uniform float uNoiseAmp;",
    "uniform float uBandHeight;",
    "uniform float uBandSpread;",
    "uniform float uOctaveDecay;",
    "uniform float uLayerOffset;",
    "uniform vec2 uShift;",
    "uniform vec4 uCursor;",
    "uniform vec4 uPulses[4];",
    "uniform float uSpectrum;",
    "uniform float uTilt;",
    "uniform vec3 uIntro;",
    "uniform float uLightMode;",
    "uniform float uOpacity;",
    "out vec4 fragColor;",
    "",
    "#define TAU 6.28318",
    "",
    "vec3 gradientHash(vec3 p) {",
    "  p = vec3(",
    "    dot(p, vec3(127.1, 311.7, 234.6)),",
    "    dot(p, vec3(269.5, 183.3, 198.3)),",
    "    dot(p, vec3(169.5, 283.3, 156.9))",
    "  );",
    "  vec3 h = fract(sin(p) * 43758.5453123);",
    "  float phi = acos(2.0 * h.x - 1.0);",
    "  float theta = TAU * h.y;",
    "  return vec3(cos(theta) * sin(phi), sin(theta) * cos(phi), cos(phi));",
    "}",
    "",
    "float quinticSmooth(float t) {",
    "  float t2 = t * t;",
    "  float t3 = t * t2;",
    "  return 6.0 * t3 * t2 - 15.0 * t2 * t2 + 10.0 * t3;",
    "}",
    "",
    "vec3 cosineGradient(float t, vec3 a, vec3 b, vec3 c, vec3 d) {",
    "  return a + b * cos(TAU * (c * t + d));",
    "}",
    "",
    "float perlin3D(float amplitude, float frequency, float px, float py, float pz) {",
    "  float x = px * frequency;",
    "  float y = py * frequency;",
    "",
    "  float fx = floor(x);",
    "  float fy = floor(y);",
    "  float fz = floor(pz);",
    "  float cx = ceil(x);",
    "  float cy = ceil(y);",
    "  float cz = ceil(pz);",
    "",
    "  vec3 g000 = gradientHash(vec3(fx, fy, fz));",
    "  vec3 g100 = gradientHash(vec3(cx, fy, fz));",
    "  vec3 g010 = gradientHash(vec3(fx, cy, fz));",
    "  vec3 g110 = gradientHash(vec3(cx, cy, fz));",
    "  vec3 g001 = gradientHash(vec3(fx, fy, cz));",
    "  vec3 g101 = gradientHash(vec3(cx, fy, cz));",
    "  vec3 g011 = gradientHash(vec3(fx, cy, cz));",
    "  vec3 g111 = gradientHash(vec3(cx, cy, cz));",
    "",
    "  float d000 = dot(g000, vec3(x - fx, y - fy, pz - fz));",
    "  float d100 = dot(g100, vec3(x - cx, y - fy, pz - fz));",
    "  float d010 = dot(g010, vec3(x - fx, y - cy, pz - fz));",
    "  float d110 = dot(g110, vec3(x - cx, y - cy, pz - fz));",
    "  float d001 = dot(g001, vec3(x - fx, y - fy, pz - cz));",
    "  float d101 = dot(g101, vec3(x - cx, y - fy, pz - cz));",
    "  float d011 = dot(g011, vec3(x - fx, y - cy, pz - cz));",
    "  float d111 = dot(g111, vec3(x - cx, y - cy, pz - cz));",
    "",
    "  float sx = quinticSmooth(x - fx);",
    "  float sy = quinticSmooth(y - fy);",
    "  float sz = quinticSmooth(pz - fz);",
    "",
    "  float lx00 = mix(d000, d100, sx);",
    "  float lx10 = mix(d010, d110, sx);",
    "  float lx01 = mix(d001, d101, sx);",
    "  float lx11 = mix(d011, d111, sx);",
    "",
    "  float ly0 = mix(lx00, lx10, sy);",
    "  float ly1 = mix(lx01, lx11, sy);",
    "",
    "  return amplitude * mix(ly0, ly1, sz);",
    "}",
    "",
    "float auroraGlow(float t, vec2 uv, float bend) {",
    "  float noiseVal = 0.0;",
    "  float freq = uNoiseFreq;",
    "  float amp = uNoiseAmp;",
    "  vec2 samplePos = uv * uScale;",
    "",
    "  for (float i = 0.0; i < 3.0; i += 1.0) {",
    "    noiseVal += perlin3D(amp, freq, samplePos.x, samplePos.y, t);",
    "    amp *= uOctaveDecay;",
    "    freq *= 2.0;",
    "  }",
    "",
    "  float yBand = uv.y * 10.0 - (uBandHeight + bend) * 10.0;",
    "  return 0.3 * max(exp(uBandSpread * (1.0 - 1.1 * uIntro.y * abs(noiseVal * uIntro.z + yBand))), 0.0);",
    "}",
    "",
    "vec2 turn(vec2 p, vec2 center) {",
    "  float c = cos(uTilt);",
    "  float s = sin(uTilt);",
    "  vec2 d = p - center;",
    "  return center + vec2(c * d.x - s * d.y, s * d.x + c * d.y);",
    "}",
    "",
    "void main() {",
    "  vec2 uv = gl_FragCoord.xy / uResolution.xy;",
    "  vec2 center = vec2(0.5 * uResolution.x / uResolution.y, 0.5);",
    "  vec2 screen = turn(gl_FragCoord.xy / uResolution.y, center);",
    "  vec2 cursor = turn(uCursor.xy, center);",
    "  vec2 field = screen + uShift;",
    "  float t = 0.4 * uFlow;",
    "",
    "  float reach = exp(-pow((screen.x - cursor.x) / 0.32, 2.0)) * uCursor.z;",
    "  float gap = cursor.y + uShift.y - uBandHeight;",
    "  float near = exp(-gap * gap / 0.16);",
    "  float bend = reach * gap * near * 0.55;",
    "",
    "  float pulse = 0.0;",
    "  for (int i = 0; i < 4; i++) {",
    "    vec4 wave = uPulses[i];",
    "    if (wave.z <= 0.0) continue;",
    "    float x = (abs(screen.x - turn(wave.xy, center).x) - wave.w * 0.55) / (0.1 + wave.w * 0.06);",
    "    pulse += wave.z * exp(-x * x);",
    "  }",
    "  float boost = (1.0 + reach * near * 0.25 + pulse * 0.65) * uIntro.x;",
    "",
    "  float glow1 = auroraGlow(t, field, bend) * boost;",
    "  float glow2 = auroraGlow(t + uLayerOffset, field, bend) * boost;",
    "  vec3 gradient1 = mix(vec3(1.0), cosineGradient(uv.x + uHue * 0.2, vec3(0.5), vec3(0.5), vec3(1.0), vec3(0.3, 0.20, 0.20)), uSpectrum);",
    "  vec3 gradient2 = mix(vec3(1.0), cosineGradient(uv.x + uHue * 0.1, vec3(0.5), vec3(0.5), vec3(2.0, 1.0, 0.0), vec3(0.5, 0.20, 0.25)), uSpectrum);",
    "",
    "  vec3 col = 0.99 * glow1 * gradient1 * uColor1;",
    "  col += 0.99 * glow2 * gradient2 * uColor2;",
    "  col *= uBrightness;",
    "",
    "  float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;",
    "  if (uLightMode > 0.5) {",
    "    float energy = max(col.r, max(col.g, col.b));",
    "    vec3 hue = clamp(col / max(energy, 1e-4), 0.0, 1.0);",
    "    vec3 average = (glow1 * uColor1 + glow2 * uColor2) / max(glow1 + glow2, 1e-4);",
    "    float top = max(average.r, max(average.g, average.b));",
    "    float spread = top - min(average.r, min(average.g, average.b));",
    "    float core = smoothstep(0.55, 1.6, energy);",
    "    float depth = 1.25 + 0.45 * core;",
    "    vec3 tint = mix(average * 0.82, pow(average / max(top, 1e-4), vec3(depth + 0.6)), smoothstep(0.04, 0.2, spread));",
    "    float vivid = smoothstep(0.12, 0.55, 1.0 - min(hue.r, min(hue.g, hue.b))) * smoothstep(0.04, 0.2, spread);",
    "    vec3 ink = mix(tint, pow(hue, vec3(depth)), vivid) * mix(0.93, 0.8, core);",
    "    float density = 0.88 * (1.0 - exp(-1.9 * pow(energy, 1.7)));",
    "    density = clamp(density * uOpacity + grain, 0.0, 1.0);",
    "    fragColor = vec4(ink * density, density);",
    "  } else {",
    "    // Keep the hue and cap the strength, so bright cores stay coloured instead of clipping to white",
    "    float energy = max(col.r, max(col.g, col.b));",
    "    vec3 hue = pow(clamp(col / max(energy, 1e-4), 0.0, 1.0), vec3(1.8));",
    "    float alpha = 0.5 * (1.0 - exp(-1.3 * energy)) * uOpacity;",
    "    fragColor = vec4(clamp(hue * alpha + grain, 0.0, alpha), alpha);",
    "  }",
    "}",
  ].join("\n")

  var MAX_PULSES = 4
  var SPEED = 0.6
  // Per scheme: light mode inks onto paper, dark mode glows onto the dark ground
  var LOOKS = {
    light: { opacity: 1, brightness: 1.35 },
    dark: { opacity: 1, brightness: 1.3 },
  }
  var STATIC_FLOW = 3.2

  var canvas = document.createElement("canvas")
  canvas.className = "hero-aurora"
  canvas.setAttribute("aria-hidden", "true")
  var gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
  })
  if (!gl) return

  function compile(type, source) {
    var s = gl.createShader(type)
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s)
      return null
    }
    return s
  }
  var vs = compile(gl.VERTEX_SHADER, VERTEX)
  var fs = compile(gl.FRAGMENT_SHADER, FRAGMENT)
  if (!vs || !fs) return
  var program = gl.createProgram()
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
  var U = {}
  var count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS)
  for (var i = 0; i < count; i++) {
    var info = gl.getActiveUniform(program, i)
    if (info) U[info.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(program, info.name)
  }
  var vao = gl.createVertexArray()

  function rgb(hex) {
    return [1, 3, 5].map(function (n) {
      return parseInt(hex.slice(n, n + 2), 16) / 255
    })
  }
  var GREY_A = rgb("#8f8f8f")
  var GREY_B = rgb("#d6d6d6")

  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)")
  var darkQuery = window.matchMedia("(prefers-color-scheme: dark)")
  var flow = 0
  // After a page zoom the aurora is simply there: no intro, no fade, and the
  // loop waits for the zoom to finish so the two never compete for frames.
  var arrived = document.documentElement.classList.contains("vt-arrival")
  var opening = arrived ? 1 : reduceQuery.matches ? 1 : 0
  var raf = 0
  var last = 0
  var onScreen = true
  var lost = false
  var frames = 0
  var staticDrawn = false
  var zeroPulses = new Float32Array(MAX_PULSES * 4)

  function smoother(t) {
    var x = Math.min(1, Math.max(0, t))
    return x * x * x * (x * (x * 6 - 15) + 10)
  }

  function resize() {
    var rect = hero.getBoundingClientRect()
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    // The aurora is soft: half resolution is plenty and keeps it cheap
    var w = Math.max(1, Math.round(rect.width * dpr * 0.5))
    var h = Math.max(1, Math.round(rect.height * dpr * 0.5))
    if (canvas.width === w && canvas.height === h) return false
    canvas.width = w
    canvas.height = h
    return true
  }

  function draw() {
    if (lost) return
    var look = darkQuery.matches ? LOOKS.dark : LOOKS.light
    var eased = 1 - Math.pow(1 - opening, 3)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(program)
    gl.bindVertexArray(vao)
    gl.uniform2f(U.uResolution, canvas.width, canvas.height)
    gl.uniform1f(U.uFlow, flow)
    gl.uniform1f(U.uHue, flow)
    gl.uniform1f(U.uScale, 1.5)
    gl.uniform1f(U.uBrightness, look.brightness)
    gl.uniform3f(U.uColor1, GREY_A[0], GREY_A[1], GREY_A[2])
    gl.uniform3f(U.uColor2, GREY_B[0], GREY_B[1], GREY_B[2])
    gl.uniform1f(U.uNoiseFreq, 2.5)
    gl.uniform1f(U.uNoiseAmp, 1)
    gl.uniform1f(U.uBandHeight, 0.2)
    gl.uniform1f(U.uBandSpread, 1)
    gl.uniform1f(U.uOctaveDecay, 0.1)
    gl.uniform1f(U.uLayerOffset, 0.6)
    gl.uniform2f(U.uShift, 0, 0)
    gl.uniform4f(U.uCursor, 0.5, 0.5, 0, 0)
    gl.uniform4fv(U.uPulses, zeroPulses)
    // Spectrum 0 keeps the two palette colours pure (no rainbow cycling)
    gl.uniform1f(U.uSpectrum, 0)
    gl.uniform1f(U.uTilt, 0)
    gl.uniform3f(U.uIntro, smoother(opening / 0.7), 1 + 3 * (1 - eased) * (1 - eased), 0.25 + 0.75 * eased)
    gl.uniform1f(U.uLightMode, darkQuery.matches ? 0 : 1)
    gl.uniform1f(U.uOpacity, look.opacity)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    frames++
    canvas.dataset.frames = String(frames)
    canvas.classList.add("is-live")
  }

  function frame(now) {
    raf = 0
    var dt = Math.min(0.05, (now - last) / 1000 || 0)
    last = now
    flow += dt * SPEED
    if (opening < 1) opening = Math.min(1, opening + dt / 2)
    draw()
    if (canRun()) raf = requestAnimationFrame(frame)
  }

  function canRun() {
    return !reduceQuery.matches && onScreen && document.visibilityState !== "hidden" && !lost
  }

  // Start or stop the loop to match the current conditions; the time base is
  // reset on resume so the aurora never jumps.
  function sync() {
    if (reduceQuery.matches) {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      opening = 1
      flow = STATIC_FLOW
      if (resize() || !staticDrawn) draw()
      staticDrawn = true
      return
    }
    if (canRun()) {
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    } else if (raf) {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }

  canvas.addEventListener("webglcontextlost", function (e) {
    e.preventDefault()
    lost = true
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    canvas.hidden = true
    hero.classList.remove("has-aurora")
  })

  hero.insertBefore(canvas, hero.firstChild)
  hero.classList.add("has-aurora")
  resize()
  if (reduceQuery.matches) flow = STATIC_FLOW

  if ("ResizeObserver" in window) {
    new ResizeObserver(function () {
      if (resize() && !raf) draw()
    }).observe(hero)
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries.some(function (e) {
        return e.isIntersecting
      })
      sync()
    }).observe(hero)
  }
  document.addEventListener("visibilitychange", sync)
  reduceQuery.addEventListener("change", sync)
  darkQuery.addEventListener("change", function () {
    if (!raf) draw()
  })
  if (arrived && !reduceQuery.matches) {
    draw()
    setTimeout(sync, 500)
  } else {
    sync()
  }
})()
