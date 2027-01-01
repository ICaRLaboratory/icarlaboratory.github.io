/* ===============================================================
   ICaR Lab — shared behaviour and page renderers.
   Loaded on every page after the data/*.js files.
   Each render function no-ops unless its container is present,
   so one file serves all five pages.
   =============================================================== */

/* ---------- tiny helpers ---------- */

const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );

/* "Jin Woong Lee" -> "JL" */
const initials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .join("")
    .toUpperCase();

/* text bound through data-site="field" */
/* ---------- language ----------
   Descriptive prose and Contact/Members profile fields are translated.
   Shared navigation, technical terms, keywords and the hero figure stay
   English on both sides, so the page is mixed-language in Korean mode.
   The <html lang> follows the selected language: machine translators and
   search engines take the document declaration at face value, and a fixed
   "en" over mostly-Korean text made them mis-detect the source language.
   Korean runs still carry their own lang="ko" for mid-page voice switching;
   the English that remains in Korean mode is read by the Korean voice,
   which is the normal behaviour on Korean sites. */

const LANG_KEY = "icar-lang";
/* Korean is the default: the lab and most of its visitors are Korean, so
   English is the deliberate switch, not the other way round. */
let LANG = "ko";

function initLang() {
  const forced = new URLSearchParams(location.search).get("lang");
  let saved = null;
  try { saved = localStorage.getItem(LANG_KEY); } catch (e) { /* private mode */ }
  /* Explicit URLs win and carry their preference to unqualified pages. */
  if (forced === "ko" || forced === "en") {
    LANG = forced;
    try { localStorage.setItem(LANG_KEY, forced); } catch (e) { /* private mode */ }
  } else if (saved === "ko" || saved === "en") LANG = saved;
  document.documentElement.lang = LANG;
}

/* renderNav() runs from the page body before boot(), so the language has
   to be settled while this file loads, not on boot. */
initLang();

/* A { en, ko } pair follows the toggle; a plain string is shown as-is. */
const t = (v) =>
  v && typeof v === "object" && !Array.isArray(v) ? v[LANG] ?? v.en ?? "" : v;

/* True when the value actually differs by language, so only real
   translations get lang="ko" — not the strings shared by both. */
const isPair = (v) => !!v && typeof v === "object" && !Array.isArray(v);

function setProse(el, v) {
  el.textContent = t(v);
  if (LANG === "ko" && isPair(v) && v.ko) el.setAttribute("lang", "ko");
  else el.removeAttribute("lang");
}

function setLang(next) {
  if (next !== "ko" && next !== "en") return;
  const changed = next !== LANG;
  LANG = next;
  try { localStorage.setItem(LANG_KEY, next); } catch (e) { /* ignore */ }
  const url = new URL(location.href);
  url.searchParams.set("lang", next);
  history.replaceState(history.state, "", url);
  if (changed) applyLang();
}

/* Same-document history applies language on every page, independently of
   page-specific filters. Never rewrite the restored URL or redraw unchanged
   prose regions, which may contain keyboard focus. */
window.addEventListener("popstate", () => {
  const previous = LANG;
  initLang();
  if (LANG !== previous) applyLang();
});

/* Re-renders only what the toggle touches, so nothing that holds an
   event listener (the nav, the lightbox) is rebuilt. */
function applyLang() {
  document.documentElement.lang = LANG;
  fillFields();
  renderRecruiting();
  renderNews();
  ["#areas", "#areas-full"].forEach((sel) => {
    const host = $(sel);
    if (!host) return;
    host.innerHTML = SITE.areas.map(areaCard).join("");
    /* They were already on screen, so skip the entrance animation. */
    $$("[data-reveal]", host).forEach((el) => el.classList.add("is-in"));
  });
  if ($("#projects")) {
    renderProjects();
    /* Same as the area cards: already on screen, so no entrance animation. */
    $$("[data-reveal]", $("#projects")).forEach((el) => el.classList.add("is-in"));
  }
  /* The simulator's tab labels and notes live in assets/sim.js, which loads
     after this file and only on the research page. */
  document.dispatchEvent(new CustomEvent("icar:lang"));
  $$("[data-lang]").forEach((b) => {
    const on = b.dataset.lang === LANG;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  });
}

/* Bind translated leaf text in place: links, focus and reveal nodes survive. */
function localized(value) {
  if (!isPair(value)) return esc(value);
  return `<span data-en="${esc(value.en)}" data-ko="${esc(value.ko || value.en)}"${LANG === "ko" && value.ko ? ' lang="ko"' : ""}>${esc(t(value))}</span>`;
}

function localizedLabel(en, ko) {
  return `aria-label="${esc(t({ en, ko }))}" data-label-en="${esc(en)}" data-label-ko="${esc(ko)}"`;
}

function fillFields(root = document) {
  $$("[data-label-en][data-label-ko]", root).forEach(el => {
    el.setAttribute("aria-label", LANG === "ko" ? el.dataset.labelKo : el.dataset.labelEn);
  });
  $$("[data-alt-en][data-alt-ko]", root).forEach(el => {
    el.alt = LANG === "ko" ? el.dataset.altKo : el.dataset.altEn;
    if (el.parentElement.matches(".shot")) el.parentElement.dataset.alt = el.alt;
  });
  $$("[data-en][data-ko]", root).forEach(el => setProse(el, { en: el.dataset.en, ko: el.dataset.ko }));
  const map = {
    tagline: SITE.tagline,
    intro: SITE.intro,
    labName: SITE.labName,
    contactLabName: { en: SITE.labName, ko: "지능제어 및 로보틱스 연구실" },
    labShort: SITE.labShort,
    department: SITE.department,
    university: SITE.university,
    since: String(SITE.since),
    email: SITE.contact.email,
    studentOffice: SITE.contact.studentOffice,
    office: SITE.contact.office,
    facultyOffice: { en: `Faculty office · ${SITE.contact.office.en}`, ko: `교수 연구실 · ${SITE.contact.office.ko}` },
    address: SITE.contact.address,
    mapUrl: SITE.contact.mapUrl,
    homeNote: SITE.homeNote,
    researchLede: SITE.researchLede,
    notFound: SITE.notFound,
  };
  $$("[data-site]", root).forEach((el) => {
    const v = map[el.dataset.site];
    if (v != null) setProse(el, v);
  });
}

/* ---------- nav + footer ---------- */

const NAV_ITEMS = [
  { href: "index.html",        label: "Home" },
  { href: "research.html",     label: "Research" },
  { href: "members.html",      label: "Members" },
  { href: "publications.html", label: "Publications" },
  { href: "lecture.html",      label: "Teaching" },
  { href: "gallery.html",      label: "Gallery" },
  { href: "contact.html",      label: "Contact" },
];

const ICON = {
  menu:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
};

let navScrollBound = false;

function renderNav(current) {
  const host = $("#nav");
  if (!host || host.dataset.done) return;
  host.dataset.done = "1";

  const links = NAV_ITEMS.map(
    (i) => `<a href="${i.href}"${i.href === current ? ' aria-current="page"' : ""}>${i.label}</a>`
  ).join("");

  host.innerHTML = `
    <nav class="nav invert" id="navbar">
      <div class="wrap nav__inner">
        <a class="brand" href="index.html">
          <span class="brand__mark"><img src="assets/img/logo.png" alt=""></span>
          <span class="brand__text">
            <span class="brand__name">${esc(SITE.labShort)} Lab</span>
            <span class="brand__sub">${esc(SITE.university)}</span>
          </span>
        </a>
        <div class="nav__links" id="navlinks">${links}</div>
        <div class="lang" role="group" aria-label="Description language">
          <button type="button" data-lang="ko" class="${LANG === "ko" ? "on" : ""}"
                  aria-pressed="${LANG === "ko"}" lang="ko">한국어</button>
          <button type="button" data-lang="en" class="${LANG === "en" ? "on" : ""}"
                  aria-pressed="${LANG === "en"}">EN</button>
        </div>
        <button class="icon-btn nav__toggle" id="menuBtn" type="button"
                aria-label="Menu" aria-expanded="false" aria-controls="navlinks">${ICON.menu}</button>
      </div>
    </nav>`;

  $(".lang", host).addEventListener("click", (e) => {
    const b = e.target.closest("button[data-lang]");
    if (b) setLang(b.dataset.lang);
  });

  const menuBtn = $("#menuBtn");
  const navlinks = $("#navlinks");
  const mobileNav = window.matchMedia("(max-width: 920px)");
  const setMenuOpen = (open) => {
    const collapsed = mobileNav.matches && !open;
    /* Move focus before inert hides the links, including at a breakpoint. */
    if (collapsed && navlinks.contains(document.activeElement)) menuBtn.focus();
    navlinks.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    navlinks.toggleAttribute("inert", collapsed);
  };
  const syncMenuLayout = () => {
    setMenuOpen(false);
    // Keep native focus order aligned with the mobile dropdown.
    const focused = document.activeElement;
    if (mobileNav.matches) menuBtn.after(navlinks);
    else $(".lang", host).before(navlinks);
    if (navlinks.contains(focused)) focused.focus({ preventScroll: true });
  };
  syncMenuLayout();
  menuBtn.addEventListener("click", (e) => {
    const open = !navlinks.classList.contains("is-open");
    setMenuOpen(open);
    if (open && mobileNav.matches && e.detail === 0) $("a", navlinks)?.focus();
  });
  navlinks.addEventListener("click", (e) => {
    if (e.target.closest("a")) setMenuOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || document.querySelector("dialog:modal")) return;
    if (e.key === "Escape" && navlinks.classList.contains("is-open")) {
      setMenuOpen(false);
      menuBtn.focus();
    }
  });
  mobileNav.addEventListener("change", syncMenuLayout);

  if (!navScrollBound) {
    navScrollBound = true;
    const onScroll = () => {
      const bar = $("#navbar");
      if (bar) bar.classList.toggle("is-stuck", window.scrollY > 8);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }
}

