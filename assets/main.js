(function () {
  const root = document.documentElement;
  root.classList.add("js-ready");

  const themeBtn = document.getElementById("themeToggle");
  const themeLabel = document.getElementById("themeLabel");
  const themeMeta = document.getElementById("theme-color");
  const header = document.querySelector(".site-header");
  const scrollProgress = document.getElementById("scrollProgress");
  const toastEl = document.getElementById("toast");

  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 2200);
  }

  function setTheme(name) {
    root.setAttribute("data-theme", name);
    if (themeLabel) themeLabel.textContent = name;
    if (themeMeta) themeMeta.setAttribute("content", name === "suede" ? "#18070b" : "#fbf8f3");
    try { localStorage.setItem("gourav-theme", name); } catch (_) {}
  }

  function toggleTheme() {
    const current = root.getAttribute("data-theme") || "suede";
    const next = current === "suede" ? "paper" : "suede";
    setTheme(next);
    showToast(`theme → ${next}`);
  }

  if (themeBtn) themeBtn.addEventListener("click", toggleTheme);

  // Copy email chip
  const copyEmailBtn = document.getElementById("copyEmailBtn");
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener("click", async () => {
      const email = copyEmailBtn.getAttribute("data-email");
      try {
        await navigator.clipboard.writeText(email);
        showToast("copied email to clipboard ✓");
      } catch (_) {
        showToast(email);
      }
    });
  }

  // Scroll progress & active nav section
  const navLinks = Array.from(document.querySelectorAll("[data-nav]"));
  const sections = Array.from(document.querySelectorAll("section[data-section]"));

  function onScroll() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
    if (scrollProgress) scrollProgress.style.transform = `scaleX(${ratio})`;
    if (header) header.classList.toggle("is-scrolled", scrollTop > 12);

    let activeId = null;
    for (const sec of sections) {
      if (sec.classList.contains("is-empty")) continue;
      const rect = sec.getBoundingClientRect();
      if (rect.top <= 140) activeId = sec.getAttribute("data-section");
    }
    navLinks.forEach((a) => {
      a.classList.toggle("is-active", a.getAttribute("data-nav") === activeId);
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Reveal on scroll
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    reveals.forEach((el) => observer.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-visible"));
  }

  // Reactive topic filter
  const filterPills = Array.from(document.querySelectorAll(".filter-pill"));
  const filterCount = document.getElementById("filterCount");
  const filterableItems = Array.from(document.querySelectorAll("[data-tags]"));

  function applyFilter(tag) {
    filterPills.forEach((pill) => {
      const active = pill.getAttribute("data-filter") === tag;
      pill.classList.toggle("is-active", active);
      pill.setAttribute("aria-selected", String(active));
    });

    let totalVisible = 0;
    filterableItems.forEach((item) => {
      const tags = (item.getAttribute("data-tags") || "").split(/\s+/);
      const show = tag === "all" || tags.includes(tag);
      item.classList.toggle("is-hidden", !show);
      if (show) totalVisible += 1;
    });

    sections.forEach((sec) => {
      const secName = sec.getAttribute("data-section");
      const visibleInSec = sec.querySelectorAll("[data-tags]:not(.is-hidden)").length;
      const counter = sec.querySelector(`[data-counter-for="${secName}"]`);
      if (counter) counter.textContent = String(visibleInSec);
      sec.classList.toggle("is-empty", visibleInSec === 0);
    });

    if (filterCount) {
      filterCount.textContent = `showing ${totalVisible} ${totalVisible === 1 ? "entry" : "entries"}`;
    }
    onScroll();
  }

  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => applyFilter(pill.getAttribute("data-filter")));
  });

  // Monograph notes database
  const notes = {
    "write-1": {
      category: "systems & devops · container architecture",
      title: "zero-trust multi-container reverse proxy topologies with Docker Compose & Nginx",
      meta: "oct, 2026 · Docker, Nginx 1.27, Node.js 24, Redis 8, MySQL 8",
      content: `
        <p>Deploying multi-tier web applications often leads to accidental exposure of internal database ports or unauthenticated service interfaces. In production-grade container engineering, the host should strictly expose a single ingress point.</p>
        <h4>Isolated Network Segmentation</h4>
        <p>In our architecture, the Nginx reverse proxy is the <em>only</em> service binding to host port <code>80</code>. All other services (React frontend, Node.js API, Redis cache, and MySQL) communicate exclusively over an isolated internal Docker network with strict DNS aliasing:</p>
        <pre>
                           ┌────────────────┐
                           │  Host Traffic  │
                           └───────┬────────┘
                                   │  :80 (only exposed port)
                           ┌───────▼────────┐
                           │ reverse-proxy  │  (Nginx 1.27)
                           └───┬────────┬───┘
                               │        │
               (path: "/")     │        │  (path: "/api/*")
           ┌───────────────────▼──┐  ┌──▼──────────────────┐
           │  taskflow-frontend   │  │    taskflow-api     │
           │  (React 19 / Vite)   │  │ (Node 24 / Express) │
           └──────────────────────┘  └──┬───────────────┬──┘
                                        │               │
                                ┌───────▼──────┐ ┌──────▼──────┐
                                │    redis     │ │    mysql    │
                                │ (cache :6379)│ │ (store:3306)│
                                └──────────────┘ └─────────────┘
        </pre>
        <h4>Healthcheck Orchestration</h4>
        <p>To eliminate race conditions on boot, services declare granular dependency healthchecks: the Express API container defers execution until MySQL passes <code>mysqladmin ping</code> and Redis responds to <code>redis-cli ping</code>.</p>
      `
    },
    "write-2": {
      category: "networking · privacy & protocol routing",
      title: "automating cross-platform SOCKS5 and PAC proxy rotation across browsers in Go",
      meta: "sep, 2026 · Go, SOCKS5, PAC daemon, Tor control protocol",
      content: `
        <p>Automating browser proxy routing across macOS, Linux, and Windows typically breaks due to conflicting registry entries, platform-specific environment variables, and erratic DNS leaks. This monograph details the engineering of a zero-friction local SOCKS5 proxy engine.</p>
        <h4>Dynamic PAC Daemon Architecture</h4>
        <p>Rather than relying on static system-wide proxy overrides, the gateway serves a dynamic, in-memory Proxy Auto-Configuration (PAC) script over a local HTTP socket:</p>
        <ul>
          <li><strong>Dynamic Circuit Renewal:</strong> Sends <code>AUTHENTICATE</code> and <code>SIGNAL NEWNYM</code> commands over the Tor control port whenever circuit latency degrades or egress blocks are detected.</li>
          <li><strong>Cross-Browser Integration:</strong> Dispatches platform-native hooks (<code>gsettings</code> on Linux, <code>networksetup</code> on Darwin, and wininet registry keys on Windows) without terminating running browser instances.</li>
          <li><strong>DNS Leak Prevention:</strong> Enforces SOCKS5h remote DNS resolution to ensure no unencrypted queries escape the encrypted tunnel.</li>
        </ul>
      `
    },
    "write-3": {
      category: "systems tooling · headless observability",
      title: "building a zero-bloat server telemetry CLI in C++ and Go for headless Linux",
      meta: "sep, 2026 · C++, Go, procfs, Linux kernel telemetry",
      content: `
        <p>Most server monitoring tools (e.g. Prometheus agents, Electron dashboards) consume excessive memory and CPU ticks simply observing the system they are meant to measure. We set out to build a sub-10MB telemetry monitor that operates directly from a headless TTY.</p>
        <h4>Direct Kernel Interface Sampling</h4>
        <p>By avoiding child process spawning (<code>fork</code>/<code>exec</code>) and directly parsing <code>/proc/stat</code>, <code>/proc/meminfo</code>, and <code>/proc/net/dev</code> via memory-mapped buffers, CPU consumption remains under 0.2% even at 100ms sample intervals.</p>
        <pre>
Kernel /proc buffers ──(mmap read)──► Lock-Free Ring Buffer ──► ANSI Delta Renderer
   [zero fork/exec]                        [C++20 atomics]           [VT100 escape codes]
        </pre>
        <p>The interface renders through raw ANSI escape codes with double-buffering, eliminating terminal flicker entirely over remote SSH connections.</p>
      `
    },
    "write-4": {
      category: "algorithmic finance · event-driven systems",
      title: "WebSocket market feeds and low-latency execution pipelines for algorithmic options",
      meta: "aug, 2026 · Python, C++ extensions, WebSockets, asyncio",
      content: `
        <p>High-frequency option pricing models require processing non-stop tick streams with predictable millisecond latency. Even microsecond stalls during volatile market open auctions can trigger severe execution slippage.</p>
        <h4>Pipeline Invariants &amp; Circuit Breakers</h4>
        <ul>
          <li><strong>Zero-Copy Tick Parsing:</strong> Asynchronous WebSocket frame ingestion decoding raw binary payloads directly into structured memory structs without intermediary JSON overhead.</li>
          <li><strong>Hardware Timestamping:</strong> Correlating gateway arrival time against internal clock signals to compute feed delay in real time.</li>
          <li><strong>Automated Risk Invariants:</strong> Hard circuit breakers halt order routing instantly if delta exposure drifts beyond pre-set VaR (Value at Risk) bounds.</li>
        </ul>
      `
    },
    "build-3-spec": {
      category: "runtime profile · systems telemetry",
      title: "Server-Stats — headless server performance & telemetry CLI",
      meta: "2026 · C++ & Go · public repository on GitHub",
      content: `
        <p>Detailed performance benchmarks of <code>Server-Stats</code> on low-spec AWS t4g.nano and bare-metal ARM64 boards:</p>
        <ul>
          <li><strong>Memory Footprint:</strong> 6.8 MB RSS under continuous 500ms sampling.</li>
          <li><strong>Binary Size:</strong> 4.1 MB static binary with zero external shared library dependencies.</li>
          <li><strong>Sampling Overhead:</strong> &lt; 0.15% single-core CPU utilization on 2.4GHz vCPU.</li>
          <li><strong>Repository:</strong> <a href="https://github.com/gouravroy27/Server-Stats" target="_blank" rel="noopener noreferrer">github.com/gouravroy27/Server-Stats</a></li>
        </ul>
      `
    },
    "build-1-spec": {
      category: "architecture specification · networking & systems",
      title: "proxy-rotator — high-concurrency socks5 gateway & scanner",
      meta: "2026 · Go 1.21+, Python 3.10+ · status: live on github",
      content: `
        <p><code>proxy-rotator</code> is a local SOCKS5 proxy daemon written in Go that pools, health-checks, and round-robins outbound TCP connections across validated upstream proxies (SOCKS5, SOCKS4, and HTTP CONNECT).</p>
        <p><a href="https://github.com/gouravroy27/proxy-rotator" target="_blank" rel="noopener noreferrer">github.com/gouravroy27/proxy-rotator</a></p>
        <h4>Core Architecture Highlights</h4>
        <ul>
          <li><strong>Zero-Byte Truncation Fix:</strong> Buffered reader wrapper guarantees HTTP CONNECT headers never eat into initial TLS ClientHello bytes.</li>
          <li><strong>RFC 1928 ATYP Address Draining:</strong> Correctly frames bound IPv4, IPv6, and domain name addresses returned by upstream SOCKS5 servers rather than hardcoding 10-byte assumptions.</li>
          <li><strong>Half-Close TCP Relaying:</strong> Uses <code>CloseWrite()</code> on bidirectional TCP streams, preserving keep-alive sessions and preventing abrupt connection drops.</li>
          <li><strong>Strict SSL Scanner:</strong> Python scanner verifies TLS certificates against authentic CA stores before admitting public proxies into the rotation pool.</li>
        </ul>
      `
    },
    "build-4-spec": {
      category: "architecture specification · agent infrastructure",
      title: "mirage — virtual terminal runtime for AI agents",
      meta: "2026 · PTY isolation, structured output, agent tooling · live on github",
      content: `
        <p><code>mirage</code> provides a clean virtual terminal abstraction tailored for autonomous AI agents executing shell workflows.</p>
        <p><a href="https://github.com/gouravroy27/mirage" target="_blank" rel="noopener noreferrer">github.com/gouravroy27/mirage</a></p>
        <h4>Design Goals</h4>
        <ul>
          <li><strong>Deterministic PTY Sessions:</strong> Isolates interactive terminal state, exit codes, and ANSI streams so agents can inspect output reliably.</li>
          <li><strong>Boundary Safety:</strong> Keeps working directories and environment state contained without polluting the host shell.</li>
          <li><strong>Low-Latency Streaming:</strong> Captures stdout/stderr chunks incrementally for responsive agent tool loops.</li>
        </ul>
      `
    },
    "build-2-spec": {
      category: "architecture specification · devops & container systems",
      title: "taskflow — advanced multi-service docker architecture",
      meta: "2026 · Docker Compose, Node.js 24, Redis 8, MySQL 8, Nginx 1.27 · local build",
      content: `
        <p><code>TaskFlow</code> is a multi-service containerized architecture built to demonstrate zero-trust Docker networking, deterministic dependency healthchecks, and isolated ingress routing.</p>
        <h4>Service Breakdown</h4>
        <ul>
          <li><strong>Nginx Ingress (Port 80):</strong> The only port exposed to the host system. Routes frontend assets and proxies <code>/api/*</code> traffic to the backend cluster.</li>
          <li><strong>API Gateway (Node.js 24):</strong> Managed by <code>tini</code> process reaper for signal handling, utilizing <code>mysql2</code> connection pools and Redis cache layers.</li>
          <li><strong>Database Tier (MySQL 8.0 &amp; Redis 8):</strong> Bound to private internal Docker bridges with healthcheck guards preventing startup race conditions.</li>
          <li><strong>Frontend (React 19 &amp; Vite):</strong> Compiles to static assets served with HTTP caching headers.</li>
        </ul>
      `
    },
    "oss-1": {
      category: "open source contribution · persistence & migrations",
      title: "oceanbase/powercontext — historical scope descriptor migration & backfill repair",
      meta: "PR #2877 · Python, SQLAlchemy, SeekDB / OceanBase / SQLite",
      content: `
        <p>Engineered a checksummed maintenance bundle (<code>--bundle scope-descriptors</code>) and startup read-path fallback for repairing blank or missing Scope descriptors across historical databases.</p>
        <p><a href="https://github.com/oceanbase/powercontext/pull/2877" target="_blank" rel="noopener noreferrer">View PR #2877 on GitHub ↗</a></p>
        <h4>Key Engineering Constraints</h4>
        <ul>
          <li><strong>Authoritative Table Filtering:</strong> Restricted backfill queries to <code>AUTHORITATIVE_SCOPE_TABLES</code> using SQLAlchemy core expressions, excluding audit/probe tables like <code>pc_access_audit</code>.</li>
          <li><strong>Vector Profile Preservation:</strong> Preserved stored 1024-dimensional embedding profiles during explicit maintenance without mutating storage during normal startup.</li>
          <li><strong>Upgrade Release Gate:</strong> Synchronized persistence compatibility digests and verified across SQLite and SeekDB acceptance checks.</li>
        </ul>
      `
    },
    "oss-2": {
      category: "open source contribution · mcp & graph memory",
      title: "ashlesh-t/cognirepo — bounded behaviour tracking & legacy store pruning",
      meta: "PR #428 · Python, MCP Server, Knowledge Graph",
      content: `
        <p>Fixed unbounded memory and disk growth in <code>BehaviourTracker</code> where oversized query strings and terminology keys could bloat <code>behaviour.json</code> to megabytes and flood agent bootstrap context.</p>
        <p><a href="https://github.com/ashlesh-t/cognirepo/pull/428" target="_blank" rel="noopener noreferrer">View PR #428 on GitHub ↗</a></p>
        <h4>Implementation Details</h4>
        <ul>
          <li><strong>Write-Path &amp; Config Respect:</strong> Capped recorded query text using configured <code>behaviour.max_query_text</code> and vocabulary terms to 40 characters.</li>
          <li><strong>Safe Legacy Pruning:</strong> Updated <code>prune()</code> to trim pre-existing oversized keys on load/save and merge colliding term prefixes by summing their frequencies.</li>
        </ul>
      `
    },
    "oss-3": {
      category: "open source contribution · vector retrieval",
      title: "ianuacare/ianua-library — qdrant-client >= 1.16 query_points migration",
      meta: "PR #43 · Python, Qdrant Vector DB",
      content: `
        <p>Migrated vector similarity search calls from the deprecated <code>search()</code> API to <code>query_points()</code> for compatibility with <code>qdrant-client &gt;= 1.16</code>.</p>
        <p><a href="https://github.com/ianuacare/ianua-library/pull/43" target="_blank" rel="noopener noreferrer">View PR #43 on GitHub ↗</a></p>
      `
    },
    "sys-1": {
      category: "systems & architecture · enterprise proposal",
      title: "Intelligent Document Management & Automated Routing System (KMRL SIH Proposal)",
      meta: "enterprise architecture · OCR pipeline · role-based state machines · proposal",
      content: `
        <p>A comprehensive technical proposal engineered for the Kochi Metro Rail Ltd (KMRL) Smart India Hackathon challenge, designed to digitize thousands of disparate physical and digital enterprise documents.</p>
        <h4>Architecture Highlights</h4>
        <ul>
          <li><strong>Multi-stage OCR &amp; Taxonomy Ingestion:</strong> High-throughput layout analysis pipeline extracting structured metadata from complex railway invoices and compliance reports.</li>
          <li><strong>Deterministic Workflow State Machines:</strong> Configurable role-based approval graphs with automated SLA escalations.</li>
          <li><strong>Cryptographic Audit Trails:</strong> SHA-256 chained transaction logs ensuring immutability for enterprise audit verification.</li>
        </ul>
      `
    },
    "sys-2": {
      category: "systems & architecture · distributed systems",
      title: "Local-First Distributed Storage & Peer Synchronization Runtimes",
      meta: "distributed systems · CRDT synchronization · peer networking · in research",
      content: `
        <p>Research and prototype implementation of a local-first peer-to-peer storage engine operating across decentralized developer workstations.</p>
        <ul>
          <li><strong>State Synchronization:</strong> Conflict-Free Replicated Data Types (CRDTs) enabling seamless multi-device state convergence without a central master node.</li>
          <li><strong>Cryptographic Authorization:</strong> Public-key Ed25519 signatures protecting all state mutations.</li>
          <li><strong>Zero Cloud Lock-in:</strong> Fully operational in air-gapped environments with opportunistic mesh networking.</li>
        </ul>
      `
    },
    "sys-3": {
      category: "systems & architecture · data pipelines",
      title: "Automated Media Processing, Metadata Generation & Scheduled Publishing Pipelines",
      meta: "media pipeline · FFmpeg · asynchronous orchestration · in progress",
      content: `
        <p>A resilient headless ingestion and publishing pipeline handling automated transcoding, audio waveform extraction, and cross-platform media dispatch.</p>
        <ul>
          <li><strong>Hardware-Accelerated Encoding:</strong> Dynamic fallback across NVENC, VAAPI, and CPU libx264 based on host capabilities.</li>
          <li><strong>Audio-to-Text Alignment:</strong> Automated transcription generating chapter timestamps and search indices.</li>
          <li><strong>Job Queue Resilience:</strong> Atomic file locks and SQLite task queues ensuring zero duplicate publishes upon process recovery.</li>
        </ul>
      `
    },
    "sys-4": {
      category: "systems & architecture · linux customization",
      title: "Hyprland, Kitty & Fastfetch Linux Customization + Custom 1080p Wallpapers",
      meta: "linux systems · Hyprland (Wayland), Kitty, Fastfetch · live on github",
      content: `
        <p>A clean, reproducible Linux desktop customization built around Hyprland, Kitty, and Fastfetch—paired with four custom <code>1920×1080</code> PNG wallpapers and an automated installer.</p>
        <p><a href="https://github.com/gouravroy27/hyprland-dotfiles" target="_blank" rel="noopener noreferrer">github.com/gouravroy27/hyprland-dotfiles ↗</a></p>
        <ul>
          <li><strong>Glitch-Free Fastfetch:</strong> Replaced <code>kitty-icat</code> animated GIFs with native inline <code>kitty</code> graphics + static PNG so the logo scrolls cleanly with terminal output.</li>
          <li><strong>Aligned System Panels:</strong> Custom Hardware &amp; Software tree panels, single-root disk reporting, and coral/crimson accents.</li>
          <li><strong>Custom 1080p PNG Wallpapers:</strong> Includes <code>suede-topographic.png</code>, <code>mountain-twilight.png</code>, <code>knight-eclipse.png</code>, and <code>tokyo-night-rain.png</code>.</li>
          <li><strong>One-Command Install:</strong> <code>./install.sh</code> backs up existing configs and deploys Fastfetch + wallpapers cleanly.</li>
        </ul>
      `
    }
  };

  const noteOrder = Object.keys(notes);
  let currentNoteId = null;

  const modal = document.getElementById("monographModal");
  const modalClose = document.getElementById("modalClose");
  const modalCopyLink = document.getElementById("modalCopyLink");
  const modalPrev = document.getElementById("modalPrev");
  const modalNext = document.getElementById("modalNext");
  const modalCounter = document.getElementById("modalCounter");
  const modalCat = document.getElementById("modalCategory");
  const modalTitle = document.getElementById("modalTitle");
  const modalMeta = document.getElementById("modalMeta");
  const modalBody = document.getElementById("modalBody");

  function openModal(id, updateHash = true) {
    const item = notes[id];
    if (!item || !modal) return;
    currentNoteId = id;
    const idx = noteOrder.indexOf(id);

    modalCat.textContent = item.category;
    modalTitle.textContent = item.title;
    modalMeta.textContent = item.meta;
    modalBody.innerHTML = item.content;
    if (modalCounter) modalCounter.textContent = `${idx + 1} / ${noteOrder.length}`;

    modal.classList.add("active");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    if (updateHash && history.replaceState) {
      history.replaceState(null, "", `#${id}`);
    }
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove("active");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    currentNoteId = null;
    if (location.hash && notes[location.hash.slice(1)] && history.replaceState) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  }

  function stepModal(delta) {
    if (!currentNoteId) return;
    const idx = noteOrder.indexOf(currentNoteId);
    const nextIdx = (idx + delta + noteOrder.length) % noteOrder.length;
    openModal(noteOrder[nextIdx]);
  }

  document.querySelectorAll("[data-modal]").forEach((btn) => {
    btn.addEventListener("click", () => openModal(btn.getAttribute("data-modal")));
  });

  if (modalClose) modalClose.addEventListener("click", closeModal);
  if (modalPrev) modalPrev.addEventListener("click", () => stepModal(-1));
  if (modalNext) modalNext.addEventListener("click", () => stepModal(1));
  if (modalCopyLink) {
    modalCopyLink.addEventListener("click", async () => {
      if (!currentNoteId) return;
      const url = `${location.origin}${location.pathname}#${currentNoteId}`;
      try {
        await navigator.clipboard.writeText(url);
        showToast("copied monograph link ✓");
      } catch (_) {
        showToast(url);
      }
    });
  }

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
  }

  // Deep-link hash support on load
  const initialHash = location.hash.slice(1);
  if (initialHash && notes[initialHash]) {
    openModal(initialHash, false);
  }

  // Command Palette
  const palette = document.getElementById("cmdPalette");
  const paletteOpenBtn = document.getElementById("paletteOpen");
  const paletteInput = document.getElementById("paletteInput");
  const paletteResults = document.getElementById("paletteResults");

  const paletteItems = [
    ...noteOrder.map((id) => ({
      label: notes[id].title,
      kind: notes[id].category.split("·")[0].trim(),
      run: () => openModal(id)
    })),
    { label: "toggle theme (suede / paper)", kind: "command", run: toggleTheme },
    { label: "copy email (Gouravroy27062005@gmail.com)", kind: "command", run: () => copyEmailBtn && copyEmailBtn.click() },
    { label: "open github (@gouravroy27)", kind: "link", run: () => window.open("https://github.com/gouravroy27", "_blank", "noopener") }
  ];

  let selectedIdx = 0;
  let filteredPalette = paletteItems;

  function renderPalette(query = "") {
    if (!paletteResults) return;
    const q = query.trim().toLowerCase();
    filteredPalette = q
      ? paletteItems.filter((it) => it.label.toLowerCase().includes(q) || it.kind.toLowerCase().includes(q))
      : paletteItems;
    selectedIdx = 0;

    paletteResults.innerHTML = "";
    if (filteredPalette.length === 0) {
      const li = document.createElement("li");
      li.className = "palette-item";
      li.textContent = "no matching entries";
      paletteResults.appendChild(li);
      return;
    }

    filteredPalette.forEach((it, idx) => {
      const li = document.createElement("li");
      li.className = "palette-item" + (idx === selectedIdx ? " is-selected" : "");
      li.setAttribute("role", "option");
      li.innerHTML = `<span>${it.label}</span><span class="palette-item-kind">${it.kind}</span>`;
      li.addEventListener("click", () => {
        closePalette();
        it.run();
      });
      paletteResults.appendChild(li);
    });
  }

  function openPalette() {
    if (!palette) return;
    palette.classList.add("active");
    palette.setAttribute("aria-hidden", "false");
    renderPalette("");
    if (paletteInput) {
      paletteInput.value = "";
      setTimeout(() => paletteInput.focus(), 20);
    }
  }

  function closePalette() {
    if (!palette) return;
    palette.classList.remove("active");
    palette.setAttribute("aria-hidden", "true");
  }

  if (paletteOpenBtn) paletteOpenBtn.addEventListener("click", openPalette);
  if (palette) {
    palette.addEventListener("click", (e) => {
      if (e.target === palette) closePalette();
    });
  }
  if (paletteInput) {
    paletteInput.addEventListener("input", (e) => renderPalette(e.target.value));
    paletteInput.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (filteredPalette.length) {
          selectedIdx = (selectedIdx + 1) % filteredPalette.length;
          updatePaletteSelection();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (filteredPalette.length) {
          selectedIdx = (selectedIdx - 1 + filteredPalette.length) % filteredPalette.length;
          updatePaletteSelection();
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        const item = filteredPalette[selectedIdx];
        if (item) {
          closePalette();
          item.run();
        }
      }
    });
  }

  function updatePaletteSelection() {
    if (!paletteResults) return;
    Array.from(paletteResults.children).forEach((li, idx) => {
      li.classList.toggle("is-selected", idx === selectedIdx);
      if (idx === selectedIdx) li.scrollIntoView({ block: "nearest" });
    });
  }

  // Global keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    const inInput = e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA";

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (palette && palette.classList.contains("active")) closePalette();
      else openPalette();
      return;
    }

    if (e.key === "Escape") {
      if (palette && palette.classList.contains("active")) closePalette();
      else if (modal && modal.classList.contains("active")) closeModal();
      return;
    }

    if (inInput) return;

    if (modal && modal.classList.contains("active")) {
      if (e.key === "ArrowLeft") { e.preventDefault(); stepModal(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); stepModal(1); }
      return;
    }

    if (e.key === "/") {
      e.preventDefault();
      openPalette();
    } else if (e.key === "t" || e.key === "T") {
      toggleTheme();
    }
  });
})();
