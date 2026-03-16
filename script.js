/* ══════════════════════════════════════════
   Aldric Anto — Portfolio JS
   WebGL bg · particles · typewriter · scroll fx
══════════════════════════════════════════ */

const canvas = document.getElementById("heroCanvas");
const particleCanvas = document.getElementById("heroParticles");
const pointer = { x: 0, y: 0 };

let gl;
let program;
let attribs = {};
let uniforms = {};

/* ──────────────────────────────────────
   WebGL helpers
────────────────────────────────────── */
function createShader(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(vsSource, fsSource) {
  const vs = createShader(gl.VERTEX_SHADER, vsSource);
  const fs = createShader(gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);

  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(prog));
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

/* ──────────────────────────────────────
   GLSL Shaders (FBM noise background)
────────────────────────────────────── */
const vertexShaderSource = `#version 300 es
precision highp float;
in vec2 a_position;
out vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

const fragmentShaderSource = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_pointer;

vec2 hash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(443.8975, 397.2973, 491.1871));
  p3 += dot(p3, p3.yzx + 19.19);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = dot(hash2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0));
  float b = dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p *= 2.0;
    a *= 0.52;
  }
  return v;
}

void main() {
  vec2 uv = v_uv;
  vec2 aspect = u_resolution.xy / min(u_resolution.x, u_resolution.y);
  vec2 p = uv * aspect;
  vec2 pointerNorm = (u_pointer / u_resolution - 0.5) * 2.0;
  p += pointerNorm * 0.16;

  float t = u_time * 0.14;
  float n = fbm(p * 3.2 + t);

  vec3 base = mix(vec3(0.02, 0.02, 0.03), vec3(0.04, 0.05, 0.09), n);
  vec3 glow = mix(vec3(0.0, 0.83, 1.0), vec3(0.7, 0.28, 1.0), n);

  float mask = smoothstep(0.3, 0.8, n);
  float glowMask = pow(mask, 1.8);
  vec3 col = base + glow * glowMask * 0.6;

  float dist = length(uv - 0.5);
  col *= smoothstep(0.88, 0.28, dist);

  outColor = vec4(col, 1.0);
}`;

function resizeWebGL() {
  if (!gl || !canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.floor(canvas.clientWidth * dpr);
  const h = Math.floor(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
}

function initWebGLBackground() {
  if (!canvas) return false;
  gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) return false;

  program = createProgram(vertexShaderSource, fragmentShaderSource);
  if (!program) return false;

  attribs.position = gl.getAttribLocation(program, "a_position");
  uniforms.resolution = gl.getUniformLocation(program, "u_resolution");
  uniforms.time = gl.getUniformLocation(program, "u_time");
  uniforms.pointer = gl.getUniformLocation(program, "u_pointer");

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(attribs.position);
  gl.vertexAttribPointer(attribs.position, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(program);

  const render = (time) => {
    resizeWebGL();
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uniforms.resolution, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform1f(uniforms.time, time * 0.001);
    gl.uniform2f(uniforms.pointer, pointer.x, pointer.y);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(render);
  };

  requestAnimationFrame(render);
  return true;
}

/* ──────────────────────────────────────
   2D Blob fallback
────────────────────────────────────── */
function init2dBlobsBackground() {
  const ctx = canvas.getContext("2d");
  let width = 0;
  let height = 0;
  const blobs = [];

  class Blob {
    constructor() { this.reset(); }
    reset() {
      this.x = Math.random() * width;
      this.y = Math.random() * height;
      this.z = Math.random() * 0.75 + 0.25;
      this.radius = (Math.random() * 220 + 180) * this.z;
      this.speed = (Math.random() * 0.3 + 0.1) * (0.9 + this.z);
      this.angle = Math.random() * Math.PI * 2;
      this.color = ["rgba(0,212,255,0.2)", "rgba(179,71,255,0.18)", "rgba(255,255,255,0.14)"][Math.floor(Math.random() * 3)];
    }
    update(delta) {
      this.angle += 0.0035 * delta;
      this.x += Math.cos(this.angle) * this.speed * delta;
      this.y += Math.sin(this.angle) * this.speed * delta;
      const df = (1 - this.z) * 0.2;
      this.x += (pointer.x - width / 2) * 0.0004 * df;
      this.y += (pointer.y - height / 2) * 0.0004 * df;
      if (this.x < -this.radius) this.x = width + this.radius;
      if (this.x > width + this.radius) this.x = -this.radius;
      if (this.y < -this.radius) this.y = height + this.radius;
      if (this.y > height + this.radius) this.y = -this.radius;
    }
    draw() {
      const g = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.radius);
      g.addColorStop(0, this.color);
      g.addColorStop(0.65, "rgba(0,0,0,0)");
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function resize() {
    width = canvas.clientWidth * (window.devicePixelRatio || 1);
    height = canvas.clientHeight * (window.devicePixelRatio || 1);
    canvas.width = width;
    canvas.height = height;
    ctx.setTransform(window.devicePixelRatio || 1, 0, 0, window.devicePixelRatio || 1, 0, 0);
    blobs.length = 0;
    for (let i = 0; i < 12; i++) blobs.push(new Blob());
  }

  let last = 0;
  function render(ts) {
    const d = Math.min(1, (ts - last) / 16);
    last = ts;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "rgba(6,6,10,0.54)";
    ctx.fillRect(0, 0, width, height);
    blobs.forEach((b) => { b.update(d); b.draw(); });
    requestAnimationFrame(render);
  }

  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(render);
}

/* ──────────────────────────────────────
   Particle Layer
────────────────────────────────────── */
function resizeParticleCanvas() {
  if (!particleCanvas) return;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.floor(particleCanvas.clientWidth * dpr);
  const h = Math.floor(particleCanvas.clientHeight * dpr);
  if (particleCanvas.width !== w || particleCanvas.height !== h) {
    particleCanvas.width = w;
    particleCanvas.height = h;
  }
}

function initParticleLayer() {
  if (!particleCanvas) return;
  const ctx = particleCanvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;

  const layers = [
    { depth: 0.9, count: 18, speed: [0.08, 0.13], size: [2.4, 3.2], alpha: [0.32, 0.48], parallax: 0.18, scroll: 0.0009 },
    { depth: 0.55, count: 22, speed: [0.05, 0.09], size: [1.8, 2.5], alpha: [0.26, 0.38], parallax: 0.1, scroll: 0.0006 },
    { depth: 0.3, count: 26, speed: [0.02, 0.06], size: [1.2, 1.9], alpha: [0.18, 0.28], parallax: 0.04, scroll: 0.0003 },
  ];

  const particles = [];

  class Particle {
    constructor(layer) {
      this.layer = layer;
      this.reset();
    }
    reset() {
      this.x = Math.random();
      this.y = Math.random();
      this.depth = this.layer.depth;
      this.radius = Math.random() * (this.layer.size[1] - this.layer.size[0]) + this.layer.size[0];
      this.vx = (Math.random() - 0.5) * (this.layer.speed[1] - this.layer.speed[0]) + this.layer.speed[0];
      this.vy = (Math.random() - 0.4) * (this.layer.speed[1] - this.layer.speed[0]) + this.layer.speed[0];
      this.alpha = Math.random() * (this.layer.alpha[1] - this.layer.alpha[0]) + this.layer.alpha[0];
      this.ttl = Math.random() * 520 + 360;
      this.age = 0;
    }
    update(delta, scrollFactor) {
      const df = 1 + this.depth * 1.4;
      this.x += this.vx * delta * df;
      this.y += this.vy * delta * df;
      this.y -= scrollFactor * this.layer.scroll * df;
      this.age += delta;
      const px = pointer.x / width;
      const py = pointer.y / height;
      const dx = px - this.x;
      const dy = py - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const influence = Math.max(0, 1 - dist * (6 - this.depth * 3));
      this.x += dx * this.layer.parallax * influence * 0.22;
      this.y += dy * this.layer.parallax * influence * 0.22;
      if (this.x < -0.12 || this.x > 1.12 || this.y < -0.18 || this.y > 1.18 || this.age > this.ttl) {
        this.reset();
      }
    }
    draw() {
      const px = this.x * width;
      const py = this.y * height;
      const r = this.radius * (0.9 + Math.sin(this.age * 0.018) * 0.18);
      const a = this.alpha * (0.55 + 0.45 * Math.sin(this.age * 0.019));
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(0, 212, 255, ${a})`);
      g.addColorStop(0.55, `rgba(179, 71, 255, ${a * 0.4})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  let lastTimestamp = 0;

  function resize() {
    resizeParticleCanvas();
    width = particleCanvas.width;
    height = particleCanvas.height;
  }

  function initParticles() {
    particles.length = 0;
    layers.forEach((layer) => {
      for (let i = 0; i < layer.count; i++) particles.push(new Particle(layer));
    });
  }

  function render(ts) {
    const delta = Math.min(1, (ts - lastTimestamp) / 16);
    lastTimestamp = ts;
    ctx.clearRect(0, 0, width, height);
    const scrollFactor = window.scrollY / window.innerHeight;
    particles.forEach((p) => { p.update(delta, scrollFactor); p.draw(); });
    requestAnimationFrame(render);
  }

  resize();
  initParticles();
  requestAnimationFrame(render);
}

function handlePointerMove(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
}

function initBackground() {
  if (!canvas) return;
  window.addEventListener("pointermove", handlePointerMove);
  window.addEventListener("resize", () => {
    if (gl) resizeWebGL();
    resizeParticleCanvas();
  });
  const ok = initWebGLBackground();
  if (!ok) init2dBlobsBackground();
  initParticleLayer();
}

/* ──────────────────────────────────────
   Navbar
────────────────────────────────────── */
function initNav() {
  const navToggle = document.getElementById("navToggle");
  const navLinks = document.querySelector(".nav-links");
  const navbar = document.getElementById("navbar");

  navToggle?.addEventListener("click", () => {
    navLinks?.classList.toggle("open");
  });

  document.querySelectorAll(".nav-links a").forEach((link) => {
    link.addEventListener("click", () => navLinks?.classList.remove("open"));
  });

  // Scrolled state for compact navbar
  window.addEventListener("scroll", () => {
    navbar?.classList.toggle("scrolled", window.scrollY > 60);
  }, { passive: true });
}

/* ──────────────────────────────────────
   Scroll Progress Bar
────────────────────────────────────── */
function initScrollProgress() {
  const bar = document.getElementById("scrollProgress");
  if (!bar) return;
  window.addEventListener("scroll", () => {
    const total = document.body.scrollHeight - window.innerHeight;
    bar.style.width = Math.min((window.scrollY / total) * 100, 100) + "%";
  }, { passive: true });
}

/* ──────────────────────────────────────
   Cursor Glow
────────────────────────────────────── */
function initCursorGlow() {
  const glow = document.getElementById("cursorGlow");
  if (!glow) return;

  let mx = window.innerWidth / 2;
  let my = window.innerHeight / 2;
  let cx = mx;
  let cy = my;

  window.addEventListener("mousemove", (e) => {
    mx = e.clientX;
    my = e.clientY;
  });

  function tick() {
    cx += (mx - cx) * 0.07;
    cy += (my - cy) * 0.07;
    glow.style.left = cx + "px";
    glow.style.top = cy + "px";
    requestAnimationFrame(tick);
  }
  tick();
}

/* ──────────────────────────────────────
   Scroll Fade Animations
────────────────────────────────────── */
function initScrollFade() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
        } else {
          // Remove so the animation replays when scrolling back
          entry.target.classList.remove("is-visible");
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
  );

  document.querySelectorAll("[data-animate]").forEach((el) => observer.observe(el));
}

/* ──────────────────────────────────────
   Project Filters
────────────────────────────────────── */
function initProjectFilters() {
  const buttons = Array.from(document.querySelectorAll(".filter-btn"));
  const cards = Array.from(document.querySelectorAll(".project-card"));
  if (!buttons.length || !cards.length) return;

  const setFilter = (filter) => {
    cards.forEach((card) => {
      const cats = (card.dataset.category || "").split(" ").map((v) => v.trim());
      card.style.display = filter === "all" || cats.includes(filter) ? "" : "none";
    });
  };

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      buttons.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-pressed", "true");
      setFilter(btn.dataset.filter || "all");
    });
  });

  const initial = buttons.find((b) => b.classList.contains("active"));
  if (initial) setFilter(initial.dataset.filter || "all");
}