function renderFooter() {
  const host = $("#footer");
  if (!host) return;
  const c = SITE.contact;

  host.innerHTML = `
    <footer class="footer invert">
      <div class="wrap footer__grid">
        <div>
          <div class="brand" style="margin-bottom:1rem">
            <span class="brand__mark"><img src="assets/img/logo.png" alt=""></span>
            <span class="brand__text">
              <span class="brand__name">${esc(SITE.labShort)} Lab</span>
              <span class="brand__sub">Est. ${SITE.since}</span>
            </span>
          </div>
          <p class="muted" style="font-size:.88rem;max-width:34ch;margin:0">${
            esc(SITE.labName)}, ${esc(SITE.department.en)}, ${esc(SITE.university)}.</p>

        </div>
        <div>
          <h2>Navigate</h2>
          <ul>${NAV_ITEMS.map((i) => `<li><a href="${i.href}">${i.label}</a></li>`).join("")}</ul>
        </div>
        <div>
          <h2>Find us</h2>
          <ul>
            <li>ICaR lab: ${esc(c.studentOffice.en)}</li>
            <li>Office: ${esc(c.office.en)}</li>
            <li>${esc(c.address.en)}</li>
            <li>${esc(c.email)}</li>
            <li><a href="${esc(c.mapUrl)}" target="_blank" rel="noopener">Open in Maps <span aria-hidden="true">↗</span></a></li>
          </ul>
        </div>
      </div>
      <div class="wrap footer__bottom">
        <span>&copy; ${new Date().getFullYear()} ${esc(SITE.labShort)} Lab &middot; ${esc(SITE.university)}</span>
        <span lang="ko">${esc(c.address.ko)}</span>
      </div>
    </footer>`;
}

/* ---------- scroll reveal + counters ---------- */

let revealObserver = null;

function initReveal() {
  const targets = $$("[data-reveal]:not(.is-in)");
  if (!targets.length) return;

  if (typeof IntersectionObserver !== "function") {
    targets.forEach((t) => t.classList.add("is-in"));
    return;
  }
  if (!revealObserver) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          revealObserver.unobserve(entry.target);
          if (entry.target.dataset.count) countUp(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
  }
  /* Keep static content visible until its reveal observer is ready. */
  document.documentElement.classList.add("reveal-ready");
  targets.forEach((t) => revealObserver.observe(t));

  /* If the observer never fires -- an odd embedding, a stalled frame -- the
     copy would sit at opacity 0 forever. Reveal everything after a beat. */
  clearTimeout(initReveal._safety);
  initReveal._safety = setTimeout(() => {
    $$("[data-reveal]:not(.is-in)").forEach((el) => {
      el.classList.add("is-in");
      if (el.dataset.count) countUp(el);
    });
  }, 2500);
}

function countUp(el) {
  const target = Number(el.dataset.count);
  const node = $(".stat__num", el) || el;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    node.textContent = target;
    return;
  }
  const dur = 1100;
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    node.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ---------- publications ---------- */

/* the lab head, with the corresponding-author asterisk when the paper carries one */
const markAuthor = (authors) =>
  esc(authors).replace(/S\. Y\. Lee(\*?)/g, "<b>S. Y. Lee$1</b>");

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
                 jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/* `detail` carries the month for most entries ("Jul. 2026"); a few journals
   print only a year, and those sort to the back of their year. */
const pubMonth = (p) => {
  const m = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.exec(p.detail || "");
  return m ? MONTHS[m[1].toLowerCase()] : 0;
};

const byDate = (a, b) => b.year - a.year || pubMonth(b) - pubMonth(a);

const groupByYear = (papers) => {
  const map = new Map();
  [...papers].sort(byDate).forEach((p) => {
    if (!map.has(p.year)) map.set(p.year, []);
    map.get(p.year).push(p);
  });
  return [...map.entries()].sort((a, b) => b[0] - a[0]);
};

function pubRow(p, i) {
  const href = p.doi ? `https://doi.org/${esc(p.doi)}` : "";
  const title = href
    ? `<a class="pub__link" href="${href}" target="_blank" rel="noopener">${esc(p.title)}</a>`
    : esc(p.title);
  const doi = p.doi
    ? ` &middot; <a class="pub__doi" href="${href}" target="_blank" rel="noopener">doi:${esc(p.doi)}</a>`
    : "";

  return `
    <li class="pub" data-reveal style="--d:${Math.min(i, 6) * 45}ms">
      <div class="pub__title">${title}</div>
      <div class="pub__authors">${markAuthor(p.authors)}</div>
      <div class="pub__venue"><em>${esc(p.venue)}</em> &middot; ${esc(p.detail)}${doi}</div>
    </li>`;
}

/* A publication row, for a caption whose job is to name a paper. Looked up
   by DOI so the wording stays in data/publications.js. */
function pubRef(doi) {
  const key = String(doi).toLowerCase();
  const every = [
    ...(typeof JOURNAL_PAPERS === "undefined" ? [] : JOURNAL_PAPERS),
    ...(typeof CONFERENCE_PAPERS === "undefined" ? [] : CONFERENCE_PAPERS),
  ];
  const p = every.find((x) => String(x.doi || "").toLowerCase() === key);
  const href = `https://doi.org/${esc(doi)}`;
  const link = `<a class="pub__doi" href="${href}" target="_blank" rel="noopener">doi:${esc(doi)}</a>`;
  /* a DOI the list does not carry still gets its link */
  if (!p) return `<span class="pub__venue">${link}</span>`;

  return `
      <span class="pub__title"><a class="pub__link" href="${href}" target="_blank" rel="noopener">${esc(p.title)}</a></span>
      <span class="pub__authors">${markAuthor(p.authors)}</span>
      <span class="pub__venue"><em>${esc(p.venue)}</em> &middot; ${esc(p.detail)} &middot; ${link}</span>`;
}