/* ──────────────────────────────────────
   Hero Parallax
────────────────────────────────────── */
function initHeroParallax() {
  const hero = document.getElementById("hero");
  const content = hero?.querySelector(".hero-content");
  const overlay = hero?.querySelector(".hero-overlay");
  if (!hero || !content || !overlay) return;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  window.addEventListener("scroll", () => {
    const progress = clamp(window.scrollY / window.innerHeight, 0, 1);
    content.style.transform = `translateY(${progress * 40}px)`;
    overlay.style.transform = `translateY(${progress * 22}px)`;
  }, { passive: true });
}

/* ──────────────────────────────────────
   Typewriter — cycling roles
────────────────────────────────────── */
function initHeroTypewriter() {
  const el = document.getElementById("heroTypewriter");
  if (!el) return;

  const roles = [
    "Software Developer",
    "AI Engineer",
    "Full Stack Builder",
    "Game Dev Enthusiast",
  ];

  let roleIdx = 0;
  let charIdx = 0;
  let isDeleting = false;

  function tick() {
    const current = roles[roleIdx];

    if (isDeleting) {
      charIdx--;
    } else {
      charIdx++;
    }

    el.textContent = current.slice(0, charIdx);

    let delay = isDeleting ? 38 : 82;

    if (!isDeleting && charIdx === current.length) {
      // Pause at end of word, then start deleting
      isDeleting = true;
      delay = 1900;
    } else if (isDeleting && charIdx === 0) {
      // Move to next role
      isDeleting = false;
      roleIdx = (roleIdx + 1) % roles.length;
      delay = 380;
    }

    setTimeout(tick, delay);
  }

  setTimeout(tick, 900);
}

/* ──────────────────────────────────────
   Physics Galaxy  (clamped drag, spring-back)
────────────────────────────────────── */
function initGalaxy() {
  const MAX_DRAG = 190; // max px a bubble can be pulled from home

  const canvas = document.createElement("canvas");
  canvas.id = "galaxyCanvas";
  document.body.appendChild(canvas);

  const ctx    = canvas.getContext("2d");
  const dpr    = window.devicePixelRatio || 1;
  const anchor = document.getElementById("heroGalaxy");

  let W, H, cx, cy;

  function updateCenter() {
    if (anchor) {
      const r = anchor.getBoundingClientRect();
      cx = r.left + r.width  / 2;
      cy = r.top  + r.height / 2;
    } else {
      cx = W * 0.75;
      cy = H * 0.42;
    }
  }

  window.addEventListener("scroll", updateCenter, { passive: true });
  window.addEventListener("resize", () => { resize(); updateCenter(); });

  // ── Skills config ──────────────────────
  const SKILLS = [
    { label: "Python",      orbit: 88,  r: 40 },
    { label: "React",       orbit: 95,  r: 38 },
    { label: "FastAPI",     orbit: 82,  r: 36 },
    { label: "AI / ML",     orbit: 100, r: 40 },
    { label: "JavaScript",  orbit: 148, r: 33 },
    { label: "Docker",      orbit: 138, r: 30 },
    { label: "MongoDB",     orbit: 152, r: 30 },
    { label: "Three.js",    orbit: 142, r: 28 },
    { label: "C / C++",     orbit: 162, r: 28 },
    { label: "Git",         orbit: 180, r: 26 },
    { label: "Kubernetes",  orbit: 172, r: 26 },
    { label: "WebSockets",  orbit: 188, r: 24 },
    { label: "Godot",       orbit: 168, r: 26 },
    { label: "Tailwind",    orbit: 192, r: 24 },
    { label: "Java",        orbit: 158, r: 26 },
  ];

  // ── Node class ─────────────────────────
  class Node {
    constructor(skill, angle) {
      this.label     = skill.label;
      this.r         = skill.r;
      this.orbit     = skill.orbit;
      this.homeAngle    = angle;
      this.hue          = 186 + Math.random() * 78;
      this.isDragged    = false;
      this.isHovered    = false;
      this.vx = 0;
      this.vy = 0;
      // Slightly different speeds per bubble — inner ones a bit faster (classic orbital feel)
      this.angularSpeed = (0.0006 + Math.random() * 0.0003) * (200 / skill.orbit);
      const home = this.getHome();
      this.x = home.x;
      this.y = home.y;
    }

    // Current home position in viewport space
    getHome() {
      return {
        x: cx + Math.cos(this.homeAngle) * this.orbit,
        y: cy + Math.sin(this.homeAngle) * this.orbit,
      };
    }

    update() {
      if (this.isDragged) return;
      // Advance home angle — drives the revolving orbit
      this.homeAngle += this.angularSpeed;
      const home = this.getHome();
      const springK = 0.065;
      this.vx += (home.x - this.x) * springK;
      this.vy += (home.y - this.y) * springK;
      // Heavy damping — settles fast, no oscillation
      this.vx *= 0.86;
      this.vy *= 0.86;
      this.x += this.vx;
      this.y += this.vy;
    }

    draw(isDraggedNode) {
      const active = this.isDragged || this.isHovered;
      const r = this.r;
      ctx.save();

      // Dashed elastic line when being dragged
      if (isDraggedNode && this.isDragged) {
        const home = this.getHome();
        ctx.save();
        ctx.strokeStyle = `hsla(${this.hue},100%,70%,0.35)`;
        ctx.lineWidth   = 1;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(home.x, home.y);
        ctx.lineTo(this.x, this.y);
        ctx.stroke();
        ctx.restore();
      }

      // Outer glow
      const gr = r * (active ? 3.2 : 2.4);
      const glow = ctx.createRadialGradient(this.x, this.y, r * 0.4, this.x, this.y, gr);
      glow.addColorStop(0, `hsla(${this.hue},100%,65%,${active ? 0.28 : 0.11})`);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(this.x, this.y, gr, 0, Math.PI * 2);
      ctx.fill();

      // Body fill — dark glass
      const bg = ctx.createRadialGradient(this.x - r * 0.28, this.y - r * 0.28, 0, this.x, this.y, r);
      bg.addColorStop(0, `hsla(${this.hue},70%,22%,0.92)`);
      bg.addColorStop(1, `hsla(${this.hue + 18},80%,9%,0.97)`);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Border
      ctx.strokeStyle = `hsla(${this.hue},100%,${active ? 80 : 62}%,${active ? 0.95 : 0.52})`;
      ctx.lineWidth   = active ? 1.6 : 0.85;
      ctx.stroke();

      // Inner highlight
      const hl = ctx.createLinearGradient(this.x - r, this.y - r, this.x + r * 0.4, this.y + r * 0.4);
      hl.addColorStop(0, `hsla(${this.hue},100%,92%,0.16)`);
      hl.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = hl;
      ctx.beginPath();
      ctx.arc(this.x, this.y, r - 0.8, 0, Math.PI * 2);
      ctx.fill();

      // Label
      const fSize = Math.max(8, Math.floor(r * 0.41));
      ctx.font         = `700 ${fSize}px 'Space Grotesk', system-ui, sans-serif`;
      ctx.textAlign    = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle    = `hsla(${this.hue},55%,${active ? 96 : 88}%,1)`;
      ctx.fillText(this.label, this.x, this.y);

      ctx.restore();
    }
  }

  // ── Helpers ────────────────────────────
  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width  = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function getPos(e) {
    const src = e.touches ? e.touches[0] : e;
    return { x: src.clientX, y: src.clientY };
  }

  // ── Draw helpers ───────────────────────
  function drawCore() {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0018);
    const aura  = ctx.createRadialGradient(cx, cy, 0, cx, cy, 36 + pulse * 9);
    aura.addColorStop(0,    `rgba(0,212,255,${0.3 + pulse * 0.12})`);
    aura.addColorStop(0.45, "rgba(179,71,255,0.14)");
    aura.addColorStop(1,    "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 36 + pulse * 9, 0, Math.PI * 2);
    ctx.fill();

    const dot = ctx.createRadialGradient(cx - 1, cy - 1, 0, cx, cy, 5);
    dot.addColorStop(0,   "#ffffff");
    dot.addColorStop(0.5, "#00d4ff");
    dot.addColorStop(1,   "rgba(0,212,255,0)");
    ctx.fillStyle = dot;
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawOrbits() {
    const now = performance.now() * 0.012;
    [82, 145, 192].forEach((r, i) => {
      ctx.save();
      ctx.strokeStyle    = "rgba(0,212,255,0.048)";
      ctx.lineWidth      = 0.7;
      ctx.setLineDash([3, 10]);
      ctx.lineDashOffset = -(now + i * 4) % 13;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawConnections(nodes) {
    const MAX = 128;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
        if (d < MAX) {
          ctx.strokeStyle = `rgba(0,212,255,${(1 - d / MAX) * 0.13})`;
          ctx.lineWidth   = 0.55;
          ctx.beginPath();
          ctx.moveTo(nodes[i].x, nodes[i].y);
          ctx.lineTo(nodes[j].x, nodes[j].y);
          ctx.stroke();
        }
      }
    }
  }

  // ── State ──────────────────────────────
  let nodes    = [];
  let dragging = null;
  let prevMX = 0, prevMY = 0;
  let dragVX = 0, dragVY = 0;

  function initNodes() {
    nodes = SKILLS.map((s, i) => {
      const angle = (i / SKILLS.length) * Math.PI * 2 + (i % 3) * 0.28;
      return new Node(s, angle);
    });
  }

  // ── Render loop ────────────────────────
  function render() {
    ctx.clearRect(0, 0, W, H);
    drawOrbits();
    drawCore();
    drawConnections(nodes);
    nodes.forEach(n => n.update());
    nodes.forEach(n => n.draw(n === dragging));
    requestAnimationFrame(render);
  }

  // ── Input ──────────────────────────────
  document.addEventListener("mousedown", (e) => {
    const { x, y } = getPos(e);
    for (const n of nodes) {
      if (Math.hypot(x - n.x, y - n.y) < n.r + 4) {
        e.stopPropagation();
        dragging = n;
        n.isDragged = true;
        n.vx = n.vy = 0;
        prevMX = x; prevMY = y;
        dragVX = dragVY = 0;
        break;
      }
    }
  }, { capture: true });

  document.addEventListener("mousemove", (e) => {
    const { x, y } = getPos(e);
    let anyHover = false;
    nodes.forEach(n => {
      n.isHovered = !dragging && Math.hypot(x - n.x, y - n.y) < n.r + 4;
      if (n.isHovered) anyHover = true;
    });
    document.body.style.cursor = dragging ? "grabbing" : anyHover ? "grab" : "";

    if (dragging) {
      dragVX = x - prevMX;
      dragVY = y - prevMY;
      prevMX = x; prevMY = y;

      // Clamp to MAX_DRAG from home
      const home = dragging.getHome();
      const dx   = x - home.x;
      const dy   = y - home.y;
      const dist = Math.hypot(dx, dy);
      if (dist > MAX_DRAG) {
        dragging.x = home.x + (dx / dist) * MAX_DRAG;
        dragging.y = home.y + (dy / dist) * MAX_DRAG;
      } else {
        dragging.x = x;
        dragging.y = y;
      }
    }
  });

  document.addEventListener("mouseup", () => {
    if (dragging) {
      // Limited throw — max 8 px/frame so it snaps back cleanly
      const speed = Math.hypot(dragVX, dragVY);
      const cap   = 8;
      if (speed > cap) {
        dragging.vx = (dragVX / speed) * cap;
        dragging.vy = (dragVY / speed) * cap;
      } else {
        dragging.vx = dragVX;
        dragging.vy = dragVY;
      }
      dragging.isDragged = false;
      dragging = null;
      document.body.style.cursor = "";
    }
  });

  document.addEventListener("touchstart", (e) => {
    const { x, y } = getPos(e);
    for (const n of nodes) {
      if (Math.hypot(x - n.x, y - n.y) < n.r + 10) {
        e.stopPropagation();
        dragging = n;
        n.isDragged = true;
        n.vx = n.vy = 0;
        prevMX = x; prevMY = y;
        dragVX = dragVY = 0;
        break;
      }
    }
  }, { capture: true, passive: true });

  document.addEventListener("touchmove", (e) => {
    if (!dragging) return;
    const { x, y } = getPos(e);
    dragVX = x - prevMX;
    dragVY = y - prevMY;
    prevMX = x; prevMY = y;

    // Clamp to MAX_DRAG from home
    const home = dragging.getHome();
    const dx   = x - home.x;
    const dy   = y - home.y;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_DRAG) {
      dragging.x = home.x + (dx / dist) * MAX_DRAG;
      dragging.y = home.y + (dy / dist) * MAX_DRAG;
    } else {
      dragging.x = x;
      dragging.y = y;
    }
    e.preventDefault();
  }, { capture: true, passive: false });

  document.addEventListener("touchend", () => {
    if (dragging) {
      const speed = Math.hypot(dragVX, dragVY);
      const cap   = 8;
      if (speed > cap) {
        dragging.vx = (dragVX / speed) * cap;
        dragging.vy = (dragVY / speed) * cap;
      } else {
        dragging.vx = dragVX;
        dragging.vy = dragVY;
      }
      dragging.isDragged = false;
      dragging = null;
    }
  }, { capture: true });

  // ── Boot ───────────────────────────────
  document.fonts.ready.then(() => {
    resize();
    updateCenter();
    initNodes();
    render();
  });
}


/* ──────────────────────────────────────
   Page Loader
────────────────────────────────────── */
function initPageLoader() {
  const loader = document.getElementById("pageLoader");
  window.addEventListener("load", () => {
    setTimeout(() => loader?.classList.add("hidden"), 350);
  });
}


/* ──────────────────────────────────────
   Magnetic Buttons
────────────────────────────────────── */
function initMagneticButtons() {
  const STRENGTH = 0.38; // how far the button follows the cursor (0–1)
  const RADIUS   = 90;   // px around button that activates the pull

  document.querySelectorAll(".btn").forEach((btn) => {
    let raf = null;
    let tx = 0, ty = 0; // target translate
    let cx = 0, cy = 0; // current translate (lerped)

    function lerp(a, b, t) { return a + (b - a) * t; }

    function onMove(e) {
      const r    = btn.getBoundingClientRect();
      const bx   = r.left + r.width  / 2;
      const by   = r.top  + r.height / 2;
      const dx   = e.clientX - bx;
      const dy   = e.clientY - by;
      const dist = Math.hypot(dx, dy);

      if (dist < RADIUS) {
        tx = dx * STRENGTH;
        ty = dy * STRENGTH;
      } else {
        tx = 0; ty = 0;
      }
    }

    function onLeave() { tx = 0; ty = 0; }

    function tick() {
      cx = lerp(cx, tx, 0.14);
      cy = lerp(cy, ty, 0.14);
      btn.style.transform = `translate(${cx.toFixed(2)}px, ${cy.toFixed(2)}px)`;
      raf = requestAnimationFrame(tick);
    }

    btn.addEventListener("mouseenter", () => { raf = requestAnimationFrame(tick); });
    btn.addEventListener("mouseleave", () => { onLeave(); setTimeout(() => cancelAnimationFrame(raf), 400); });
    window.addEventListener("mousemove", onMove, { passive: true });
  });
}

/* ──────────────────────────────────────
   Tilt Cards
────────────────────────────────────── */
function initTiltCards() {
  const MAX_TILT    = 12;   // degrees
  const SCALE       = 1.03;
  const PERSPECTIVE = 800;

  document.querySelectorAll(".project-card, .skill-card").forEach((card) => {
    let raf = null;
    let tx = 0, ty = 0, sx = 0, sy = 0; // target / current

    function lerp(a, b, t) { return a + (b - a) * t; }

    function onMove(e) {
      const r  = card.getBoundingClientRect();
      const px = (e.clientX - r.left)  / r.width  - 0.5; // -0.5 → 0.5
      const py = (e.clientY - r.top)   / r.height - 0.5;
      tx =  py * MAX_TILT * -1;
      ty =  px * MAX_TILT;

      // Move spotlight
      card.style.setProperty("--mx", `${(px + 0.5) * 100}%`);
      card.style.setProperty("--my", `${(py + 0.5) * 100}%`);
    }

    function tick() {
      sx = lerp(sx, tx, 0.1);
      sy = lerp(sy, ty, 0.1);
      card.style.transform =
        `perspective(${PERSPECTIVE}px) rotateX(${sx.toFixed(2)}deg) rotateY(${sy.toFixed(2)}deg) scale(${SCALE})`;
      raf = requestAnimationFrame(tick);
    }

    function onEnter() {
      card.classList.add("tilt-active");
      raf = requestAnimationFrame(tick);
    }

    function onLeave() {
      card.classList.remove("tilt-active");
      tx = 0; ty = 0;
      setTimeout(() => {
        cancelAnimationFrame(raf);
        card.style.transform = "";
      }, 350);
    }

    card.addEventListener("mouseenter", onEnter);
    card.addEventListener("mousemove",  onMove, { passive: true });
    card.addEventListener("mouseleave", onLeave);
  });
}

/* ──────────────────────────────────────
   Text Scramble
────────────────────────────────────── */
function initTextScramble() {
  const CHARS  = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&";
  const SPEED  = 16;  // ms per frame
  const CYCLES = 1;   // scramble frames before each letter resolves

  function scramble(el) {
    // Preserve inner HTML structure — only scramble text nodes
    const original = el.innerHTML;
    const plainText = el.textContent;
    let frame = 0;
    const totalFrames = plainText.length * CYCLES;

    const id = setInterval(() => {
      let out = "";
      let charIdx = 0;

      // Walk the original HTML, replace text content char-by-char
      for (let i = 0; i < original.length; i++) {
        if (original[i] === "<") {
          // Pass through HTML tags untouched
          const close = original.indexOf(">", i);
          out += original.slice(i, close + 1);
          i = close;
          continue;
        }
        if (original[i] === "&") {
          // Pass through HTML entities (&amp; etc.)
          const close = original.indexOf(";", i);
          out += original.slice(i, close + 1);
          i = close;
          charIdx++;
          continue;
        }
        if (original[i] === " " || original[i] === "\n") {
          out += original[i];
          charIdx++;
          continue;
        }

        const resolvedAt = charIdx * CYCLES;
        if (frame >= resolvedAt + CYCLES) {
          out += original[i]; // fully resolved
        } else if (frame >= resolvedAt) {
          out += CHARS[Math.floor(Math.random() * CHARS.length)]; // scrambling
        } else {
          out += CHARS[Math.floor(Math.random() * CHARS.length)]; // not yet reached
        }
        charIdx++;
      }

      el.innerHTML = out;
      frame++;
      if (frame > totalFrames) {
        el.innerHTML = original; // restore exact original
        clearInterval(id);
      }
    }, SPEED);
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        scramble(entry.target);
        observer.unobserve(entry.target); // fire once only
      }
    });
  }, { threshold: 0.4 });

  document.querySelectorAll(".section-title").forEach((el) => observer.observe(el));
}