/* Mark literal matches in text nodes only, preserving links and author markup. */
function highlightPublicationMatches(host, tokens) {
  if (!tokens.length) return;
  const pattern = [...new Set(tokens)].sort((a, b) => b.length - a.length)
    .map(token => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const matches = new RegExp(pattern, "gi");
  $$(".pub__title, .pub__authors, .pub__venue em, .pub__doi", host).forEach(field => {
    const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const ranges = [...field.textContent.matchAll(matches)].map(match => [match.index, match.index + match[0].length]);
    let offset = 0;
    nodes.forEach(node => {
      const text = node.nodeValue;
      const start = offset;
      offset += text.length;
      const fragment = document.createDocumentFragment();
      let end = 0;
      for (const [from, to] of ranges) {
        const left = Math.max(from, start) - start;
        const right = Math.min(to, offset) - start;
        if (left >= right) continue;
        fragment.append(text.slice(end, left));
        const mark = document.createElement("mark");
        mark.className = "publication-match";
        mark.textContent = text.slice(left, right);
        fragment.append(mark);
        end = right;
      }
      if (!end) return;
      fragment.append(text.slice(end));
      node.replaceWith(fragment);
    });
  });
}

function renderPublications() {
  const host = $("#publist");
  if (!host) return;

  const every = [...JOURNAL_PAPERS, ...CONFERENCE_PAPERS];
  const people = [{ ...ADVISOR, byline: "S. Y. Lee" }, ...GRAD_STUDENTS, ...UNDERGRAD_STUDENTS, ...ALUMNI];
  const aliases = people.filter(person => person.byline).flatMap(({ nameEn, nameKo, byline, searchAliases = [] }) =>
    [nameEn, nameKo, byline, ...searchAliases].filter(Boolean).map(name => ({ parts: name.toLowerCase().split(/\s+/), byline })))
    .sort((a, b) => b.parts.length - a.parts.length);
  const authors = new Map(every.map(p => [p, p.authors.split(/, (?:and )?| and /).map(name => name.replace(/\*$/, ""))]));
  /* Journal and Conference split by type; Domestic is a cross-cutting view of
     the Korean-venue papers, which also appear under their own type. */
  const sets = {
    journal: JOURNAL_PAPERS,
    conference: CONFERENCE_PAPERS,
    domestic: every.filter((p) => p.domestic),
    all: every,
  };

  let type = "all";
  let explicitType = false;
  const search = $("#pubsearch");
  const yearSelect = $("#pubyear");
  const years = [...new Set(every.map((p) => String(p.year)))].sort((a, b) => b - a);
  years.forEach((year) => yearSelect.add(new Option(year, year)));
  let firstDraw = true;
  const updatePrintSummary = () => {
    const label = { all: "All", journal: "Journal", conference: "Conference", domestic: "Domestic" }[type];
    setProse($("#pubprint-summary"), {
      en: `Search: ${search.value.trim() || "None"} · Filter: ${label} · Year: ${yearSelect.value || "All years"}`,
      ko: `검색어: ${search.value.trim() || "없음"} · 필터: ${label} · 연도: ${yearSelect.value || "전체"}`,
    });
  };
  const draw = () => {
    const query = search.value.toLowerCase().replace(/(^|\s)doi:\s*(?=10\.)/g, "$1");
    const words = (query.match(/\S+/g) || []).map(token =>
      token.replace(/^https?:\/\/(?:dx\.)?doi\.org\/(?=10\.)/, ""));
    const tokens = [];
    const bylines = new Set();
    for (let i = 0; i < words.length;) {
      const alias = aliases.find(({ parts }) => parts.every((part, j) => part === words[i + j]));
      if (alias) {
        bylines.add(alias.byline);
        i += alias.parts.length;
      } else {
        const word = words[i++];
        tokens.push(word === "hinf" || word === "h-infinity" ? "h∞" : word);
      }
    }
    const requiredAuthors = [...bylines];
    const papers = sets[type].filter((p) => {
      const text = [p.title, p.authors, p.venue, p.doi || ""].join(" ").toLowerCase();
      return (!yearSelect.value || String(p.year) === yearSelect.value) &&
        requiredAuthors.every(name => authors.get(p).includes(name)) &&
        tokens.every((token) => text.includes(token));
    });
    $("#pubresults").textContent = `${papers.length} ${papers.length === 1 ? "publication" : "publications"}`;
    $("#pubempty").hidden = papers.length !== 0;
    $$(".chip", $("#pubfilters")).forEach((c) => {
      c.classList.toggle("is-active", c.dataset.set === type);
      c.setAttribute("aria-pressed", String(c.dataset.set === type));
    });
    host.innerHTML = groupByYear(papers)
      .map(([year, papers]) => `
        <section class="year-group">
          <h2 class="year-label">${year}</h2>
          <ol class="pub-list">${papers.map(pubRow).join("")}</ol>
        </section>`)
      .join("");
    highlightPublicationMatches(host, [...tokens, ...requiredAuthors]);
    if (firstDraw) initReveal();
    else $$("[data-reveal]", host).forEach(el => el.removeAttribute("data-reveal"));
    firstDraw = false;
    updatePrintSummary();
  };

  /* All is the default with or without a query. A chosen type remains
     explicit. Clearing a query keeps that type; Reset restores All.
     Only q/year/type belong to us. */
  let editingSearch = false;
  const readURL = () => {
    const params = new URL(location.href).searchParams;
    search.value = params.get("q") || "";
    explicitType = Object.hasOwn(sets, params.get("type"));
    type = explicitType ? params.get("type") : "all";
    yearSelect.value = years.includes(params.get("year")) ? params.get("year") : "";
    editingSearch = false;
    draw();
  };
  const saveURL = (replace = false) => {
    const url = new URL(location.href);
    const values = {
      q: search.value,
      year: yearSelect.value,
      type: explicitType || type !== "all" ? type : "",
    };
    Object.entries(values).forEach(([key, value]) => {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    });
    if (url.href !== location.href) {
      history[replace ? "replaceState" : "pushState"](history.state, "", url);
    }
  };
  const filters = $("#pubfilters");
  if (filters) {
    filters.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn || !Object.hasOwn(sets, btn.dataset.set)) return;
      type = btn.dataset.set;
      explicitType = true;
      editingSearch = false;
      draw();
      saveURL();
    });
  }
  yearSelect.addEventListener("change", () => {
    editingSearch = false;
    draw();
    saveURL();
  });
  $("#pubreset").addEventListener("click", () => {
    type = "all";
    explicitType = false;
    editingSearch = false;
    search.value = "";
    yearSelect.value = "";
    draw();
    saveURL();
  });
  search.addEventListener("input", () => {
    draw();
    /* One history entry per editing session, not per keystroke. */
    saveURL(editingSearch);
    editingSearch = true;
  });
  search.addEventListener("change", () => { editingSearch = false; });
  search.addEventListener("blur", () => { editingSearch = false; });
  window.addEventListener("popstate", readURL);

  const counts = $("#pubcounts");
  if (counts) {
    const dom = every.filter((p) => p.domestic).length;
    counts.textContent =
      `${JOURNAL_PAPERS.length} journal articles · ${CONFERENCE_PAPERS.length} conference papers` +
      (dom ? ` · ${dom} at Korean venues` : "");
  }

  const profiles = $("#profiles");
  if (profiles) {
    const links = [
      ADVISOR.scholar && ["Google Scholar", ADVISOR.scholar],
      ADVISOR.orcid && ["ORCID", `https://orcid.org/${ADVISOR.orcid}`],
    ].filter(Boolean);
    profiles.setAttribute("aria-label", `Profiles for ${ADVISOR.nameEn}`);
    profiles.innerHTML = `
      <div class="publication-profile-heading">
        <strong>Research profiles</strong>
        <span>${esc(ADVISOR.nameEn)}</span>
      </div>
      <div class="publication-profile-links">${links.map(([name, url]) =>
        `<a href="${esc(url)}" target="_blank" rel="noopener">${name}<span aria-hidden="true">↗</span></a>`
      ).join("")}</div>`;
  }

  const updateProse = () => {
    updatePrintSummary();
    setProse($("#pubsearch-hint"), {
      en: "All is the default; select a filter to narrow your search.",
      ko: "기본값은 전체(All)이며, 필터로 검색 범위를 좁힐 수 있습니다.",
    });
    const domesticHint = document.createElement("span");
    domesticHint.id = "pubdomestic-hint";
    setProse(domesticHint, {
      en: "Domestic: Korean journals and conferences.",
      ko: "Domestic: 국내 학술지·학술대회.",
    });
    $("#pubsearch-hint").append(" ", domesticHint);
    setProse($("#pubempty"), {
      en: "No publications match. Try another search or reset the filters.",
      ko: "검색 결과가 없습니다. 검색어를 바꾸거나 필터를 초기화하세요.",
    });
  };
  document.addEventListener("icar:lang", updateProse);
  updateProse();
  readURL();
}

/* ---------- home ---------- */

function areaCard(a, i) {
  const total = SITE.areas.length;
  return `
    <article class="card ${a.image ? "card--media" : ""}" data-reveal style="--d:${i * 90}ms">
      ${a.image ? `<div class="card__media"><img src="${esc(a.image)}" alt="" loading="lazy">
        <button class="card__zoom" type="button" data-src="${esc(a.image)}"
          data-alt="${esc(t(a.label))}" aria-label="Enlarge the ${esc(t(a.label))} figure"></button>
        </div>` : ""}
      <div class="card__index">0${i + 1} / ${total < 10 ? "0" : ""}${total}</div>
      <h3 class="card__title">${esc(t(a.label))}</h3>
      <p${LANG === "ko" && a.blurb.ko ? ' lang="ko"' : ""}>${esc(t(a.blurb))}</p>
      <div class="tags">${a.keywords.map((k) => `<span class="tag">${esc(k)}</span>`).join("")}</div>
    </article>`;
}

/* ---------- news ---------- */

/* Parsed as a local calendar day. new Date("2026-09-15") would be UTC
   midnight, which reads as the previous day west of Greenwich. */
function newsDay(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "").trim());
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  /* Date normalizes impossible days/months instead of rejecting them. */
  return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 &&
    d.getDate() === +m[3] ? d : null;
}

/* Public history has no expiry or item limit. Future/invalid dates are not rendered. */
function publishedNews(now = new Date()) {
  if (typeof NEWS === "undefined") return [];
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return NEWS.map((n) => ({ ...n, day: newsDay(n.date) }))
    .filter((n) => n.day && n.day <= today)
    .sort((a, b) => b.day - a.day);
}

/* Preserve the home's freshness rule; only the archive ignores expiry. */
function currentNews(now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const window = typeof NEWS_WINDOW_DAYS === "number" ? NEWS_WINDOW_DAYS : 14;
  const max = typeof NEWS_MAX_ITEMS === "number" ? NEWS_MAX_ITEMS : 3;
  const posted = publishedNews(now);
  return posted.some((n) => Math.round((today - n.day) / 86400000) < window)
    ? posted.slice(0, max) : [];
}

/* Only Gallery owns photos. News stores stable references, never copies. */
function newsGalleryLink(n) {
  if (!n.gallery || typeof n.gallery.albumId !== "string" || !n.gallery.albumId || typeof GALLERY === "undefined") return null;
  const album = GALLERY.find((a) => a.id === n.gallery.albumId);
  if (!album || !album.photos.length) return null;
  const photoId = n.gallery.photoId;
  if (photoId && !album.photos.some((p) => p.id === photoId)) return null;
  const params = new URLSearchParams({ album: album.id });
  if (photoId) params.set("photo", photoId);
  const year = albumYear(album);
  return {
    href: "gallery.html?" + params + (year ? "#" + year : ""),
    label: { en: "Photos · " + album.photos.length, ko: "사진 " + album.photos.length + "장" },
    gallery: true,
  };
}

const NEWS_MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* The standing recruiting band under the hero. It has no window: unlike
   a news item it stays up until SITE.recruiting.on is turned off. */
function renderRecruiting() {
  const band = $("#recruit");
  if (!band) return;
  const r = SITE.recruiting;
  if (!r || !r.on) { band.hidden = true; return; }
  band.hidden = false;

  const ko = LANG === "ko" && isPair(r.title) && r.title.ko ? ' lang="ko"' : "";
  $("#recruittext", band).innerHTML =
    `<span${ko}>${esc(t(r.title))}</span> <a class="recruit__link" href="contact.html#email">${localized({ en: "Email address", ko: "이메일 주소 보기" })}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>`;
}

/* Arrows describe the destination, not whether a new tab opens. */
function newsLinkArrow(href) {
  try {
    return new URL(href, location.href).origin === location.origin ? "→" : "↗";
  } catch {
    return "";
  }
}

function newsItemMarkup(n, archive = false) {
  const label = archive ? localized(n.title) : esc(t(n.title));
  const ko = LANG === "ko" && n.title && n.title.ko ? ' lang="ko"' : "";
  const body = n.href ? '<a class="news__link" href="' + esc(n.href) + '">' + label + '</a>' : label;
  const links = [...(n.links || [])];
  const gallery = newsGalleryLink(n);
  if (gallery && !links.some((link) => link.href === gallery.href)) links.push(gallery);
  const actions = links.map((link) => {
    const arrow = newsLinkArrow(link.href);
    return '<a class="news__link"' +
      (link.gallery ? ' data-news-gallery' : '') + ' href="' + esc(link.href) + '">' +
      (archive ? localized(link.label) : esc(t(link.label))) +
      (arrow ? '<span class="news__arrow" aria-hidden="true">' + arrow + '</span>' : '') + '</a>';
  }).join("");
  const stamp = archive ? n.date : NEWS_MONTH[n.day.getMonth()] + " " + n.day.getDate();
  return '<li class="news__item' + (archive ? ' news-archive__item' : '') + '" tabindex="-1">' +
    '<time class="news__date" datetime="' + esc(n.date) + '">' + esc(stamp) + '</time>' +
    '<span class="news__text"' + (archive ? '' : ko) + '>' + body +
    (actions ? '<span class="news__links">' + actions + '</span>' : '') + '</span></li>';
}

function renderNews() {
  const band = $("#news");
  if (!band) return;
  /* Keep the archive entrance even when the home list has expired. */
  band.hidden = !publishedNews().length;
  const items = currentNews();
  const list = $("#newslist", band);
  list.hidden = !items.length;
  list.innerHTML = items.map((n) => newsItemMarkup(n)).join("");
}

function renderHome() {
  const areasHost = $("#areas");
  if (areasHost) {
    areasHost.innerHTML = SITE.areas.map(areaCard).join("");
    wireLightbox(areasHost, ".card__zoom");
  }

  const statsHost = $("#stats");
  if (statsHost) {
    const people = 1 + GRAD_STUDENTS.length + UNDERGRAD_STUDENTS.length;
    const items = [
      { n: JOURNAL_PAPERS.length,    label: "Journal articles" },
      { n: CONFERENCE_PAPERS.length, label: "Conference papers" },
      { n: PROJECTS.length,          label: "Funded projects" },
      { n: people,                   label: "Lab members" },
    ];
    statsHost.innerHTML = items.map((s, i) => `
      <div class="stat" data-reveal data-count="${s.n}" style="--d:${i * 80}ms">
        <div class="stat__num">0</div>
        <div class="stat__label">${s.label}</div>
      </div>`).join("");
  }

  const recentHost = $("#recent");
  if (recentHost) {
    recentHost.innerHTML = '<ol class="pub-list">' +
      [...JOURNAL_PAPERS, ...CONFERENCE_PAPERS].sort(byDate).slice(0, 5).map(pubRow).join("") +
      "</ol>";
  }
}

/* ---------- research ---------- */

function renderResearch() {
  const host = $("#areas-full");
  if (host) {
    host.innerHTML = SITE.areas.map(areaCard).join("");
    wireLightbox(host, ".card__zoom");
  }

  renderProjects();
}

/* Separate from renderResearch() so the language toggle can rebuild the
   project list without touching the area cards or the lightbox wiring. */
function renderProjects() {
  const projectHost = $("#projects");
  if (!projectHost) return;

  /* A project reads in one language at a time -- the Korean names are the
     official ones, so in Korean mode they stand alone rather than sitting
     under an English translation. */
  const ko = LANG === "ko" ? ' lang="ko"' : "";

  const row = (p, i) => `
    <div class="project" data-reveal style="--d:${i * 60}ms">
      <div>
        <div class="project__title"${ko}>${esc(t(p.title))}</div>
        <div class="project__meta">
          <span${ko}>${esc(t(p.agency))}</span>
          <span${ko}>${esc(t(p.role))}</span>
          <span>${esc(p.period)}</span>
        </div>
      </div>
      <span class="pill ${p.status === "ongoing" ? "pill--live" : ""}">${p.status}</span>
    </div>`;

  const ongoing = PROJECTS.filter((p) => p.status === "ongoing");
  const done = PROJECTS.filter((p) => p.status !== "ongoing");

  projectHost.innerHTML = `
    <h3 class="eyebrow" style="margin-top:0">Ongoing</h3>
    ${ongoing.map(row).join("")}
    <h3 class="eyebrow" style="margin-top:3rem">Completed</h3>
    ${done.map(row).join("")}`;
}

/* ---------- members ---------- */

function personAlt(p) {
  return `alt="${esc(LANG === "ko" ? p.nameKo || p.nameEn : p.nameEn)}" data-alt-en="${esc(p.nameEn)}" data-alt-ko="${esc(p.nameKo || p.nameEn)}"`;
}

/* CV control: `cvPdf` (repo PDF, document icon) beats `cvUrl` (external page, ↗);
   neither supplied renders the disabled placeholder. The mark sits centered in a
   rounded end-cap square (full control height, right edge); the CV label centers
   in the remaining width. sr-only text carries its own data-en/data-ko binding:
   a nested localized() span is not width-clipped by the 1px sr-only box and can
   overflow the card at enlarged fonts. */