/* ──────────────────────────────────────
   Contact Form — Formspree
────────────────────────────────────── */
function initContactForm() {
  const form = document.getElementById('contactForm');
  const feedback = document.getElementById('formFeedback');
  if (!form || !feedback) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Sending…';
    feedback.textContent = '';
    feedback.className = 'form-feedback';

    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        feedback.textContent = "Message received — I'll get back to you within 1–2 business days.";
        feedback.classList.add('success');
        form.reset();
      } else {
        throw new Error();
      }
    } catch {
      feedback.textContent = 'Something went wrong. Try emailing me directly at 23z208@psgtech.ac.in';
      feedback.classList.add('error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send Message →';
    }
  });
}

/* ──────────────────────────────────────
   Game Dev Demo Modal
────────────────────────────────────── */
function initComingSoonModal() {
  const modal = document.getElementById('comingSoonModal');
  const closeBtn = document.getElementById('modalClose');
  if (!modal) return;

  function openModal() {
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (closeBtn) closeBtn.focus();
  }
  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  document.querySelectorAll('[data-gamedev-demo]').forEach((el) => {
    el.addEventListener('click', (e) => { e.preventDefault(); openModal(); });
  });

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });
}

/* ──────────────────────────────────────
   Footer Year
────────────────────────────────────── */
function initDate() {
  const el = document.getElementById("year");
  if (el) el.textContent = new Date().getFullYear();
}

/* ──────────────────────────────────────
   INIT
────────────────────────────────────── */
function init() {
  initPageLoader();
  initBackground();
  initNav();
  initScrollProgress();
  initCursorGlow();
  initScrollFade();
  initProjectFilters();
  initHeroParallax();
  initHeroTypewriter();
  initGalaxy();
  initContactForm();
  initComingSoonModal();
  initMagneticButtons();
  initTiltCards();
  initTextScramble();
  initDate();
}

init();