function cvSrOnly(value) {
  return `<span class="sr-only" data-en="${esc(value.en)}" data-ko="${esc(value.ko)}"${LANG === "ko" ? ' lang="ko"' : ""}>${esc(t(value))}</span>`;
}

function cvControl(p) {
  if (p.cvPdf) {
    return `<a class="person__cv" href="${esc(p.cvPdf)}" target="_blank" rel="noopener">CV<span class="person__cv-endcap" aria-hidden="true"><svg class="person__cv-icon" viewBox="0 0 24 24"><path d="M13.5 3H7a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M13.5 3v5h5"/></svg></span>${cvSrOnly({ en: " (PDF)", ko: " (PDF 파일)" })}</a>`;
  }
  if (p.cvUrl) {
    return `<a class="person__cv" href="${esc(p.cvUrl)}" target="_blank" rel="noopener">CV<span class="person__cv-endcap person__cv-mark" aria-hidden="true">↗</span>${cvSrOnly({ en: " (external page)", ko: " (외부 페이지)" })}</a>`;
  }
  // Same anatomy as the enabled links, grayed by the disabled palette. The
  // placeholder mark is ↗: student/alumni CVs are external pages (the hosted
  // PDF exists only on the advisor card), so that is the form a future link
  // will take.
  return `<button class="person__cv" type="button" disabled>CV<span class="person__cv-endcap person__cv-mark" aria-hidden="true">↗</span>${cvSrOnly({ en: " unavailable", ko: " 미등록" })}</button>`;
}

function alumniAffiliation(p) {
  const label = localized(p.now || "");
  if (!p.now || !p.nowUrl?.startsWith("https://")) return label;
  return `<a href="${esc(p.nowUrl)}" target="_blank" rel="noopener">${label}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></a>`;
}

function personCard(p, i, opts = {}) {
  const avatar = p.photo
    ? `<img src="${esc(p.photo)}" ${personAlt(p)} loading="lazy">`
    : esc(initials(p.nameEn));

  const degree = localized(p.degree);
  const role = opts.alumni && p.graduated
    ? `<span>${degree} <time datetime="${esc(p.graduated.replace(".", "-"))}">(${esc(p.graduated.slice(0, 4))})</time></span>`
    : degree;
  const detail = opts.alumni
    ? `<div class="person__affiliation">${alumniAffiliation(p)}</div>`
    : p.email ? `<div class="person__meta faint">${esc(p.email)}</div>` : "";

  const profiles = [
    p.scholar !== undefined && ["Google Scholar", p.scholar],
    p.orcid && ["ORCID", `https://orcid.org/${esc(p.orcid)}`],
  ].filter(Boolean);

  return `
    <div class="person" data-reveal style="--d:${i * 60}ms">
      <div class="person__media">
        <div class="avatar">${avatar}</div>
        ${cvControl(p)}
      </div>
      <div>
        <div class="person__heading">
          <div class="person__name">${localized({ en: p.nameEn, ko: p.nameKo || p.nameEn })}</div>
          ${p.role ? `<span class="badge">${localized(p.role)}</span>` : ""}
        </div>
        <div class="person__role">${role}</div>
        <div class="person__meta"><span>${(p.interests || []).map(esc).join(" &middot; ")}</span></div>
        ${detail}
        ${profiles.length ? `<div class="person__links">${profiles
          .map(([n, u]) => u
            ? `<a href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`
            : `<span class="faint">${n}</span>`)
          .join("")}</div>` : ""}
      </div>
    </div>`;
}

function openPositionCard(level, i) {
  return `
    <div class="person person--opening" data-reveal style="--d:${i * 60}ms">
      <div class="avatar" aria-hidden="true">+</div>
      <div>
        <div class="person__name" lang="en">Open position</div>
        <div class="person__role">${localized(level)}</div>
        <div class="person__meta">${localized({ en: "Contact us to discuss research opportunities.", ko: "연구 참여 및 진학 문의를 기다립니다." })}</div>
        <div class="person__links"><a href="contact.html#email">${localized({ en: "Contact us", ko: "지원 문의" })}</a></div>
      </div>
    </div>`;
}

function syncMemberCardHeights() {
  const cards = [...document.querySelectorAll('#grad > .person, #undergrad > .person, #alumni > .person')];
  if (!cards.length) return;
  const host = $('#main');
  // Measure the text, not the equalized rows, so they shrink when wrapping changes.
  const names = $$('#alumni .person__name > span');
  const roles = $$('#alumni .person__role > span');
  const interests = $$('#alumni .person__meta > span');
  const tallest = nodes => Math.max(0, ...nodes.map(node => node.getBoundingClientRect().height));
  const sync = () => {
    const nameHeight = tallest(names);
    const roleHeight = tallest(roles);
    const interestHeight = tallest(interests);
    host.style.setProperty('--alumni-name-height', `${nameHeight}px`);
    host.style.setProperty('--alumni-role-height', `${roleHeight}px`);
    host.style.setProperty('--alumni-interest-height', `${interestHeight}px`);
    const height = Math.ceil(Math.max(...cards.map(card => {
      const style = getComputedStyle(card);
      const content = Math.max(...[...card.children].map(child => child.getBoundingClientRect().height));
      return content + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
        + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    })));
    host.style.setProperty('--member-card-height', `${height}px`);
  };
  // Row changes can resize the observed card content; write outside the observer callback.
  const observer = new ResizeObserver(() => requestAnimationFrame(sync));
  [...names, ...roles, ...interests].forEach(node => observer.observe(node));
  cards.forEach(card => [...card.children].forEach(child => observer.observe(child)));
  sync();
}

function renderMembers() {
  const advHost = $("#advisor");
  if (advHost) {
    const a = ADVISOR;
    const timeline = (list, allPast) => list.map((c, i) => `
      <div class="tl-item ${allPast || i > 0 ? "tl-item--past" : ""}">
        <div class="tl-period">${localized(c.period)}</div>
        <div class="tl-role">${localized(c.role || c.degree)}</div>
        <div class="tl-org">${localized(c.org)}</div>
        ${c.dept ? `<div class="tl-note">${localized(c.dept)}</div>` : ""}
        ${c.note ? `<div class="tl-note">${localized(c.note)}</div>` : ""}
      </div>`).join("");

    advHost.innerHTML = `
      <div data-reveal>
        <div class="portrait">
          ${a.photo
            ? `<img src="${esc(a.photo)}" ${personAlt(a)}>`
            : `<span class="portrait__initials">${esc(initials(a.nameEn))}</span>`}
        </div>
        ${a.cvPdf ? cvControl(a) : ""}
        <dl class="contact-list">
          <div class="contact-row"><dt>${localized({ en: "Email", ko: "이메일" })}</dt><dd>${esc(a.email)}</dd></div>
          <div class="contact-row"><dt>${localized({ en: "Office", ko: "교수 연구실" })}</dt><dd>${localized(a.office)}</dd></div>
          <div class="contact-row"><dt>ORCID</dt><dd><a href="https://orcid.org/${esc(a.orcid)}" target="_blank" rel="noopener">${esc(a.orcid)}</a></dd></div>
          ${a.scholar ? `<div class="contact-row"><dt>Scholar</dt><dd><a href="${esc(a.scholar)}" target="_blank" rel="noopener">Google Scholar</a></dd></div>` : ""}
        </dl>
      </div>
      <div data-reveal style="--d:120ms">
        <h2 class="h2">${localized({ en: a.nameEn, ko: a.nameKo || a.nameEn })}</h2>
        <p class="lede" style="margin-top:.75rem">${localized(a.title)}, ${localized(a.affiliation)}</p>
        <div class="tags" style="margin-top:1.5rem">
          ${a.interests.map((k) => `<span class="tag">${esc(k)}</span>`).join("")}
        </div>
        <h3 class="eyebrow" style="margin-top:3rem">${localized({ en: "Appointments", ko: "경력" })}</h3>
        <div class="timeline">${timeline(a.career, false)}</div>
        <h3 class="eyebrow" style="margin-top:3rem">${localized({ en: "Education", ko: "학력" })}</h3>
        <div class="timeline">${timeline(a.education, true)}</div>
      </div>`;
  }

  const grad = $("#grad");
  if (grad) grad.innerHTML = GRAD_STUDENTS.map((p, i) => personCard(p, i)).join("")
    + openPositionCard({ en: "Graduate students", ko: "대학원생 모집" }, GRAD_STUDENTS.length);

  const undergrad = $("#undergrad");
  if (undergrad) undergrad.innerHTML = UNDERGRAD_STUDENTS.map((p, i) => personCard(p, i)).join("")
    + openPositionCard({ en: "Undergraduate researchers", ko: "학부연구생 모집" }, UNDERGRAD_STUDENTS.length);
  const alumni = $("#alumni");
  if (alumni) alumni.innerHTML = ALUMNI.map((p, i) => personCard(p, i, { alumni: true })).join("");
  syncMemberCardHeights();
}

/* ---------- lecture ---------- */

function renderCourses() {
  if (typeof COURSES === "undefined") return;

  const row = (c) => `
    <div class="course">
      <span>
        <span class="course__name">${localized({ en: c.nameEn, ko: c.nameKo })}</span>
        <span class="course__level">${localized({ en: c.level, ko: c.level === LEVEL.grad ? "대학원" : "학부" })}</span>
      </span>
      <span class="course__years">${esc(c.years || "")}</span>
    </div>`;

  const fill = (id, list) => { const h = $(id); if (h) h.innerHTML = list.map(row).join(""); };
  fill("#spring", COURSES.spring);
  fill("#fall", COURSES.fall);

  const past = $("#past");
  if (past) {
    past.innerHTML = COURSES.past
      .map((c) => `<span class="tag">${localized({ en: c.nameEn, ko: c.nameKo })}</span>`)
      .join("");
  }
}

/* ---------- gallery ---------- */

/* Keep the filter independent of the display language and accept plain dates. */
function albumYear(a) {
  const m = String(a.date?.en ?? a.date ?? "").match(/\d{4}/);
  return m ? Number(m[0]) : 0;
}

/* How many albums go in before the scroll asks for the next lot. Six is about
   two phone screens, and the loader runs 600px early, so the next six are in
   place before the bottom of these comes up. The photos inside them are
   loading="lazy" as always, so nothing is fetched until it is nearly on
   screen either way. */
const GALLERY_CHUNK = 6;

/* How many year chips stand on their own before "+ Earlier" takes over the
   rest. Five plus All is one row on a phone. */
const GALLERY_YEAR_CHIPS = 5;

function albumPhoto({ id, src, alt }, albumId) {
  const photoAttrs = id && albumId ? ' id="photo-' + esc(albumId) + '-' + esc(id) + '"' : "";
  const text = esc(t(alt));
  const binding = isPair(alt) ? ` data-alt-en="${esc(alt.en)}" data-alt-ko="${esc(alt.ko || alt.en)}"` : "";
  const previews = typeof GALLERY_THUMBNAILS !== "undefined" ? GALLERY_THUMBNAILS[src] : null;
  const preview = previews?.[0];
  const responsive = preview
    ? ` srcset="${previews.map(p => `${esc(p.src)} ${p.width}w`).join(", ")}" sizes="auto, (max-width: 700px) 320px, (max-width: 920px) 430px, 380px" width="${preview.width}" height="${preview.height}"`
    : "";
  return `
    <button class="shot"${photoAttrs} type="button" data-src="${esc(src)}" data-alt="${text}">
      <img src="${esc(preview?.src || src)}"${responsive} alt="${text}"${binding} loading="lazy" decoding="async">
    </button>`;
}

/* The stagger is capped like the publication rows', and counts within its own
   chunk: uncapped, a twentieth album would sit blank for 1.6s after it
   scrolled into view. */
function albumCard(a, i) {
  const albumAttrs = a.id ? ' id="album-' + esc(a.id) + '" tabindex="-1" aria-labelledby="album-title-' + esc(a.id) + '"' : "";
  const titleAttrs = a.id ? ' id="album-title-' + esc(a.id) + '"' : "";
  const short = a.acronym ? [a.acronym, albumYear(a)].filter(Boolean).join(" ") : "";
  const title = a.titleKo ? { en: a.title, ko: a.titleKo } : a.title;
  const suffix = short ? ` (${short})` : "";
  const en = a.title + suffix, ko = (a.titleKo || a.title) + suffix;
  const n = a.photos.length;
  const count = { en: n === 1 ? "1 photo" : `${n} photos`, ko: `사진 ${n}장` };
  const details = [a.date, a.country, a.city, a.venue ?? a.place]
    .filter(Boolean).map(localized).join("&nbsp;&middot; ");
  const meta = (details ? details + "&nbsp;&middot;&nbsp;" : "") + localized(count);
  return `
    <section class="album"${albumAttrs} data-reveal style="--d:${Math.min(i, 6) * 80}ms">
      <div class="album__head">
        <h2 class="album__title"${titleAttrs} lang="en"><span class="album__name">${localized(title)}</span>${
          short ? ` <span class="album__edition">(${esc(short)})</span>` : ""}</h2>
        <div class="album__meta">${meta}</div>
      </div>
      <div class="album__strip">
        <div class="album__grid" tabindex="0" role="group"
             ${localizedLabel(`${en}, ${count.en}`, `${ko}, ${count.ko}`)}>
          ${a.photos.map((p) => albumPhoto(p, a.id)).join("")}
        </div>
        <button class="album__page album__page--prev" type="button" hidden
                ${localizedLabel(`Earlier photos in ${en}`, `${ko} 이전 사진`)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7"/></svg>
        </button>
        <button class="album__page album__page--next" type="button" hidden
                ${localizedLabel(`More photos in ${en}`, `${ko} 다음 사진`)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M9 5l7 7-7 7"/></svg>
        </button>
      </div>
    </section>`;
}

/* The scrolling is the browser's own; these are the buttons a mouse needs,
   shown only when there is something off the edge. */
function wireStrips(scope) {
  $$(".album__strip", scope).forEach((strip) => {
    if (strip.dataset.wired) return;
    strip.dataset.wired = "1";
    const grid = $(".album__grid", strip);
    if (!grid) return;
    $$(".shot img", grid).forEach((img) => {
      const fit = () => img.classList.toggle("is-portrait", img.naturalHeight > img.naturalWidth);
      if (img.complete) fit();
      else img.addEventListener("load", fit, { once: true });
    });
    grid.addEventListener("scroll", () => syncStrip(strip), { passive: true });
    if (typeof ResizeObserver === "function") {
      new ResizeObserver(() => syncStrip(strip)).observe(grid);
    }
    $$(".album__page", strip).forEach((btn) => {
      const dir = btn.classList.contains("album__page--next") ? 1 : -1;
      btn.addEventListener("click", () => {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        grid.scrollBy({ left: dir * grid.clientWidth * 0.8, behavior: reduced ? "instant" : "smooth" });
        settleStrip(strip);        /* the scroll event alone can be missed */
      });
    });
    syncStrip(strip);
  });
}

/* follow a smooth scroll to wherever it stops */
function settleStrip(strip) {
  const grid = $(".album__grid", strip);
  if (!grid) return;
  let last = -1, tries = 0;
  const tick = () => {
    const at = Math.round(grid.scrollLeft);
    syncStrip(strip);
    if (at === last || ++tries > 30) return;
    last = at;
    setTimeout(tick, 50);
  };
  tick();
}

function syncStrip(strip) {
  const grid = $(".album__grid", strip);
  if (!grid) return;
  const room = Math.round(grid.scrollWidth - grid.clientWidth);
  const at = Math.round(grid.scrollLeft);
  const prev = $(".album__page--prev", strip), next = $(".album__page--next", strip);
  /* 12px of slack: an overrun too small to see is not worth a button */
  const hidePrev = room <= 12 || at <= 8;
  const hideNext = room <= 12 || at >= room - 8;
  /* Move focus before hiding an endpoint control; otherwise it falls to body. */
  if ((hidePrev && document.activeElement === prev) ||
      (hideNext && document.activeElement === next)) grid.focus({ preventScroll: true });
  if (prev) prev.hidden = hidePrev;
  if (next) next.hidden = hideNext;
}

/* Query references are independent of existing #year and native anchors. */
function galleryTarget(search = location.search) {
  if (typeof GALLERY === "undefined") return null;
  const params = new URLSearchParams(search);
  if (params.getAll("album").length !== 1 || params.getAll("photo").length > 1) return null;
  const id = params.get("album");
  if (!id) return null;
  const album = GALLERY.find((a) => a.id === id);
  if (!album) return null;
  const photo = album.photos.find((p) => p.id === params.get("photo")) || null;
  return { album, photo, year: albumYear(album) };
}

function renderGallery() {
  const host = $("#gallery");
  if (!host || typeof GALLERY === "undefined") return;

  /* The albums are curated newest first, so the years fall out in order. An
     album whose date carries no year is not a year: it has no chip of its
     own and shows under All, rather than putting a chip marked 0 in the row. */
  const years = [...new Set(GALLERY.map(albumYear))]
    .filter((y) => y > 0)
    .sort((x, y) => y - x);

  let list = GALLERY;      /* what the active chip selected */
  let shown = 0;           /* how much of it is in the page */

  const sentinel = $("#galmore");
  const observer = sentinel && typeof IntersectionObserver === "function"
    ? new IntersectionObserver(
        (entries) => { if (entries.some((e) => e.isIntersecting)) addChunk(); },
        { rootMargin: "600px 0px" }
      )
    : null;

  function addChunk() {
    const next = list.slice(shown, shown + GALLERY_CHUNK);
    if (!next.length) return;
    shown += next.length;
    host.insertAdjacentHTML("beforeend", next.map(albumCard).join(""));
    initReveal();
    wireStrips(host);
    if (!observer) return;
    /* Re-observing delivers a fresh callback, which is what keeps a tall
       screen filling until the sentinel is finally pushed out of range. */
    observer.unobserve(sentinel);
    if (shown < list.length) observer.observe(sentinel);
  }

  function addRest() {
    if (shown >= list.length) return;
    host.insertAdjacentHTML("beforeend", list.slice(shown).map(albumCard).join(""));
    shown = list.length;
    initReveal();
    wireStrips(host);
    if (observer) observer.unobserve(sentinel);
  }

  const draw = (key) => {
    list = key === "all"
      ? GALLERY
      : GALLERY.filter((a) => albumYear(a) === Number(key));
    shown = 0;
    host.innerHTML = "";
    if (observer) { observer.unobserve(sentinel); addChunk(); }
    else addRest();                     /* no observer: the whole list at once */
  };

  /* The chips are built from the data, not the markup, so a new album brings
     its year with it. One year of albums needs no filter at all.

     Only the newest GALLERY_YEAR_CHIPS years are on show: twenty year chips
     wrap to five rows on a phone and push the first photo off the screen.
     "+ Earlier" hands over the next batch, the same idea as the scroll
     loader but asked for by click. It opens the row, not an album -- what is
     on screen stays on screen -- so the row is a way in, never a surprise. */
  const filters = $("#galfilters");
  const fromHash = () => {
    const year = location.hash.slice(1);
    return /^[0-9]{4}$/.test(year) && years.includes(Number(year)) ? year : "all";
  };
  const initialTarget = galleryTarget();
  const targetKey = (target) => target.year ? String(target.year) : "all";
  let active = initialTarget ? targetKey(initialTarget) : fromHash();
  let syncFilters = () => {};
  if (filters && years.length > 1) {
    /* The year is in the address, so a year can be linked to and survives a
       reload: gallery.html#2022 opens on 2022 with its chip already on show,
       however far down the list that year has fallen. */
    const reach = (key) =>
      Math.min(years.length,
               Math.max(GALLERY_YEAR_CHIPS,
                        key === "all" ? 0 : years.indexOf(Number(key)) + 1));

    let open = reach(active);

    const chip = (set, label) => `
      <button class="chip${set === active ? " is-active" : ""}" type="button"
              data-set="${set}" aria-pressed="${set === active}"
              aria-controls="gallery">${label}</button>`;

    const renderChips = () => {
      filters.innerHTML = [
        chip("all", "All"),
        ...years.slice(0, open).map((y) => chip(String(y), String(y))),
        open < years.length
          ? `<button class="chip chip--more" type="button" data-more="1"
                     aria-expanded="false" aria-controls="galfilters">+ Earlier</button>`
          : "",
      ].join("");
    };

    renderChips();
    syncFilters = () => { open = reach(active); renderChips(); };
    filters.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      if (btn.dataset.more) {
        const was = open;
        open = Math.min(open + GALLERY_YEAR_CHIPS, years.length);
        renderChips();
        /* The button that was just pressed is gone. Leave the keyboard on the
           first year it uncovered rather than dropping it on the body. */
        const uncovered = $$(".chip", filters)[was + 1];
        if (uncovered) uncovered.focus();
        return;
      }
      /* in place, not a rebuild: a rebuild drops the keyboard on the body */
      active = btn.dataset.set;
      /* replaceState: shareable, without an anchor jump or Back-button noise */
      try {
        const url = new URL(location.href);
        url.searchParams.delete("album");
        url.searchParams.delete("photo");
        url.hash = active === "all" ? "" : active;
        history.replaceState(history.state, "", url);
      } catch (e) { /* file:// and the like */ }
      $$(".chip", filters).forEach((c) => {
        const on = c === btn;
        c.classList.toggle("is-active", on);
        if (!c.dataset.more) c.setAttribute("aria-pressed", String(on));
      });
      draw(active);
      /* the albums just got shorter; if the row has gone off the top the
         reader is left looking at the space they filled */
      if (filters.getBoundingClientRect().top < 0) {
        filters.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    });

  } else if (filters) {
    filters.remove();
  }

  draw(active);

  /* A print job has no scroll to load the rest, so hand it everything, and
     paper has no strips to push either -- the print rules lay them out as a
     grid, so the buttons have to go with them. */
  window.addEventListener("beforeprint", addRest);
  window.addEventListener("resize", () => $$(".album__strip", host).forEach(syncStrip));

  /* The listener sits on the host, which the redraws keep, so this is once. */
  wireLightbox(host, ".shot");

  function revealTarget(target) {
    if (!target) return;
    const index = list.indexOf(target.album);
    if (index < 0) return;
    while (shown <= index && shown < list.length) addChunk();
    const album = document.getElementById("album-" + target.album.id);
    if (!album) return;
    album.classList.add("is-in");
    const photo = target.photo && document.getElementById("photo-" + target.album.id + "-" + target.photo.id);
    const destination = photo || album;
    destination.scrollIntoView({ block: photo ? "center" : "start", inline: "center", behavior: "instant" });
    destination.focus({ preventScroll: true });
  }

  function restoreTarget() {
    /* Preserve real anchors, especially Skip, without stealing their focus. */
    if (document.getElementById(location.hash.slice(1))) return;
    const target = galleryTarget();
    const key = target ? targetKey(target) : fromHash();
    if (key !== active) {
      active = key;
      syncFilters();
      draw(active);
    }
    if (target) {
      const url = new URL(location.href);
      url.hash = target.year ? String(target.year) : "";
      if (url.href !== location.href) history.replaceState(history.state, "", url);
      revealTarget(target);
    }
  }
  window.addEventListener("hashchange", restoreTarget);
  window.addEventListener("popstate", restoreTarget);
  restoreTarget();
}

/* One viewer for the gallery photos and the research figures alike. A native
   <dialog> gives Esc-to-close and focus handling for free, and the trigger is
   a real button, so keyboard users reach it without any help from us.

   The listener sits on the host, not on the triggers: the language toggle
   replaces the cards' innerHTML but never the host, so this survives it. */
/* Module scope, not the closure: the research page wires two hosts into the
   one dialog and the arrows are wired once. */
let lbSet = [], lbAt = 0, lbShow = 0, lbCancel = null;
/* The displayed photo may differ from lbAt while the next one loads. */
let lbDisplayed = -1;

function lightboxCaption(box) {
  const trigger = lbSet[lbDisplayed];
  if (!trigger) return;
  const alt = trigger.dataset.alt;
  $("img", box).alt = alt;
  $("figcaption", box).textContent = lbSet.length > 1
    ? `${alt}  ·  ${lbDisplayed + 1} / ${lbSet.length}` : alt;
}

function lightboxAt(i) {
  const box = $("#lightbox");
  if (!box || !lbSet.length) return;
  /* round rather than stop: an arrow that ignores a press reads as broken */
  const at = (i + lbSet.length) % lbSet.length;
  const trigger = lbSet[at];
  if (!trigger) return;
  lbAt = at;
  const img = $("img", box);
  const src = trigger.dataset.src;
  $$(".lightbox__nav", box).forEach((btn) => { btn.hidden = lbSet.length < 2; });

  // Swap image and metadata together; ignore superseded requests.
  const turn = ++lbShow;
  if (lbCancel) lbCancel();
  const status = $(".lightbox__status", box);
  const feedback = $(".lightbox__feedback", box);
  const retry = $(".lightbox__retry", box);
  if (document.activeElement === retry) $(".lightbox__x", box).focus({ preventScroll: true });
  retry.hidden = true;
  feedback.hidden = false;
  status.textContent = "Loading photo…";
  status.hidden = false;
  $("figure", box).setAttribute("aria-busy", "true");
  const ready = new Image();
  let settled = false;
  let finished = false;
  let decodeTimer;
  const cleanup = () => {
    clearTimeout(deadline);
    clearTimeout(decodeTimer);
    ready.onload = ready.onerror = null;
  };
  const finish = (ok) => {
    if (finished || turn !== lbShow || !box.open) return;
    finished = true;
    cleanup();
    lbCancel = null;
    $("figure", box).setAttribute("aria-busy", "false");
    if (!ok) {
      status.textContent = "Photo could not be loaded.";
      retry.hidden = false;
      return;
    }
    img.src = src;
    lbDisplayed = at;
    lightboxCaption(box);
    status.hidden = true;
    feedback.hidden = true;
  };
  const deadline = setTimeout(() => { settled = true; finish(false); }, 15000);
  lbCancel = cleanup;
  const loaded = () => {
    if (settled) return;
    settled = true;
    if (!ready.naturalWidth) { finish(false); return; }
    // Bound decode waits: detached images can stall.
    const decoded = ready.decode ? ready.decode().catch(() => {}) : Promise.resolve();
    Promise.race([decoded, new Promise(resolve => { decodeTimer = setTimeout(resolve, 120); })])
      .then(() => finish(true));
  };
  ready.onload = loaded;
  ready.onerror = () => { if (!settled) { settled = true; finish(false); } };
  ready.src = src;
  if (ready.complete) loaded();

  /* and the neighbours, so the next press has nothing to wait for */
  for (const j of [at + 1, at - 1]) {
    const near = lbSet[(j + lbSet.length) % lbSet.length];
    if (near && near !== trigger && typeof Image === "function") {
      new Image().src = near.dataset.src;
    }
  }
}

/* built here rather than written into each page's dialog markup */
function lightboxArrows(box) {
  if ($(".lightbox__nav", box)) return;
  const fig = $("figure", box);
  if (!fig) return;
  const chevron = { prev: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7" };
  for (const side of ["prev", "next"]) {
    const btn = document.createElement("button");
    btn.className = `lightbox__nav lightbox__nav--${side}`;
    btn.type = "button";
    btn.hidden = true;
    btn.setAttribute("aria-label", side === "prev" ? "Previous" : "Next");
    btn.innerHTML =
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
         <path d="${chevron[side]}"/></svg>`;
    fig.before(btn);
  }
}

function wireLightbox(host, selector) {
  const box = $("#lightbox");
  if (!host || !box) return;
  lightboxArrows(box);
  if (!$(".lightbox__status", box)) {
    const feedback = document.createElement("div");
    feedback.className = "lightbox__feedback";
    feedback.hidden = true;
    const status = document.createElement("p");
    status.className = "lightbox__status";
    status.setAttribute("role", "status");
    const retry = document.createElement("button");
    retry.className = "lightbox__retry";
    retry.type = "button";
    retry.textContent = "Retry";
    retry.hidden = true;
    retry.addEventListener("click", () => lightboxAt(lbAt));
    feedback.append(status, retry);
    box.append(feedback);
  }
  const img = $("img", box);
  img.draggable = false;

  host.addEventListener("click", (e) => {
    const trigger = e.target.closest(selector);
    if (!trigger) return;
    /* The set is the album the photo belongs to, so the arrows never walk
       out of one event and into the next; a figure that is in no album
       walks the page it is on. */
    const scope = trigger.closest(".album") || host;
    lbSet = $$(selector, scope);
    box.showModal();
    lightboxAt(lbSet.indexOf(trigger));
  });
  if (box.dataset.wired) return;        /* the dialog's own controls, once */
  box.dataset.wired = "1";
  document.addEventListener("icar:lang", () => lightboxCaption(box));
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
  $(".lightbox__x", box).addEventListener("click", () => box.close());
  $$(".lightbox__nav", box).forEach((btn) => {
    const step = btn.classList.contains("lightbox__nav--next") ? 1 : -1;
    btn.addEventListener("click", () => lightboxAt(lbAt + step));
  });
  /* Touch and pen swipes only. */
  let from = null;
  box.addEventListener("pointerdown", (e) => {
    // Ignore secondary fingers and gestures starting on controls.
    from = e.pointerType === "mouse" || !e.isPrimary || e.target.closest("button")
      ? null : { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  box.addEventListener("pointerup", (e) => {
    if (!from || from.id !== e.pointerId) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    from = null;
    /* far enough to be meant, and more across than down */
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      lightboxAt(lbAt + (dx < 0 ? 1 : -1));
    }
  });
  box.addEventListener("pointercancel", () => { from = null; });

  /* the arrow keys */
  box.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    lightboxAt(lbAt + step);
  });
  box.addEventListener("close", () => {
    ++lbShow;
    if (lbCancel) lbCancel();
    lbCancel = null;
    img.removeAttribute("src");
    img.alt = "";
    $("figcaption", box).textContent = "";
    $("figure", box).setAttribute("aria-busy", "false");
    $(".lightbox__status", box).hidden = true;
    $(".lightbox__feedback", box).hidden = true;
    lbSet = [];
    lbDisplayed = -1;
    from = null;
  });
}

/* ---------- contact ---------- */

function renderContact() {
  const host = $("#map");
  if (!host) return;
  const c = SITE.contact;
  host.innerHTML = `
    <iframe src="${esc(c.mapEmbed)}" title="Map to the ICaR Laboratory"
            loading="lazy" referrerpolicy="no-referrer"></iframe>`;

  const links = $("#contactlinks");
  if (links) {
    const mapLinks = [
      { provider: 'naver', label: { en: 'Naver Maps', ko: '네이버 지도' }, url: 'https://map.naver.com/p/entry/place/1030806564' },
      { provider: 'kakao', label: { en: 'Kakao Map', ko: '카카오맵' }, url: `https://map.kakao.com/link/map/${encodeURIComponent('세종대학교 대양AI센터')},${c.coords}` },
      { provider: 'google', label: { en: 'Google Maps', ko: 'Google 지도' }, url: c.mapUrl },
    ];
    links.innerHTML = mapLinks.map(link =>
      `<a class="contact-chip map-link map-link--${link.provider}" href="${esc(link.url)}" target="_blank" rel="noopener">${localized(link.label)}<span aria-hidden="true">↗</span></a>`
    ).join('');
  }
}

/* ---------- boot ---------- */

/* A way back up, on pages long enough to get lost in. */
function initToTop() {
  if ($(".to-top")) return;
  const btn = document.createElement("button");
  btn.className = "to-top";
  btn.type = "button";
  btn.hidden = true;
  btn.setAttribute("aria-label", "Back to top");
  btn.innerHTML =
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
       <path d="M12 19V5M5 12l7-7 7 7"/></svg>`;
  document.body.append(btn);

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  btn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" });
    const main = $("#main");          /* the keyboard goes up too */
    if (main) main.focus({ preventScroll: true });
  });

  /* A mark a screen and a half down, watched rather than polled. On a page
     shorter than that the mark is past the end and never goes above. */
  const mark = document.createElement("div");
  mark.setAttribute("aria-hidden", "true");
  mark.style.cssText = "position:absolute;top:150vh;left:0;width:1px;height:1px";
  document.body.append(mark);

  const sync = () => {
    const past = mark.getBoundingClientRect().top < 0;
    const room = document.documentElement.scrollHeight - window.innerHeight;
    btn.hidden = !past || room < window.innerHeight;
  };
  if (typeof IntersectionObserver === "function") {
    new IntersectionObserver(sync, { threshold: [0, 1] }).observe(mark);
  }
  window.addEventListener("scroll", sync, { passive: true });
  window.addEventListener("resize", sync);
  sync();
}

function boot(page) {
  if ($("#nav") && !$("#nav").firstElementChild) renderNav(page);
  fillFields();
  renderRecruiting();
  renderNews();
  renderHome();
  renderResearch();
  renderMembers();
  renderPublications();
  renderCourses();
  renderGallery();
  renderContact();
  renderFooter();
  initReveal();
  initToTop();
}
