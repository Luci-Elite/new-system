// Business System app logic — extracted from index.html (loaded by index.html via <script src="src/app.js">).
// ================= helpers =================
  // Phone home-screen ("app") support: fullscreen open + app icon when added from the phone browser.
  (function addPhoneAppMeta() {
    const head = document.head || document.documentElement;
    const meta = (name, content) => {
      if (!document.querySelector('meta[name="' + name + '"]')) {
        const m = document.createElement("meta");
        m.name = name; m.content = content; head.appendChild(m);
      }
    };
    meta("viewport", "width=device-width, initial-scale=1");
    meta("theme-color", "#7c3aed");
    meta("mobile-web-app-capable", "yes");
    meta("apple-mobile-web-app-capable", "yes");
    meta("apple-mobile-web-app-status-bar-style", "black-translucent");
    meta("apple-mobile-web-app-title", "Business");
    const iconUrl = "https://user.uploads.dev/file/3f9a569043ca36c002877d65993d9e61.jpg";
    if (!document.querySelector('link[rel="apple-touch-icon"]')) {
      const l = document.createElement("link"); l.rel = "apple-touch-icon"; l.href = iconUrl; head.appendChild(l);
    }
    if (!document.querySelector('link[rel="icon"]')) {
      const l = document.createElement("link"); l.rel = "icon"; l.href = iconUrl; head.appendChild(l);
    }
    if (!document.title) document.title = "Business System";
    // Proper installable PWA only when served as a top-level site (e.g. GitHub Pages):
    // copy manifest.webmanifest + sw.js + icon-192/512.png next to index.html in the repo root.
    // Inside the Perchance iframe this stays off — there the $meta icon home-screen shortcut is used.
    if (/github\.io$/i.test(location.hostname)) {
      if (!document.querySelector('link[rel="manifest"]')) {
        const mf = document.createElement("link"); mf.rel = "manifest"; mf.href = "manifest.webmanifest"; head.appendChild(mf);
      }
      if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  })();
  const $ = (id) => document.getElementById(id);
  const shellEl = $("shellEl"), pageWrapEl = $("pageWrapEl"), dashboardAppEl = $("dashboardAppEl");
  const formTitleEl = $("formTitleEl"), formSubEl = $("formSubEl"), tabRowEl = $("tabRowEl");
  const loginTabBtn = $("loginTabBtn"), signupTabBtn = $("signupTabBtn");
  const bannerEl = $("bannerEl"), authFormEl = $("authFormEl");
  const nameInput = $("nameInput"), emailInput = $("emailInput");
  const usernameInput = $("usernameInput");
  const passwordInput = $("passwordInput"), confirmInput = $("confirmInput");
  const nameFieldWrapEl = $("nameFieldWrapEl"), passwordFieldWrapEl = $("passwordFieldWrapEl");
  const confirmFieldWrapEl = $("confirmFieldWrapEl"), strengthWrapEl = $("strengthWrapEl");
  const formRowEl = $("formRowEl"), socialSectionEl = $("socialSectionEl"), finePrintEl = $("finePrintEl");
  const submitBtn = $("submitBtn"), submitLabelEl = $("submitLabelEl"), spinnerEl = $("spinnerEl");
  const capsWarnEl = $("capsWarnEl"), toastEl = $("toastEl"), rememberInput = $("rememberInput");

  let mode = "login";
  let toastTimer = null;
  let currentUser = null;
  let currentSection = "overview";
  let currentDocTab = "invoices";
  let quoKindFilter = "lap";

  const USERS_KEY = "nova_users_v1";
  const SESSION_KEY = "nova_session_v1";
  const PERMISSIONS = [
    { id: "invoices", label: "Invoices — create, print & mark paid" },
    { id: "quotations", label: "Quotations — create & convert" },
    { id: "stock", label: "Stock — add & edit items" },
    { id: "grn", label: "GRN — receive goods into stock" },
    { id: "cheques", label: "Cheques — record & update status" },
    { id: "warranty", label: "Job Notes — warranty / repair / service" },
    { id: "serial", label: "Serial number check" },
    { id: "customers", label: "Customers — add & edit" },
    { id: "categories", label: "Categories — add & edit" },
    { id: "reps", label: "Sales reps — add & edit" },
    { id: "suppliers", label: "Suppliers — add & edit" },
    { id: "dailysales", label: "Daily sales report" },
    { id: "po", label: "Purchase orders — create & print" },
    { id: "adv", label: "Advance receipts — create & settle" },
    { id: "pf", label: "Proforma invoices — create & print" },
    { id: "staff", label: "Staff — manage staff, attendance & salary" },
    { id: "setoff", label: "Supplier set-off" },
    { id: "purchases", label: "Purchases report" },
    { id: "delete", label: "Delete records" },
    { id: "export", label: "Backup — export / import data" },
    { id: "settings", label: "Settings — company, logo & document format" },
    { id: "users", label: "Team Users — create & manage users" }
  ];
  const ALL_PERM_IDS = PERMISSIONS.map(p => p.id);
  const SECTION_PERM = {
    stock: "stock", grn: "grn", serial: "serial", dailysales: "dailysales", customers: "customers", categories: "categories", reps: "reps", suppliers: "suppliers",
    po: "po", adv: "adv", pf: "pf", staff: "staff", setoff: "setoff", purchases: "purchases",
    cheques: "cheques", warranty: "warranty", users: "users", settings: "settings"
  };

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3600);
  }
  function showBanner(msg, kind) {
    bannerEl.textContent = msg;
    bannerEl.className = "banner show " + kind;
  }
  function hideBanner() { bannerEl.className = "banner"; bannerEl.textContent = ""; }
  function setFieldError(inputEl, errorEl, msg) {
    errorEl.textContent = msg || "";
    errorEl.classList.toggle("show", !!msg);
    inputEl.classList.toggle("hasError", !!msg);
    return !msg;
  }
  function clearFieldError(inputEl, errorEl) { setFieldError(inputEl, errorEl, ""); }
  const delay = (ms) => new Promise(r => setTimeout(r, ms));

  // money / date helpers (business)
  function fmtMoney2(n) {
    n = Number(n) || 0;
    return "Rs. " + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function fmtMoney(n) {
    n = Number(n) || 0;
    return "Rs. " + Math.round(n).toLocaleString("en-US");
  }
  function fmtShort(n) {
    n = Number(n) || 0;
    if (Math.abs(n) >= 1e6) return "Rs. " + (n / 1e6).toFixed(2) + "M";
    if (Math.abs(n) >= 1e3) return "Rs. " + (n / 1e3).toFixed(1) + "K";
    return "Rs. " + Math.round(n);
  }
  function dateParts(iso) {
    const p = String(iso || "").split("-").map(Number);
    return { y: p[0] || 1970, m: (p[1] || 1) - 1, d: p[2] || 1 };
  }
  function toISODate(dt) {
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return dt.getFullYear() + "-" + m + "-" + d;
  }
  function todayStr(offsetDays) {
    const dt = new Date();
    dt.setDate(dt.getDate() + (offsetDays || 0));
    return toISODate(dt);
  }
  function addMonthsISO(iso, months) {
    const p = dateParts(iso);
    return toISODate(new Date(p.y, p.m + months, p.d));
  }
  function fmtDate(iso) {
    if (!iso) return "—";
    const p = dateParts(iso);
    return new Date(p.y, p.m, p.d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }
  function calcTotals(items, discount, taxRate) {
    const subtotal = (items || []).reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0);
    const disc = Math.min(Number(discount) || 0, subtotal);
    const taxable = Math.max(subtotal - disc, 0);
    const taxAmount = taxable * ((Number(taxRate) || 0) / 100);
    return { subtotal: subtotal, discount: disc, taxRate: Number(taxRate) || 0, taxAmount: taxAmount, total: taxable + taxAmount };
  }

  // ================= auth storage =================
  function loadUsers() {
    try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; }
    catch (e) { return []; }
  }
  function saveUsers(users) { localStorage.setItem(USERS_KEY, JSON.stringify(users)); }
  async function hashPassword(text) {
    try {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("nova::" + text));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    } catch (e) {
      let h = 5381;
      const s = "nova::" + text;
      for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
      return "djb2_" + h.toString(16);
    }
  }
  function normalizeUsers() {
    const users = loadUsers();
    let changed = false;
    let hasOwner = users.some(u => u.role === "owner");
    users.forEach((u, idx) => {
      if (!u.role) {
        u.role = (!hasOwner && idx === 0) ? "owner" : "user";
        if (u.role === "owner") hasOwner = true;
        changed = true;
      }
      if (u.role === "owner") {
        const before = JSON.stringify(u.permissions || []);
        u.permissions = ALL_PERM_IDS.slice();
        if (before !== JSON.stringify(u.permissions)) changed = true;
      } else if (!Array.isArray(u.permissions)) {
        u.permissions = ["invoices", "quotations"];
        changed = true;
      }
      if (u.active === undefined) { u.active = true; changed = true; }
    });
    if (changed) saveUsers(users);
    return users;
  }
  function findUser(email) {
    const norm = email.trim().toLowerCase();
    return loadUsers().find(u => u.email === norm) || null;
  }
  function findUserByLoginId(id) {
    const norm = String(id || "").trim().toLowerCase();
    return loadUsers().find(u => u.email === norm || (u.username && u.username.toLowerCase() === norm)) || null;
  }
  function saveSession(user) {
    const data = JSON.stringify({ email: user.email, name: user.name, at: Date.now(), token: serverMode ? serverToken : undefined, server: serverMode || undefined });
    if (rememberInput.checked) localStorage.setItem(SESSION_KEY, data);
    else sessionStorage.setItem(SESSION_KEY, data);
  }
  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  }

  // ================= business database (localStorage demo DB) =================
  let bizDB = null;
  function bizKey() { return "bizdb_company_v2"; }

  function emptyBizDB() {
    return {
      seq: { invoice: 1001, quotation: 2001, grn: 5001, po: 3001, adv: 4001, pf: 2501 },
      company: { name: "", address: "", phone: "", email: "", logo: "" },
      docFormat: { accent: "#7c3aed", font: "Inter", layout: "left", width: 830, titleSize: 27, bodySize: 14, logoSize: 64, showLogo: true, showDiscount: true, showTax: true, showNotes: true, showDue: true, footerText: "", phoneText: "", sectionOrder: ["desc", "items", "notes", "terms", "sign"], companySize: 23, style: "classic", itemLabel: "Item", qtyLabel: "Qty", rateLabel: "Rate", amountLabel: "Amount", subtotalLabel: "Subtotal", discountLabel: "Discount", taxLabel: "Tax", grandTotalLabel: "Total" },
      jobFormat: { accent: "#f26522", font: "Inter", layout: "left", titleSize: 29, bodySize: 12.5, logoSize: 48, showLogo: false, showFooter: true, footerText: "", phoneText: "", sectionOrder: ["customer", "product", "remarks", "rules", "authorization", "delivery"], titleText: "", subtitleText: "", showTitle: true, showSubtitle: true, sectionTitles: { customer: "CUSTOMER PROFILE", product: "PRODUCT PROFILE", remarks: "REMARKS / CONDITION NOTES", rules: "RULES & REGULATIONS", authorization: "AUTHORIZATION", delivery: "DELIVERY ACKNOWLEDGEMENT" }, showSections: { customer: true, product: true, remarks: true, rules: true, authorization: true, delivery: true } },
      stock: [], invoices: [], quotations: [], grns: [], cheques: [], warranties: [], suppliers: [], customers: [], categories: [], salesReps: [], purchaseOrders: [], advances: [], proformas: [], staffMembers: [], setoffs: [], staffAttendance: []
    };
  }

  function normalizeDB(db) {
    db = db || {};
    db.seq = Object.assign({ invoice: 1001, quotation: 2001, grn: 5001, po: 3001, adv: 4001, pf: 2501 }, db.seq || {});
    db.company = Object.assign({ name: "", address: "", phone: "", email: "", logo: "", bankName: "", accountNumber: "", accountName: "", website: "" }, db.company || {});
    db.docFormat = Object.assign({ accent: "#7c3aed", font: "Inter", layout: "left", width: 830, titleSize: 27, bodySize: 14, logoSize: 64, showLogo: true, showDiscount: true, showTax: true, showNotes: true, showDue: true, footerText: "", phoneText: "", sectionOrder: ["desc", "items", "notes", "terms", "sign"], companySize: 23, style: "classic", itemLabel: "Item", qtyLabel: "Qty", rateLabel: "Rate", amountLabel: "Amount", subtotalLabel: "Subtotal", discountLabel: "Discount", taxLabel: "Tax", grandTotalLabel: "Total" }, db.docFormat || {});
    if (!db.quoteFormat || typeof db.quoteFormat !== "object") db.quoteFormat = Object.assign({}, db.docFormat);
    else db.quoteFormat = Object.assign({ accent: "#7c3aed", font: "Inter", layout: "left", width: 830, titleSize: 27, bodySize: 14, logoSize: 64, showLogo: true, showDiscount: true, showTax: true, showNotes: true, showDue: true, footerText: "", phoneText: "", sectionOrder: ["desc", "items", "notes", "terms", "sign"], companySize: 23, style: "classic", itemLabel: "Item", qtyLabel: "Qty", rateLabel: "Rate", amountLabel: "Amount", subtotalLabel: "Subtotal", discountLabel: "Discount", taxLabel: "Tax", grandTotalLabel: "Total" }, db.quoteFormat || {});
    db.jobFormat = Object.assign({ accent: "#f26522", font: "Inter", layout: "left", titleSize: 29, bodySize: 12.5, logoSize: 48, showLogo: false, showFooter: true, footerText: "", phoneText: "", sectionOrder: ["customer", "product", "remarks", "rules", "authorization", "delivery"], titleText: "", subtitleText: "", showTitle: true, showSubtitle: true, sectionTitles: { customer: "CUSTOMER PROFILE", product: "PRODUCT PROFILE", remarks: "REMARKS / CONDITION NOTES", rules: "RULES & REGULATIONS", authorization: "AUTHORIZATION", delivery: "DELIVERY ACKNOWLEDGEMENT" }, showSections: { customer: true, product: true, remarks: true, rules: true, authorization: true, delivery: true } }, db.jobFormat || {});
    ["stock", "invoices", "quotations", "grns", "cheques", "warranties", "suppliers", "customers", "categories", "salesReps", "purchaseOrders", "advances", "proformas", "staffMembers", "setoffs", "staffAttendance"].forEach(k => {
      if (!Array.isArray(db[k])) db[k] = [];
    });
    if (typeof poFormatDefaults === "function") db.poFormat = Object.assign(poFormatDefaults(), db.poFormat || {});
    if (typeof advFormatDefaults === "function") db.advFormat = Object.assign(advFormatDefaults(), db.advFormat || {});
    if (typeof pfFormatDefaults === "function") db.pfFormat = Object.assign(pfFormatDefaults(), db.pfFormat || {});
    if (typeof slipFormatDefaults === "function") db.slipFormat = Object.assign(slipFormatDefaults(), db.slipFormat || {});
    migrateJobNotes(db);
    return db;
  }
  function loadBizDB() {
    let parsed = null;
    try { parsed = JSON.parse(localStorage.getItem(bizKey())); } catch (e) { parsed = null; }
    if (!parsed) {
      bizDB = normalizeDB(emptyBizDB());
      saveBizDB();
    } else {
      bizDB = normalizeDB(parsed);
    }
    return bizDB;
  }
  function saveBizDB() {
    try { localStorage.setItem(bizKey(), JSON.stringify(bizDB)); } catch (e) {}
    scheduleServerPush();
  }

  // ================= shared server (accounts + company data sync) =================
  let serverMode = false;
  let serverNoUserSeen = false;
  let serverUnreachableSeen = false;
  // Fallback only used when window.generatorName is unavailable (e.g. the
  // static GitHub copy). Update this if the generator is ever renamed.
  const PERCHANCE_FALLBACK_NAME = "i9h8y44vi2";
  function perchancePageLink() {
    let name = "";
    try { name = window.generatorName || ""; } catch (e) {}
    if (!name) {
      try {
        const h = location.hostname || "";
        if (h === "perchance.org" || h.endsWith(".perchance.org")) name = (location.pathname || "").split("/").filter(Boolean)[0] || "";
      } catch (e) {}
    }
    if (!name) name = PERCHANCE_FALLBACK_NAME;
    return "perchance.org/" + name;
  }
  let serverBizReady = false;
  let serverSocket = null;
  let serverToken = null;
  let bizVersion = 0;
  let bizPushTimer = null;
  let bizPushing = false;
  let bizPushAgain = false;
  let downloadingBiz = false;
  let bizDownloadTimer = null;
  let reconnectTries = 0;
  let serverUsersCache = null;

  function serverProfileToUser(p) {
    const perms = (p.role === "owner" || p.role === "admin") ? ALL_PERM_IDS.slice() : (p.permissions || []).slice();
    return { name: p.name, email: p.email, username: p.username || "", role: p.role, permissions: perms, active: p.active !== false, status: p.status };
  }
  function withTimeout(promise, ms) {
    return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
  }
  // ================= Supabase backend (shared login + company data) =================
  // The publishable key is public by design; access is protected by Supabase
  // Auth logins plus row-level security policies on profiles + data tables.
  const SUPABASE_URL = "https://nehnnhrtumcirtbgvndg.supabase.co";
  const SUPABASE_KEY = "sb_publishable_NJD1xoOGUMUFruYpx2LFJg_VBZkUyUj";
  const MASTER_EMAIL = "mujahidzuhar34@gmail.com";
  const SB_SESSION_KEY = "nova_sb_session_v1";
  let sbSession = null;
  let sbBizCache = null;
  let sbUploadParts = [];
  let sbUploadVersion = 0;
  let cloudPollTimer = null;

  function cleanEmailLocal(v) { return String(v || "").trim().toLowerCase(); }
  // Username logins: every account stores BOTH a real email and a username
  // in profiles. At sign-in a bare username is resolved to the account's
  // real email via the email_for_username RPC (see setup SQL), so either
  // identifier opens the same account. Usernames: 3-30 chars, unique.
  const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;
  function identifierOk(v) { const s = cleanEmailLocal(v); if (!s) return false; if (s.indexOf("@") !== -1) return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s); return USERNAME_RE.test(s); }
  async function sbLookupEmailByUsername(username) {
    try {
      const r = await sbFetch("/rest/v1/rpc/email_for_username", { method: "POST", noAuth: true, body: { p_username: cleanEmailLocal(username) } });
      if (r.ok && typeof r.json === "string" && r.json) return cleanEmailLocal(r.json);
    } catch (e) {}
    return null;
  }
  function sbLoadSession() {
    if (sbSession) return sbSession;
    try { const raw = localStorage.getItem(SB_SESSION_KEY) || sessionStorage.getItem(SB_SESSION_KEY); if (raw) sbSession = JSON.parse(raw); } catch (e) {}
    return sbSession;
  }
  function sbSaveSession() {
    try {
      const raw = JSON.stringify(sbSession);
      if (rememberInput.checked) { localStorage.setItem(SB_SESSION_KEY, raw); sessionStorage.removeItem(SB_SESSION_KEY); }
      else { sessionStorage.setItem(SB_SESSION_KEY, raw); localStorage.removeItem(SB_SESSION_KEY); }
    } catch (e) {}
  }
  function sbSetSession(data) {
    if (!data || !data.access_token) {
      sbSession = null; serverToken = null;
      try { localStorage.removeItem(SB_SESSION_KEY); sessionStorage.removeItem(SB_SESSION_KEY); } catch (e) {}
      return null;
    }
    sbSession = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || (sbSession && sbSession.refresh_token) || "",
      expires_at: data.expires_at ? data.expires_at * 1000 : Date.now() + 3600 * 1000,
      user: data.user || (sbSession && sbSession.user) || null
    };
    serverToken = sbSession.access_token;
    sbSaveSession();
    return sbSession;
  }
  async function sbFetch(path, opts) {
    const o = opts || {};
    const headers = { "apikey": SUPABASE_KEY, "Content-Type": "application/json" };
    if (o.token) headers["Authorization"] = "Bearer " + o.token;
    else if (!o.noAuth) headers["Authorization"] = "Bearer " + SUPABASE_KEY;
    if (o.headers) for (const hk in o.headers) headers[hk] = o.headers[hk];
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), o.timeoutMs || 25000);
    try {
      const res = await fetch(SUPABASE_URL + path, { method: o.method || "GET", headers: headers, body: o.body !== undefined ? JSON.stringify(o.body) : undefined, signal: ctrl.signal });
      let json = null;
      try { json = await res.json(); } catch (e) {}
      return { status: res.status, ok: res.status >= 200 && res.status < 300, json: json, headers: res.headers };
    } finally { clearTimeout(t); }
  }
  async function sbEnsureToken(force) {
    const s = sbLoadSession();
    if (!s || !s.access_token) return null;
    if (!force && s.expires_at && s.expires_at > Date.now() + 60000) { serverToken = s.access_token; return s.access_token; }
    if (!s.refresh_token) { serverToken = s.access_token; return s.access_token; }
    try {
      const r = await sbFetch("/auth/v1/token?grant_type=refresh_token", { method: "POST", noAuth: true, body: { refresh_token: s.refresh_token } });
      if (r.ok && r.json && r.json.access_token) { sbSetSession(r.json); return sbSession.access_token; }
    } catch (e) {}
    serverToken = s.access_token;
    return s.access_token;
  }
  async function sbAuthedFetch(path, opts) {
    let tok = await sbEnsureToken(false);
    let r = await sbFetch(path, Object.assign({}, opts, { token: tok }));
    if (r.status === 401) { tok = await sbEnsureToken(true); r = await sbFetch(path, Object.assign({}, opts, { token: tok })); }
    return r;
  }
  async function sbSignOut() {
    const s = sbLoadSession();
    try { if (s && s.access_token) await sbFetch("/auth/v1/logout", { method: "POST", token: s.access_token, body: {} }); } catch (e) {}
    sbSetSession(null);
    sbBizCache = null;
  }
  function sbPubProfile(row) {
    return { name: row.name || "", email: row.email || "", username: row.username || "", role: row.role || "user", status: row.status || "pending", active: row.active !== false, permissions: Array.isArray(row.permissions) ? row.permissions.slice() : [], createdAt: row.created_at ? Date.parse(row.created_at) || 0 : 0 };
  }
  async function sbFetchProfileById(id) {
    const r = await sbAuthedFetch("/rest/v1/profiles?select=*&id=eq." + encodeURIComponent(id) + "&limit=1");
    return (r.ok && Array.isArray(r.json) && r.json.length) ? r.json[0] : null;
  }
  async function sbFetchProfileByEmail(email) {
    const r = await sbAuthedFetch("/rest/v1/profiles?select=*&email=eq." + encodeURIComponent(email) + "&limit=1");
    return (r.ok && Array.isArray(r.json) && r.json.length) ? r.json[0] : null;
  }
  async function sbFetchProfileByUsername(username) {
    const r = await sbAuthedFetch("/rest/v1/profiles?select=*&username=eq." + encodeURIComponent(username) + "&limit=1");
    return (r.ok && Array.isArray(r.json) && r.json.length) ? r.json[0] : null;
  }
  async function sbListProfileRows() {
    const r = await sbAuthedFetch("/rest/v1/profiles?select=*&order=created_at.asc");
    return (r.ok && Array.isArray(r.json)) ? r.json : null;
  }
  async function sbOwnerExists() {
    const r = await sbAuthedFetch("/rest/v1/profiles?select=id&role=eq.owner&limit=1");
    return !!(r.ok && Array.isArray(r.json) && r.json.length);
  }
  async function sbCurrentRow() {
    const s = sbLoadSession();
    if (!s || !s.user) return null;
    return sbFetchProfileById(s.user.id);
  }
  // Profile for the signed-in auth user, created on first login if missing.
  // Bootstrap: the first Owner is created only for MASTER_EMAIL when no
  // owner profile exists yet; everyone else starts as pending.
  async function sbEnsureProfile(authUser, hint) {
    if (!authUser || !authUser.id) return null;
    let row = await sbFetchProfileById(authUser.id);
    if (row) return row;
    const isMaster = cleanEmailLocal(authUser.email) === MASTER_EMAIL && !(await sbOwnerExists());
    row = {
      id: authUser.id,
      email: cleanEmailLocal(authUser.email),
      username: (hint && hint.username) ? cleanEmailLocal(hint.username) : null,
      name: (hint && hint.name) || authUser.email,
      role: isMaster ? "owner" : "user",
      status: isMaster ? "approved" : "pending",
      active: true,
      permissions: isMaster ? [] : ((hint && Array.isArray(hint.permissions) && hint.permissions.length) ? hint.permissions.slice(0, 64) : ["invoices", "quotations"])
    };
    const r = await sbAuthedFetch("/rest/v1/profiles", { method: "POST", body: row });
    if (r.ok) return row;
    return sbFetchProfileById(authUser.id);
  }
  // ---- normalized company data: one Supabase table per collection ----
  // bizDB keys stock/invoices/quotations/grns/cheques/warranties/suppliers map
  // to stock_items/invoices/quotations/grn_records/cheques/warranty_records/
  // suppliers tables (id + ord + payload jsonb). Everything else in bizDB
  // (seq, company, docFormat, quoteFormat, ...) lives in app_state id=1.
  const SB_COLLECTIONS = { stock: "stock_items", invoices: "invoices", quotations: "quotations", grns: "grn_records", cheques: "cheques", warranties: "warranty_records", suppliers: "suppliers", staffMembers: "staff_members", staffAttendance: "staff_attendance" };
  let sbSyncedRows = null;
  let sbSyncedState = null;
  let sbSyncSig = "";
  function sbHashStr(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }
  function sbSplitBiz(db) {
    const state = {};
    for (const k in db) if (!Object.prototype.hasOwnProperty.call(SB_COLLECTIONS, k)) state[k] = db[k];
    const rows = {};
    for (const k in SB_COLLECTIONS) {
      rows[k] = {};
      (Array.isArray(db[k]) ? db[k] : []).forEach((item, i) => {
        if (!item || typeof item !== "object") return;
        const id = (item.id !== undefined && item.id !== null && String(item.id) !== "") ? String(item.id) : "__noid_" + i + "_" + sbHashStr(JSON.stringify(item));
        rows[k][id] = { ord: i, payload: item };
      });
    }
    return { state: state, rows: rows };
  }
  function sbRowString(r) { return r.ord + ":" + JSON.stringify(r.payload); }
  function sbSnapshotFromSplit(split) {
    const rows = {};
    for (const k in split.rows) { rows[k] = {}; for (const id in split.rows[k]) rows[k][id] = sbRowString(split.rows[k][id]); }
    return { state: JSON.stringify(split.state), rows: rows };
  }
  async function sbFetchAllRows(table) {
    const out = [];
    let offset = 0;
    while (true) {
      const r = await sbAuthedFetch("/rest/v1/" + table + "?select=id,payload,ord&order=ord.asc,id.asc&limit=1000&offset=" + offset);
      if (!r.ok || !Array.isArray(r.json)) return null;
      out.push.apply(out, r.json);
      if (r.json.length < 1000) break;
      offset += r.json.length;
    }
    return out;
  }
  async function sbFetchStateRow() {
    const r = await sbAuthedFetch("/rest/v1/app_state?select=data&id=eq.1");
    if (r.ok && Array.isArray(r.json) && r.json.length) return r.json[0].data || {};
    return null;
  }
  async function sbSyncMeta() {
    const parts = [];
    let maxTs = 0;
    const tables = Object.keys(SB_COLLECTIONS).map(k => SB_COLLECTIONS[k]).concat(["app_state"]);
    for (const t of tables) {
      const r = await sbAuthedFetch("/rest/v1/" + t + "?select=updated_at&order=updated_at.desc&limit=1", { headers: { "Prefer": "count=exact" } });
      let count = -1, ts = 0;
      try { const cr = r.headers && r.headers.get ? r.headers.get("content-range") : null; if (cr) count = parseInt(String(cr).split("/")[1], 10); } catch (e) {}
      if (r.ok && Array.isArray(r.json) && r.json.length && r.json[0].updated_at) ts = Date.parse(r.json[0].updated_at) || 0;
      if (ts > maxTs) maxTs = ts;
      parts.push(t + ":" + count + "@" + ts);
    }
    return { sig: parts.join("|"), maxTs: maxTs };
  }
  async function sbDownloadAll() {
    const state = await sbFetchStateRow();
    if (state === null) return null;
    const rowsByKey = {};
    let total = 0;
    for (const k in SB_COLLECTIONS) {
      const rows = await sbFetchAllRows(SB_COLLECTIONS[k]);
      if (rows === null) return null;
      total += rows.length;
      rowsByKey[k] = rows;
    }
    return { state: state, rowsByKey: rowsByKey, total: total, stateEmpty: !state || (typeof state === "object" && Object.keys(state).length === 0) };
  }
  async function sbPushDiff() {
    if (!sbSyncedRows) sbSyncedRows = {};
    const split = sbSplitBiz(bizDB);
    const nowIso = new Date().toISOString();
    const stateStr = JSON.stringify(split.state);
    if (stateStr !== sbSyncedState) {
      const r = await sbAuthedFetch("/rest/v1/app_state?id=eq.1", { method: "PATCH", body: { data: split.state, updated_at: nowIso } });
      if (!r.ok) return false;
      sbSyncedState = stateStr;
    }
    for (const k in SB_COLLECTIONS) {
      const table = SB_COLLECTIONS[k];
      const cur = split.rows[k] || {};
      const prev = sbSyncedRows[k] || {};
      const upserts = [];
      for (const id in cur) {
        if (prev[id] !== sbRowString(cur[id])) upserts.push({ id: id, ord: cur[id].ord, payload: cur[id].payload, updated_at: nowIso });
      }
      const deletes = Object.keys(prev).filter(id => !cur[id]);
      if (upserts.length) {
        const r = await sbAuthedFetch("/rest/v1/" + table, { method: "POST", headers: { "Prefer": "resolution=merge-duplicates,return=minimal" }, body: upserts });
        if (!r.ok) return false;
      }
      if (deletes.length) {
        const inList = deletes.map(id => '"' + String(id).replace(/"/g, "") + '"').join(",");
        const r = await sbAuthedFetch("/rest/v1/" + table + "?id=in.(" + inList + ")", { method: "DELETE" });
        if (!r.ok) return false;
      }
      const next = {};
      for (const id in cur) next[id] = sbRowString(cur[id]);
      sbSyncedRows[k] = next;
    }
    return true;
  }
  function startCloudPoll() {
    if (cloudPollTimer) return;
    cloudPollTimer = setInterval(async () => {
      if (!serverMode || !serverToken || downloadingBiz || bizPushing) return;
      try {
        const meta = await sbSyncMeta();
        if (meta.sig && sbSyncSig && meta.sig !== sbSyncSig) {
          const changed = await downloadBizFromServer();
          if (changed && !dashboardAppEl.hidden) renderAllBusiness();
        } else if (meta.sig) { sbSyncSig = meta.sig; bizVersion = meta.maxTs; }
        refreshServerUsers();
      } catch (e) {}
    }, 20000);
  }
  function ensureServerSocket() {
    // Supabase is reached over HTTPS fetch, so there is no socket to open.
    // A ready dummy keeps existing callers (auth/resume) working unchanged.
    return Promise.resolve({ readyState: 1 });
  }
  async function rpc(method, payload, timeoutMs) {
    const d = payload || {};
    try { return await sbRpc(method, d); } catch (e) { return { ok: false, err: "server" }; }
  }
  function sbErrMsg(j) { return String((j && (j.msg || j.message || j.error_description || j.error)) || "").toLowerCase(); }
  async function sbRpc(method, d) {
    if (method === "signup") {
      const email = cleanEmailLocal(d.email);
      const username = cleanEmailLocal(d.username);
      if (email.indexOf("@") === -1 || !USERNAME_RE.test(username)) return { ok: false, err: "badinput" };
      const r = await sbFetch("/auth/v1/signup", { method: "POST", noAuth: true, body: { email: email, password: String(d.password || "") } });
      const j = r.json || {};
      if (!r.ok) {
        const msg = sbErrMsg(j);
        if (msg.includes("already") || msg.includes("registered")) return { ok: false, err: "exists" };
        return { ok: false, err: "server" };
      }
      if (j.user && Array.isArray(j.user.identities) && j.user.identities.length === 0) return { ok: false, err: "exists" };
      if (!j.session) return { ok: false, err: "confirm" };
      sbSetSession(j.session);
      const row = await sbEnsureProfile(j.session.user, { name: d.name, permissions: d.permissions, username: username });
      if (!row) return { ok: false, err: "server" };
      if (row.status !== "approved") { await sbSignOut(); return { ok: true, pending: true, profile: sbPubProfile(row), token: "" }; }
      if (row.active === false) { await sbSignOut(); return { ok: false, err: "disabled" }; }
      return { ok: true, pending: false, profile: sbPubProfile(row), token: serverToken };
    }
    if (method === "login") {
      let email = cleanEmailLocal(d.email);
      if (email.indexOf("@") === -1) {
        if (!USERNAME_RE.test(email)) return { ok: false, err: "badpass" };
        email = await sbLookupEmailByUsername(email);
        if (!email) return { ok: false, err: "badpass" };
      }
      const r = await sbFetch("/auth/v1/token?grant_type=password", { method: "POST", noAuth: true, body: { email: email, password: String(d.password || "") } });
      const j = r.json || {};
      if (!r.ok || !j.access_token) {
        const msg = sbErrMsg(j);
        if (msg.includes("email not confirmed")) return { ok: false, err: "confirm" };
        if (msg.includes("invalid") || msg.includes("credentials")) return { ok: false, err: "badpass" };
        return { ok: false, err: "server" };
      }
      sbSetSession(j);
      const row = await sbEnsureProfile(j.user, {});
      if (!row) return { ok: false, err: "server" };
      if (row.status !== "approved") { await sbSignOut(); return { ok: false, err: "pending" }; }
      if (row.active === false) { await sbSignOut(); return { ok: false, err: "disabled" }; }
      return { ok: true, profile: sbPubProfile(row), token: serverToken };
    }
    if (method === "forgot") {
      let email = cleanEmailLocal(d.email);
      if (email.indexOf("@") === -1) {
        if (!USERNAME_RE.test(email)) return { ok: false, err: "badinput" };
        email = await sbLookupEmailByUsername(email);
      }
      if (email && email.indexOf("@") !== -1) {
        try { await sbFetch("/auth/v1/recover", { method: "POST", noAuth: true, body: { email: email } }); } catch (e) {}
      }
      return { ok: true };
    }
    if (method === "resume") {
      const tok = await sbEnsureToken(false);
      const s = sbLoadSession();
      if (!tok || !s || !s.user) return { ok: false, err: "session" };
      const row = await sbFetchProfileById(s.user.id);
      if (!row || row.status !== "approved" || row.active === false) return { ok: false, err: "session" };
      return { ok: true, profile: sbPubProfile(row) };
    }
    if (method === "logout") { await sbSignOut(); return { ok: true }; }
    if (method === "listUsers") {
      const me = await sbCurrentRow();
      if (!me) return { ok: false, err: "session" };
      const rows = await sbListProfileRows();
      if (!rows) return { ok: false, err: "server" };
      const list = me.role === "owner" ? rows : rows.filter(x => x.id === me.id);
      return { ok: true, users: list.map(sbPubProfile) };
    }
    if (method === "adminCreateUser") {
      const me = await sbCurrentRow();
      if (!me || me.role !== "owner") return { ok: false, err: "forbidden" };
      const email = cleanEmailLocal(d.email);
      const username = cleanEmailLocal(d.username);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !USERNAME_RE.test(username)) return { ok: false, err: "invalid" };
      if (await sbFetchProfileByEmail(email)) return { ok: false, err: "exists" };
      if (await sbFetchProfileByUsername(username)) return { ok: false, err: "exists" };
      const r = await sbFetch("/auth/v1/signup", { method: "POST", noAuth: true, body: { email: email, password: String(d.password || "") } });
      const j = r.json || {};
      const au = j.user || (j && j.id ? j : null);
      if (!r.ok || !au || !au.id) return { ok: false, err: "server" };
      if (Array.isArray(au.identities) && au.identities.length === 0) return { ok: false, err: "exists" };
      const row = { id: au.id, email: email, username: username, name: String(d.name || "").trim(), role: d.role === "admin" ? "admin" : "user", status: "approved", active: d.active !== false, permissions: Array.isArray(d.permissions) ? d.permissions.slice(0, 64) : [] };
      const ins = await sbAuthedFetch("/rest/v1/profiles", { method: "POST", body: row });
      if (!ins.ok) return { ok: false, err: "server" };
      const rows = await sbListProfileRows();
      return { ok: true, users: (rows || []).map(sbPubProfile) };
    }
    if (method === "updateUser") {
      const me = await sbCurrentRow();
      if (!me || me.role !== "owner") return { ok: false, err: "forbidden" };
      const target = await sbFetchProfileByEmail(cleanEmailLocal(d.targetEmail));
      if (!target) return { ok: false, err: "nouser" };
      const newEmail = cleanEmailLocal(d.email) || target.email;
      const newUsername = cleanEmailLocal(d.username) || target.username || "";
      if (newUsername && !USERNAME_RE.test(newUsername)) return { ok: false, err: "invalid" };
      if (newUsername && newUsername !== (target.username || "")) {
        const clash = await sbFetchProfileByUsername(newUsername);
        if (clash && clash.id !== target.id) return { ok: false, err: "exists" };
      }
      if (target.id === me.id && d.active === false) return { ok: false, err: "selfdisable" };
      const patch = { name: String(d.name || target.name).trim() || target.name, email: newEmail, username: newUsername || null, active: d.active !== false, permissions: Array.isArray(d.permissions) ? d.permissions.slice(0, 64) : target.permissions };
      if (target.role !== "owner") patch.role = d.role === "admin" ? "admin" : "user";
      const r = await sbAuthedFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(target.id), { method: "PATCH", body: patch });
      if (!r.ok) return { ok: false, err: "server" };
      if (d.password) {
        if (target.id === me.id) {
          const tok = await sbEnsureToken(false);
          await sbFetch("/auth/v1/user", { method: "PUT", token: tok, body: { password: String(d.password) } });
        } else {
          // The publishable key cannot set another user's password (that
          // needs the service-role admin API) — email them a reset link.
          try { await sbFetch("/auth/v1/recover", { method: "POST", noAuth: true, body: { email: target.email } }); } catch (e) {}
        }
      }
      if (target.id === me.id && newEmail !== target.email) {
        const tok = await sbEnsureToken(false);
        if (tok) { await sbFetch("/auth/v1/user", { method: "PUT", token: tok, body: { email: newEmail } }); const s = sbLoadSession(); if (s && s.user) { s.user.email = newEmail; sbSaveSession(); } }
      }
      const after = await sbFetchProfileByEmail(newEmail);
      const rows = await sbListProfileRows();
      return { ok: true, users: (rows || []).map(sbPubProfile), profile: after ? sbPubProfile(after) : undefined };
    }
    if (method === "approveUser" || method === "rejectUser" || method === "setUserActive" || method === "deleteUser") {
      const me = await sbCurrentRow();
      if (!me || me.role !== "owner") return { ok: false, err: "forbidden" };
      const target = await sbFetchProfileByEmail(cleanEmailLocal(d.email));
      if (!target) return { ok: false, err: "nouser" };
      if (method === "approveUser") {
        const r = await sbAuthedFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(target.id), { method: "PATCH", body: { status: "approved" } });
        if (!r.ok) return { ok: false, err: "server" };
      } else if (method === "rejectUser") {
        if (target.status !== "pending") return { ok: false, err: "notpending" };
        const r = await sbAuthedFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(target.id), { method: "DELETE" });
        if (!r.ok) return { ok: false, err: "server" };
      } else if (method === "setUserActive") {
        const r = await sbAuthedFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(target.id), { method: "PATCH", body: { active: d.active !== false } });
        if (!r.ok) return { ok: false, err: "server" };
      } else {
        if (target.id === me.id) return { ok: false, err: "self" };
        const r = await sbAuthedFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(target.id), { method: "DELETE" });
        if (!r.ok) return { ok: false, err: "server" };
      }
      const rows = await sbListProfileRows();
      return { ok: true, users: (rows || []).map(sbPubProfile) };
    }
    return { ok: false, err: "unknown" };
  }
  async function downloadBizFromServer() {
    if (downloadingBiz || !serverToken) return false;
    downloadingBiz = true;
    let changed = false;
    try {
      const all = await sbDownloadAll();
      if (!all) return false;
      if (!(all.total === 0 && all.stateEmpty)) {
        const db = Object.assign({}, all.state);
        for (const k in SB_COLLECTIONS) db[k] = (all.rowsByKey[k] || []).map(r => r.payload);
        bizDB = normalizeDB(db);
        const snap = sbSnapshotFromSplit(sbSplitBiz(bizDB));
        sbSyncedRows = snap.rows;
        sbSyncedState = snap.state;
        try { localStorage.setItem(bizKey(), JSON.stringify(bizDB)); } catch (e) {}
        changed = true;
        const meta = await sbSyncMeta();
        sbSyncSig = meta.sig; bizVersion = meta.maxTs;
      } else {
        if (!bizDB) loadBizDB();
        sbSyncedRows = {};
        sbSyncedState = "{}";
        serverBizReady = true;
        await pushBizToServer();
        const meta = await sbSyncMeta();
        sbSyncSig = meta.sig; bizVersion = meta.maxTs;
      }
      return changed;
    } catch (e) { return false; }
    finally { downloadingBiz = false; }
  }
  function scheduleServerPush() {
    if (!serverMode || !serverBizReady || !serverToken || !currentUser) return;
    clearTimeout(bizPushTimer);
    bizPushTimer = setTimeout(() => { pushBizToServer(); }, 900);
  }
  async function pushBizToServer() {
    if (!serverToken || !bizDB || bizPushing) { if (bizPushing) bizPushAgain = true; return false; }
    bizPushing = true;
    let okPush = false;
    try {
      okPush = await sbPushDiff();
      if (okPush) { const meta = await sbSyncMeta(); sbSyncSig = meta.sig; bizVersion = meta.maxTs; }
      return okPush;
    } catch (e) { return false; }
    finally {
      bizPushing = false;
      if (bizPushAgain) { bizPushAgain = false; scheduleServerPush(); }
    }
  }
  async function refreshServerUsers() {
    if (!serverMode || !serverToken) return null;
    try {
      const r = await rpc("listUsers", { token: serverToken });
      if (r && r.ok) { serverUsersCache = r.users; renderUsers(); return r.users; }
    } catch (e) {}
    return null;
  }
  async function enterServerSession(res) {
    serverMode = true;
    serverToken = res.token || serverToken;
    bizVersion = res.bizVersion || 0;
    const user = serverProfileToUser(res.profile);
    saveSession(user);
    await downloadBizFromServer();
    serverBizReady = true;
    showDashboard(user);
    startCloudPoll();
    refreshServerUsers();
  }
  async function resumeServerSession(session) {
    try {
      const sock = await ensureServerSocket();
      if (!sock) return false;
      serverToken = session.token;
      const res = await rpc("resume", { token: session.token }, 15000);
      if (!res || !res.ok) { serverToken = null; clearSession(); return false; }
      serverMode = true;
      bizVersion = res.bizVersion || 0;
      await downloadBizFromServer();
      serverBizReady = true;
      showDashboard(serverProfileToUser(res.profile));
      startCloudPoll();
      refreshServerUsers();
      return true;
    } catch (e) { serverToken = null; return false; }
  }
  async function tryServerAuth() {
    let sock = null;
    try { sock = await ensureServerSocket(); } catch (e) { sock = null; }
    if (!sock) { serverUnreachableSeen = true; return false; }
    const email = emailInput.value.trim().toLowerCase();
    try {
      if (mode === "signup") {
        // Supabase Auth creates the account; the profile starts pending
        // until the Master approves it (except the one-time Master signup
        // for MASTER_EMAIL when no Owner exists yet — see sbEnsureProfile).
        try { if (sock && typeof sock.proveDev === "function") await sock.proveDev(); } catch (e) {}
        let initialBiz = "";
        try { const raw = localStorage.getItem(bizKey()); if (raw && raw.length < 900000) initialBiz = raw; } catch (e) {}
        const res = await rpc("signup", { name: nameInput.value.trim(), email: email, username: usernameInput.value.trim().toLowerCase(), password: passwordInput.value, permissions: ["invoices", "quotations"], initialBiz: initialBiz });
        if (!res || !res.ok) {
          if (res && res.err === "exists") { setFieldError(emailInput, $("emailErrorEl"), "An account with this email or username already exists. Try signing in."); shakeCard(); return true; }
          if (res && res.err === "confirm") { showBanner("Account created in Supabase, but email confirmation is still pending and blocks sign-in. In the Supabase dashboard turn off \"Confirm email\" (Authentication \u2192 Providers \u2192 Email), then create the account again.", "error"); return true; }
          if (res && res.err === "badinput") { setFieldError(usernameInput, $("usernameErrorEl"), "Please choose a valid username (3-30 characters: letters, numbers, . _ -) and enter a valid email address."); shakeCard(); return true; }
          if (res && res.err === "busy") { showBanner("Too many attempts \u2014 please wait a minute and try again.", "error"); return true; }
          return false;
        }
        if (res.pending) {
          setMode("login");
          emailInput.value = email;
          showBanner("Account created for " + email + ". The Master (Owner) must approve it first \u2014 after approval you can sign in with the same email or username and password on any phone or computer.", "success");
          showToast("Waiting for Owner approval.");
          return true;
        }
        await enterServerSession(res);
        showToast("Account created \u2014 welcome, " + res.profile.name.split(/\s+/)[0] + "!");
        return true;
      }
      const res = await rpc("login", { email: email, password: passwordInput.value });
      if (!res || !res.ok) {
        if (res && res.err === "pending") {
          showBanner("Your account is waiting for the Master (Owner)\u2019s approval. Please try signing in again after the Master approves it.", "error");
          shakeCard(); return true;
        }
        if (res && res.err === "disabled") {
          showBanner("This account has been disabled. Please contact your administrator.", "error");
          shakeCard(); return true;
        }
        if (res && res.err === "confirm") {
          showBanner("This account\u2019s email is not confirmed yet. Please confirm it from the email Supabase sent, or ask the Master to turn off \"Confirm email\" in the Supabase dashboard (Authentication \u2192 Providers \u2192 Email).", "error");
          shakeCard(); return true;
        }
        if (res && (res.err === "badpass" || res.err === "busy")) {
          showBanner("Incorrect email/username or password. Please try again.", "error");
          setFieldError(passwordInput, $("passwordErrorEl"), "Incorrect email/username or password.");
          shakeCard(); return true;
        }
        if (res && res.err === "nouser") serverNoUserSeen = true;
        return false;
      }
      await enterServerSession(res);
      showToast("Welcome back, " + res.profile.name.split(/\s+/)[0] + "!");
      return true;
    } catch (e) { serverUnreachableSeen = true; return false; }
  }
  function nextNumber(kind) {
    const prefix = kind === "invoice" ? "INV" : kind === "quotation" ? "QUO" : kind === "po" ? "PO" : kind === "adv" ? "ADV" : kind === "pf" ? "PF" : "GRN";
    const n = bizDB.seq[kind]++;
    return prefix + "-" + n;
  }
  function findStockByName(name) {
    const norm = String(name || "").trim().toLowerCase();
    return bizDB.stock.find(s => String(s.name).trim().toLowerCase() === norm) || null;
  }
  function applyStock(items, sign) {
    (items || []).forEach(it => {
      const st = findStockByName(it.name);
      if (st) {
        st.qty = Math.max(0, (Number(st.qty) || 0) + sign * (Number(it.qty) || 0));
      } else if (sign > 0) {
        bizDB.stock.push({
          id: "stk" + Date.now() + Math.floor(Math.random() * 1e6),
          name: it.name, sku: "AUTO-" + (bizDB.stock.length + 1),
          qty: Number(it.qty) || 0, price: Number(it.rate) || 0, reorder: 5
        });
      }
    });
  }
  function stockErrorFor(items) {
    for (const it of items) {
      const st = findStockByName(it.name);
      if (st && (Number(it.qty) || 0) > (Number(st.qty) || 0)) {
        return 'Not enough stock for "' + it.name + '". Available: ' + st.qty + ", requested: " + it.qty + ".";
      }
    }
    return null;
  }

  // ================= auth UI =================
  function setMode(next) {
    mode = next;
    hideBanner();
    clearFieldError(nameInput, $("nameErrorEl"));
    clearFieldError(emailInput, $("emailErrorEl"));
    clearFieldError(usernameInput, $("usernameErrorEl"));
    clearFieldError(passwordInput, $("passwordErrorEl"));
    clearFieldError(confirmInput, $("confirmErrorEl"));

    const isLogin = mode === "login";
    const isSignup = mode === "signup";
    const isForgot = mode === "forgot";

    loginTabBtn.classList.toggle("active", isLogin);
    signupTabBtn.classList.toggle("active", isSignup);
    tabRowEl.style.display = isForgot ? "none" : "grid";

    nameFieldWrapEl.hidden = !isSignup;
    if ($("usernameFieldWrapEl")) $("usernameFieldWrapEl").hidden = !isSignup;
    const emailLabelEl = document.querySelector('label[for="emailInput"]');
    if (emailLabelEl) emailLabelEl.textContent = isSignup ? "Email address" : "Email address or username";
    emailInput.placeholder = isSignup ? "you@example.com" : "you@example.com or username";
    confirmFieldWrapEl.hidden = !isSignup;
    strengthWrapEl.classList.toggle("show", isSignup);
    passwordFieldWrapEl.hidden = isForgot;
    formRowEl.hidden = isForgot;
    $("forgotBtn").hidden = isSignup;
    socialSectionEl.hidden = isForgot;

    passwordInput.autocomplete = isSignup ? "new-password" : "current-password";

    if (isLogin) {
      formTitleEl.textContent = "Welcome back";
      formSubEl.textContent = "Enter your details to sign in to your account.";
      submitLabelEl.textContent = "Sign In";
      finePrintEl.textContent = "Same email or username + password works on phone and computer \u2014 your account and company data are shared on this system\u2019s server. (The GitHub copy keeps data in that browser only.)";
    } else if (isSignup) {
      formTitleEl.textContent = "Create your account";
      formSubEl.textContent = "Join in under a minute. No credit card needed.";
      submitLabelEl.textContent = "Create Account";
      finePrintEl.textContent = "By creating an account you agree to the Terms & Privacy Policy. New accounts need the Master (Owner)\u2019s approval before they can sign in.";
      updateStrength();
    } else {
      formTitleEl.textContent = "Reset your password";
      formSubEl.textContent = "Enter your email address or username and we’ll send you a reset link.";
      submitLabelEl.textContent = "Send Reset Link";
      finePrintEl.textContent = "For your privacy, we always show the same message — whether or not an account exists.";
    }
    setTimeout(() => (isSignup ? nameInput : emailInput).focus(), 60);
  }
  loginTabBtn.addEventListener("click", () => setMode("login"));
  signupTabBtn.addEventListener("click", () => setMode("signup"));
  $("forgotBtn").addEventListener("click", () => setMode("forgot"));

  function wireToggle(btnId, inputEl) {
    $(btnId).addEventListener("click", () => {
      const show = inputEl.type === "password";
      inputEl.type = show ? "text" : "password";
      $(btnId).textContent = show ? "Hide" : "Show";
      inputEl.focus();
    });
  }
  wireToggle("togglePasswordBtn", passwordInput);
  wireToggle("toggleConfirmBtn", confirmInput);

  passwordInput.addEventListener("keyup", (e) => {
    const on = e.getModifierState && e.getModifierState("CapsLock");
    capsWarnEl.classList.toggle("show", !!on);
  });
  passwordInput.addEventListener("blur", () => capsWarnEl.classList.remove("show"));

  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

  function passwordScore(v) {
    let s = 0;
    if (v.length >= 8) s++;
    if (v.length >= 12) s++;
    if (/[a-z]/.test(v) && /[A-Z]/.test(v)) s++;
    if (/\d/.test(v)) s++;
    if (/[^A-Za-z0-9]/.test(v)) s++;
    return Math.min(s, 4);
  }
  function updateStrength() {
    const v = passwordInput.value;
    const score = passwordScore(v);
    const labels = ["", "Weak — add more characters", "Fair — mix cases, numbers & symbols", "Good — almost there", "Strong password ✓"];
    for (let i = 1; i <= 4; i++) {
      $("sBar" + i + "El").className = "sBar" + (i <= score ? " on" + score : "");
    }
    $("strengthTextEl").textContent = v ? labels[score] : "Use at least 8 characters with a mix of letters and numbers.";
    $("strengthTextEl").style.color = score >= 3 ? "#15803d" : score === 2 ? "#b45309" : "";
  }
  passwordInput.addEventListener("input", () => {
    if (mode === "signup") updateStrength();
    clearFieldError(passwordInput, $("passwordErrorEl"));
  });
  confirmInput.addEventListener("input", () => clearFieldError(confirmInput, $("confirmErrorEl")));
  emailInput.addEventListener("input", () => clearFieldError(emailInput, $("emailErrorEl")));
  nameInput.addEventListener("input", () => clearFieldError(nameInput, $("nameErrorEl")));

  function validate() {
    let ok = true;
    hideBanner();
    if (mode === "signup" && nameInput.value.trim().length < 2) {
      setFieldError(nameInput, $("nameErrorEl"), "Please enter your full name."); ok = false;
    }
    if (!emailInput.value.trim()) {
      setFieldError(emailInput, $("emailErrorEl"), mode === "signup" ? "Please enter your email address." : "Please enter your email address or username."); ok = false;
    } else if (mode === "signup" ? !emailOk(emailInput.value) : !identifierOk(emailInput.value)) {
      setFieldError(emailInput, $("emailErrorEl"), mode === "signup" ? "That doesn’t look like a valid email address." : "That doesn’t look like a valid email address or username (username: 3-30 characters - letters, numbers, . _ -)."); ok = false;
    }
    if (mode === "signup" && !USERNAME_RE.test(usernameInput.value.trim().toLowerCase())) {
      setFieldError(usernameInput, $("usernameErrorEl"), "Username is required: 3-30 characters, letters, numbers, . _ - . You will sign in with this username."); ok = false;
    }
    if (mode === "login") {
      if (!passwordInput.value) {
        setFieldError(passwordInput, $("passwordErrorEl"), "Please enter your password."); ok = false;
      }
    } else if (mode === "signup") {
      const v = passwordInput.value;
      if (v.length < 8) {
        setFieldError(passwordInput, $("passwordErrorEl"), "Password must be at least 8 characters."); ok = false;
      } else if (!/[a-zA-Z]/.test(v) || !/\d/.test(v)) {
        setFieldError(passwordInput, $("passwordErrorEl"), "Include at least one letter and one number."); ok = false;
      }
      if (confirmInput.value !== v) {
        setFieldError(confirmInput, $("confirmErrorEl"), "Passwords don’t match."); ok = false;
      }
    }
    return ok;
  }

  function setLoading(on) {
    submitBtn.disabled = on;
    spinnerEl.classList.toggle("show", on);
    if (!on) submitLabelEl.textContent = mode === "forgot" ? "Send Reset Link" : mode === "signup" ? "Create Account" : "Sign In";
    else submitLabelEl.textContent = mode === "forgot" ? "Sending…" : mode === "signup" ? "Creating account…" : "Signing in…";
  }
  function shakeCard() {
    shellEl.classList.remove("shake");
    void shellEl.offsetWidth;
    shellEl.classList.add("shake");
  }

  authFormEl.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validate()) { shakeCard(); return; }
    setLoading(true);
    try {
      await delay(750);

      if (mode === "forgot") {
        const fres = await rpc("forgot", { email: emailInput.value });
        setLoading(false);
        if (fres && fres.ok) {
          showBanner("If an account exists for " + emailInput.value.trim() + ", a password reset link has been sent to the email linked to it.", "success");
          showToast("Password reset link sent (if the account exists).");
        } else {
          showBanner("If an account exists for " + emailInput.value.trim() + ", a password reset link has been sent to it. (Browser-only version: no email is actually sent.)", "success");
          showToast("Reset request noted. (Browser-only version: no email is sent.)");
        }
        return;
      }

      if (mode === "login" || mode === "signup") {
        const handled = await tryServerAuth();
        if (handled) return;
      }

      const email = emailInput.value.trim().toLowerCase();

      if (mode === "signup") {
        if (findUser(email)) {
          setLoading(false);
          setFieldError(emailInput, $("emailErrorEl"), "An account with this email already exists. Try signing in.");
          shakeCard();
          return;
        }
        const signupUsername = usernameInput.value.trim().toLowerCase();
        if (loadUsers().some(u => (u.username || "").toLowerCase() === signupUsername)) {
          setLoading(false);
          setFieldError(usernameInput, $("usernameErrorEl"), "This username is already taken. Try signing in with it, or choose another.");
          shakeCard();
          return;
        }
        const isFirstUser = loadUsers().length === 0;
        const user = {
          name: nameInput.value.trim(),
          email: email,
          username: signupUsername,
          passHash: await hashPassword(passwordInput.value),
          role: isFirstUser ? "owner" : "user",
          permissions: isFirstUser ? ALL_PERM_IDS.slice() : ["invoices", "quotations"],
          active: true,
          createdBy: "self-signup",
          createdAt: Date.now()
        };
        const users = loadUsers();
        users.push(user);
        saveUsers(users);
        saveSession(user);
        setLoading(false);
        showDashboard(user);
        showToast("Account created — welcome, " + user.name.split(/\s+/)[0] + "!");
        return;
      }

      const user = findUserByLoginId(email);
      const hash = await hashPassword(passwordInput.value);
      if (!user || user.passHash !== hash) {
        setLoading(false);
        if (serverNoUserSeen) showBanner("No shared account found for this email on the server yet. If you are the Master: open this link (" + perchancePageLink() + ") in the editor while logged in as the generator owner and Create Account once \u2014 that becomes the Master account. Everyone else: Create Account on this link and wait for the Master\u2019s approval, then sign in on any device. Accounts made on the GitHub copy cannot log in here.", "error");
        else if (serverUnreachableSeen) showBanner("Could not reach the shared server (internet/browser connection issue). Open this page directly in Chrome or Safari at " + perchancePageLink() + " and try again \u2014 in-app browsers (e.g. inside Facebook/WhatsApp) and the GitHub copy cannot reach the shared accounts, so login works only in a full browser on this link. If you opened this from an old home-screen icon or bookmark, delete it first, then open the Perchance link above in Chrome/Safari.", "error");
        else showBanner("Incorrect email/username or password. Please try again, or create an account if you are new here.", "error");
        setFieldError(passwordInput, $("passwordErrorEl"), "Incorrect email/username or password.");
        shakeCard();
        return;
      }
      if (user.active === false) {
        setLoading(false);
        showBanner("This account has been disabled. Please contact your administrator.", "error");
        shakeCard();
        return;
      }
      saveSession(user);
      setLoading(false);
      showDashboard(user);
      showToast("Welcome back, " + user.name.split(/\s+/)[0] + "!");
    } finally {
      if (submitBtn.disabled) setLoading(false);
    }
  });

  document.querySelectorAll(".socialBtn").forEach(btn => {
    btn.addEventListener("click", () => {
      showToast(btn.dataset.provider + " sign-in is not connected in this browser-only version — please sign in with your email account.");
    });
  });

  // ================= dashboard =================
  function initialsOf(name) {
    return (name || "?").trim().split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase() || "?";
  }

  function hasPerm(p) {
    if (!currentUser) return false;
    if (currentUser.role === "owner") return true;
    return (currentUser.permissions || []).includes(p);
  }
  function applyPermissions() {
    if (!currentUser) return;
    document.querySelectorAll("[data-perm]").forEach(node => {
      node.hidden = !hasPerm(node.dataset.perm);
    });
    const docsBtn = $("documentsNavBtn");
    if (docsBtn) docsBtn.hidden = !hasPerm("invoices") && !hasPerm("quotations") && !hasPerm("pf") && !hasPerm("adv");
    setDocTab(currentDocTab);
  }
  const DOC_TAB_PERM = { invoices: "invoices", quotations: "quotations", accessories: "quotations", pf: "pf", adv: "adv" };
  function accessibleDocTab() {
    if (hasPerm("invoices")) return "invoices";
    if (hasPerm("quotations")) return "quotations";
    if (hasPerm("pf")) return "pf";
    if (hasPerm("adv")) return "adv";
    return null;
  }
  function syncQuoPanelChrome() {
    const acc = quoKindFilter === "acc";
    const t = $("quoPanelTitleEl"); if (t) t.textContent = acc ? "Accessories Quotations" : "Quotations";
    const s = $("quoPanelSubEl"); if (s) s.textContent = acc ? "Accessories quotations \u2014 one-page format, with its own Export / Import below." : "Prepare price quotations and convert accepted ones into invoices in one click.";
    const nb = $("newQuotationBtn"); if (nb) nb.textContent = acc ? "+ New Accessories Quotation" : "+ New Quotation";
    const eb = $("quoExportBtn"); if (eb) eb.textContent = acc ? "Export Accessories" : "Export Quotations";
    const ib = $("quoImportBtn"); if (ib && ib.firstChild) ib.firstChild.textContent = acc ? "Import Accessories" : "Import";
    const kr = $("quoKindRow"); if (kr) kr.hidden = acc;
    const hint = $("quoExportHintEl");
    if (hint) hint.innerHTML = acc ? "Export downloads an <b>accessories_quotations_export</b> JSON file \u2014 Import reads it back in (existing quotation numbers are updated, new ones added)." : "Export downloads a <b>quotations_export</b> JSON file \u2014 Import reads that same file back in (existing quotation numbers are updated, new ones added).";
  }
  function setDocTab(tab) {
    const fallback = accessibleDocTab();
    if (!fallback) return;
    if (!DOC_TAB_PERM[tab]) tab = fallback;
    if (!hasPerm(DOC_TAB_PERM[tab])) tab = fallback;
    currentDocTab = tab;
    if (tab === "accessories") quoKindFilter = "acc";
    else if (tab === "quotations") quoKindFilter = "lap";
    const invPanel = $("section-invoices"), quoPanel = $("section-quotations");
    if (invPanel) invPanel.hidden = tab !== "invoices";
    if (quoPanel) quoPanel.hidden = tab !== "quotations" && tab !== "accessories";
    const pfPanel = $("section-pf"), advPanel = $("section-adv");
    if (pfPanel) pfPanel.hidden = tab !== "pf";
    if (advPanel) advPanel.hidden = tab !== "adv";
    document.querySelectorAll("[data-doc-tab]").forEach(b => {
      const on = b.dataset.docTab === tab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    syncQuoPanelChrome();
    if (currentSection === "documents") {
      const ph = { invoices: "Search invoices\u2026", quotations: "Search quotations\u2026", accessories: "Search accessories quotations\u2026", pf: "Search proformas\u2026", adv: "Search advances\u2026" };
      $("dashSearchInput").placeholder = ph[tab] || "Search documents\u2026";
    }
  }
  function showDocuments(tab) {
    if (tab) setDocTab(tab);
    showSection("documents");
  }
  document.querySelectorAll("[data-doc-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      setDocTab(btn.dataset.docTab);
      if (currentSection === "documents") renderAllBusiness();
    });
  });
  function requirePerm(p, actionLabel) {
    if (hasPerm(p)) return true;
    showToast("You don't have permission to " + (actionLabel || "do that") + ". Ask an administrator.");
    return false;
  }

  function paintUser() {
    if (!currentUser) return;
    const initials = initialsOf(currentUser.name);
    const first = currentUser.name.trim().split(/\s+/)[0] || "there";
    document.querySelectorAll(".js-user-name").forEach(el => el.textContent = currentUser.name);
    document.querySelectorAll(".js-user-email").forEach(el => el.textContent = currentUser.username || currentUser.email);
    document.querySelectorAll(".js-user-first").forEach(el => el.textContent = first);
    document.querySelectorAll(".js-user-initials").forEach(el => el.textContent = initials);
    const roleLabel = currentUser.role === "owner" ? "Owner" : currentUser.role === "admin" ? "Admin" : "User";
    document.querySelectorAll(".js-user-role").forEach(el => el.textContent = roleLabel);
    $("settingsNameInput").value = currentUser.name;
    $("settingsEmailInput").value = currentUser.email;
  }

  function animateCounters() {
    document.querySelectorAll("[data-count]").forEach(el => {
      const target = parseFloat(el.dataset.count) || 0;
      const money = el.dataset.money === "1";
      const dur = 950;
      const start = performance.now();
      function tick(now) {
        const p = Math.min((now - start) / dur, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        const val = target * eased;
        el.textContent = money ? fmtShort(val) : Math.round(val);
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  function playOverviewAnimations() {
    animateCounters();
    document.querySelectorAll(".progFill").forEach(bar => { bar.style.width = "0"; });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.querySelectorAll(".progFill").forEach(bar => { bar.style.width = bar.dataset.w + "%"; });
    }));
    const chartWrap = $("chartWrapEl");
    chartWrap.classList.remove("chartPlay");
    void chartWrap.offsetWidth;
    chartWrap.classList.add("chartPlay");
  }

  function showDashboard(user) {
    const record = serverMode ? user : (findUser(user.email) || user);
    currentUser = Object.assign({}, record, { permissions: (record.permissions || []).slice() });
    pageWrapEl.hidden = true;
    dashboardAppEl.hidden = false;

    const hour = new Date().getHours();
    $("greetTimeEl").textContent = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    $("dashDateEl").textContent = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

    loadBizDB();
    loadCompanyInputs();
    loadDocFormatInputs();
    paintCompanyLogos();
    paintUser();
    loadPrefs();
    resetAllEditors();
    setFormDateDefaults();
    renderAllBusiness();
    showSection("overview");
    window.scrollTo({ top: 0 });
  }

  function showLogin() {
    dashboardAppEl.hidden = true;
    $("printModalEl").hidden = true;
    pageWrapEl.hidden = false;
    currentUser = null;
    bizDB = null;
    passwordInput.value = "";
    confirmInput.value = "";
    capsWarnEl.classList.remove("show");
    window.scrollTo({ top: 0 });
  }

  function doLogout() {
    if (serverMode && serverToken) {
      try { rpc("logout", { token: serverToken }, 5000).catch(() => {}); } catch (e) {}
    }
    serverMode = false;
    serverBizReady = false;
    serverToken = null;
    clearSession();
    showLogin();
    setMode("login");
    showToast("You’ve been logged out. See you soon!");
  }
  document.querySelectorAll(".js-logout").forEach(btn => btn.addEventListener("click", doLogout));

  // ---- sections / nav ----
  const SECTION_TITLES = {
    overview: "Overview",
    documents: "Documents", stock: "Stock Management",
    grn: "GRN", serial: "Serial Number Check", dailysales: "Daily Sales", customers: "Customers", categories: "Categories", reps: "Sales Reps", suppliers: "Suppliers",
    po: "Purchase Orders", adv: "Advance Receipts", pf: "Proforma Invoices", staff: "Staff Management", setoff: "Supplier Set-off", purchases: "Purchases",
    cheques: "Cheques Update", warranty: "Warranty", users: "Team Users", settings: "Settings"
  };
  const SECTION_SEARCH = {
    stock: "Search stock…", grn: "Search GRNs…", cheques: "Search cheques…", warranty: "Search serial, customer…", users: "Search users…",
    customers: "Search customers…", suppliers: "Search suppliers…", categories: "Search categories…", reps: "Search sales reps…", dailysales: "Search daily sales…",
    po: "Search purchase orders…", adv: "Search advances…", pf: "Search proformas…", staff: "Search staff…", setoff: "Search set-offs…", purchases: "Search purchases…"
  };
  function showSection(name) {
    if (name === "invoices" || name === "quotations" || name === "accessories" || name === "accquotations" || name === "pf" || name === "adv") {
      setDocTab(name === "accquotations" ? "accessories" : name);
      name = "documents";
    }
    if (name === "documents") {
      if (!hasPerm("invoices") && !hasPerm("quotations") && !hasPerm("pf") && !hasPerm("adv")) {
        showToast("You don't have permission to open this section.");
        name = "overview";
      }
    } else {
      const need = SECTION_PERM[name];
      if (need && !hasPerm(need)) {
        showToast("You don't have permission to open this section.");
        name = "overview";
      }
    }
    currentSection = name;
    Object.keys(SECTION_TITLES).forEach(s => {
      const el = $("section-" + s);
      if (el) el.hidden = s !== name;
    });
    document.querySelectorAll(".sideNavBtn").forEach(b => {
      b.classList.toggle("active", b.dataset.section === name);
    });
    $("dashPageTitleEl").textContent = SECTION_TITLES[name] || name;
    $("dashSearchInput").value = "";
    $("dashSearchInput").placeholder = SECTION_SEARCH[name] || "Search…";
    if (name === "documents") setDocTab(currentDocTab);
    if (name === "overview") playOverviewAnimations();
    if (typeof renderAllBusiness === "function" && bizDB) renderAllBusiness();
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll(".sideNavBtn").forEach(btn => {
    btn.addEventListener("click", () => showSection(btn.dataset.section));
  });
  $("topAvatarEl").addEventListener("click", () => showSection("settings"));
  $("bellBtnEl").addEventListener("click", () => {
    const pending = bizDB ? bizDB.cheques.filter(c => c.status === "Pending").length : 0;
    const low = bizDB ? bizDB.stock.filter(s => (Number(s.qty) || 0) <= (Number(s.reorder) || 0)).length : 0;
    showToast("Alerts: " + pending + " cheque(s) pending · " + low + " low-stock item(s).");
  });
  $("dashSearchInput").addEventListener("input", () => {
    renderAllBusiness();
  });
  function searchQueryFor(section) {
    const sec = section === "accessories" ? "quotations" : section;
    const tabNow = currentDocTab === "accessories" ? "quotations" : currentDocTab;
    const isDocSec = sec === "invoices" || sec === "quotations" || sec === "pf" || sec === "adv";
    const active = isDocSec
      ? ((currentSection === "documents" && tabNow === sec) || currentSection === sec)
      : currentSection === section;
    return active ? ($("dashSearchInput").value || "").trim().toLowerCase() : "";
  }

  // ---- small DOM builders ----
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function miniBtn(text, cls, onClick) {
    const b = el("button", "miniBtn " + (cls || ""), text);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }
  function statusSelect(current, options, onChange) {
    const sel = el("select", "statusSelect");
    options.forEach(o => {
      const opt = el("option", "", o);
      opt.value = o;
      if (o === current) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener("change", () => onChange(sel.value));
    return sel;
  }
  function pillFor(status) {
    const map = {
      Paid: "pillPaid", Unpaid: "pillUnpaid", Partial: "pillPartial",
      Draft: "pillDraft", Sent: "pillSent", Accepted: "pillAccepted", Converted: "pillConverted",
      Pending: "pillPending", Cleared: "pillCleared", Bounced: "pillBounced",
      Hold: "pillHold", Stopped: "pillStopped",
      Received: "pillReceived", Active: "pillActive", Expired: "pillExpired"
    };
    return el("span", "pill " + (map[status] || "pillDraft"), status);
  }

  // ================= KPIs + activity =================
  function renderKPIs() {
    if (!bizDB) return;
    const paid = bizDB.invoices.filter(i => i.status === "Paid");
    const unpaid = bizDB.invoices.filter(i => i.status !== "Paid");
    const revenue = paid.reduce((s, i) => s + (Number(i.total) || 0), 0);
    const outstanding = unpaid.reduce((s, i) => s + (Number(i.total) || 0), 0);
    const low = bizDB.stock.filter(s => (Number(s.qty) || 0) <= (Number(s.reorder) || 0));
    const quoPending = bizDB.quotations.filter(q => q.status === "Draft" || q.status === "Sent").length;

    $("kpiRevenueEl").dataset.count = revenue;
    $("kpiOutstandingEl").dataset.count = outstanding;
    $("kpiInvoicesEl").dataset.count = bizDB.invoices.length;
    $("kpiLowStockEl").dataset.count = low.length;
    $("kpiRevenueSub").textContent = paid.length + " paid invoice(s)";
    $("kpiOutstandingSub").textContent = unpaid.length + " unpaid / partial";
    $("kpiInvoicesSub").textContent = quoPending + " quotation(s) pending";
    $("kpiLowStockSub").textContent = low.length ? low.slice(0, 2).map(s => s.name).join(", ") + (low.length > 2 ? "…" : "") : "All stock healthy";
  }

  function renderActivity() {
    const wrap = $("activityListEl");
    wrap.innerHTML = "";
    if (!bizDB) return;
    const events = [];
    bizDB.invoices.forEach(i => events.push({
      ts: i.createdAt || 0, color: i.status === "Paid" ? "#16a34a" : "#d97706", initials: initialsOf(i.customer && i.customer.name),
      parts: [[i.customer && i.customer.name, true], [" invoice ", false], [i.number, true], [" · " + fmtMoney(i.total) + " (" + i.status + ")", false]],
      date: i.date
    }));
    bizDB.quotations.forEach(q => events.push({
      ts: q.createdAt || 0, color: "#0891b2", initials: initialsOf(q.customer && q.customer.name),
      parts: [[q.customer && q.customer.name, true], [" quotation ", false], [q.number, true], [" · " + fmtMoney(q.total), false]],
      date: q.date
    }));
    bizDB.grns.forEach(g => events.push({
      ts: g.createdAt || 0, color: "#7c3aed", initials: initialsOf(g.supplier),
      parts: [[g.supplier, true], [" GRN ", false], [g.number, true], [" received · " + fmtMoney(g.total), false]],
      date: g.date
    }));
    bizDB.cheques.forEach(c => events.push({
      ts: c.createdAt || 0, color: c.status === "Cleared" ? "#16a34a" : c.status === "Bounced" ? "#b91c1c" : "#d97706", initials: initialsOf(c.payer),
      parts: [[c.payer, true], [" cheque ", false], [c.number, true], [" · " + fmtMoney(c.amount) + " (" + c.status + ")", false]],
      date: c.date
    }));
    events.sort((a, b) => b.ts - a.ts);
    const top = events.slice(0, 5);
    if (!top.length) {
      wrap.appendChild(el("div", "emptyNote", "No business activity yet."));
      return;
    }
    top.forEach(ev => {
      const row = el("div", "activityItem");
      const av = el("div", "actAvatar", ev.initials);
      av.style.background = ev.color;
      const body = el("div");
      const text = el("div", "actText");
      ev.parts.forEach(([t, bold]) => {
        if (bold) text.appendChild(el("b", "", t));
        else text.appendChild(document.createTextNode(t));
      });
      body.appendChild(text);
      body.appendChild(el("div", "actTime", fmtDate(ev.date)));
      row.appendChild(av);
      row.appendChild(body);
      wrap.appendChild(row);
    });
  }

  function updateBadges() {
    if (!bizDB) return;
    const unpaid = bizDB.invoices.filter(i => i.status !== "Paid").length;
    const pendingChq = bizDB.cheques.filter(c => c.status === "Pending" || c.status === "Hold").length;
    const low = bizDB.stock.filter(s => (Number(s.qty) || 0) <= (Number(s.reorder) || 0)).length;
    const set = (id, n) => { const b = $(id); b.textContent = n; b.hidden = n === 0; };
    set("invCountBadgeEl", unpaid);
    const invCountEl = $("docTabInvCountEl"); if (invCountEl) invCountEl.textContent = bizDB.invoices.length;
    const quoCountEl = $("docTabQuoCountEl"); if (quoCountEl) quoCountEl.textContent = bizDB.quotations.filter(d => d.qkind !== "acc").length;
    const accCountEl = $("docTabAccCountEl"); if (accCountEl) accCountEl.textContent = bizDB.quotations.filter(d => d.qkind === "acc").length;
    const pfCountEl = $("docTabPfCountEl"); if (pfCountEl) pfCountEl.textContent = (bizDB.proformas || []).length;
    const advCountEl = $("docTabAdvCountEl"); if (advCountEl) advCountEl.textContent = (bizDB.advances || []).length;
    set("chqCountBadgeEl", pendingChq);
    set("stockCountBadgeEl", low);
  }

  function renderDatalists() {
    if (!bizDB) return;
    const fill = (id, values) => {
      const dl = $(id);
      dl.innerHTML = "";
      Array.from(new Set(values.filter(Boolean))).forEach(v => {
        const o = el("option");
        o.value = v;
        dl.appendChild(o);
      });
    };
    fill("stockNameList", bizDB.stock.map(s => s.name));
    fill("customerNameList", [
      ...(bizDB.customers || []).map(c => c.name),
      ...(bizDB.customers || []).map(c => c.code),
      ...bizDB.invoices.map(i => i.customer && i.customer.name),
      ...bizDB.quotations.map(q => q.customer && q.customer.name),
      ...bizDB.cheques.map(c => c.payer),
      ...bizDB.warranties.map(w => w.customer),
      ...bizDB.grns.map(g => g.supplier)
    ]);
    fill("invoiceNoList", [
      ...bizDB.invoices.map(i => i.number),
      ...bizDB.quotations.map(q => q.number)
    ]);
    fill("categoryNameList", (bizDB.categories || []).map(c => c.name));
    fill("supplierNameList", (bizDB.suppliers || []).map(s => s.name));
    if (typeof fillRepSelect === "function") fillRepSelect();
  }

  function renderAllBusiness() {
    if (!bizDB) return;
    renderKPIs();
    renderActivity();
    renderInvoices();
    renderQuotations();
    renderStock();
    renderCustomers();
    renderCategories();
    renderReps();
    renderSuppliersPage();
    if (typeof renderPos === "function") renderPos();
    if (typeof renderAdvs === "function") renderAdvs();
    if (typeof renderPfs === "function") renderPfs();
    if (typeof renderStaff === "function") renderStaff();
    if (typeof renderStaffAdv === "function") renderStaffAdv();
    if (typeof renderSalarySheet === "function") renderSalarySheet();
    if (typeof renderSetoff === "function") renderSetoff();
    if (typeof renderPurchases === "function") renderPurchases();
    renderGRNs();
    renderCheques();
    renderJobs();
    renderDatalists();
    updateBadges();
    renderUsers();
    applyPermissions();
    if (currentSection === "overview" && !dashboardAppEl.hidden) playOverviewAnimations();
  }

  // ================= document editors (invoice / quotation / GRN) =================
  function createSpecRow(spec) {
    const r = el("div", "specRow");
    const k = el("input", "specK"); k.type = "text"; k.placeholder = "Spec name (e.g. Processor)"; k.value = spec && spec.k ? spec.k : "";
    const v = el("input", "specV"); v.type = "text"; v.placeholder = "Value (e.g. Intel Core i5, 13th Gen)"; v.value = spec && spec.v ? spec.v : "";
    const up = el("button", "specBtn specUpBtn", "\u2191"); up.type = "button"; up.title = "Move up";
    const dn = el("button", "specBtn specDownBtn", "\u2193"); dn.type = "button"; dn.title = "Move down";
    const del = el("button", "specBtn specDelBtn", "\u00d7"); del.type = "button"; del.title = "Remove spec";
    r.appendChild(k); r.appendChild(v); r.appendChild(up); r.appendChild(dn); r.appendChild(del);
    return r;
  }
  function updateSpecToggle(row) {
    const btn = row.querySelector(".itSpecsToggle");
    const panel = row.querySelector(".itemSpecs");
    if (!btn || !panel) return;
    const n = row.querySelectorAll(".specRow").length;
    btn.textContent = (panel.hidden ? "\u25b8" : "\u25be") + " Specifications" + (n ? " (" + n + ")" : "");
  }
  function parseSpecLines(text) {
    const out = [];
    String(text || "").split(/\r?\n/).forEach(line => {
      const t = line.trim();
      if (!t) return;
      let k = "", v = "";
      if (t.includes("\t")) { const i = t.indexOf("\t"); k = t.slice(0, i).trim(); v = t.slice(i + 1).trim(); }
      else if (t.includes("|")) { const i = t.indexOf("|"); k = t.slice(0, i).trim(); v = t.slice(i + 1).trim(); }
      else if (t.includes(": ")) { const i = t.indexOf(": "); k = t.slice(0, i).trim(); v = t.slice(i + 2).trim(); }
      else if (t.includes(" - ")) { const i = t.indexOf(" - "); k = t.slice(0, i).trim(); v = t.slice(i + 3).trim(); }
      else if (t.includes("=")) { const i = t.indexOf("="); k = t.slice(0, i).trim(); v = t.slice(i + 1).trim(); }
      else { v = t; }
      if (k || v) out.push({ k: k, v: v });
    });
    return out;
  }
  const SPEC_ALIAS = {
    cpu: "processor", ram: "memory", "memory ram": "memory", ssd: "storage",
    "hard disk": "storage", hdd: "storage", gpu: "graphics", graphic: "graphics",
    "graphics card": "graphics", screen: "display", "display size": "display",
    "wi fi": "wireless", wifi: "wireless", "wi-fi": "wireless", os: "operating system",
    opertaing_system: "operating system", webcam: "camera",
    "hardware warranty": "hardware warranty", "service warranty": "service warranty",
    "i/o ports": "ports", port: "ports", "power adapter": "adapter", charger: "adapter",
    gift: "free", freebies: "free"
  };
  function specNormKey(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  }
  function specClean(s) {
    return String(s || "").replace(/ /g, " ").replace(/\s+/g, " ").trim();
  }
  function specMatcher() {
    const keys = defaultSpecKeys(), map = {};
    keys.forEach(k => { map[specNormKey(k)] = k; });
    const match = (k) => {
      const n = specNormKey(k);
      if (!n) return null;
      if (map[n]) return map[n];
      const a = SPEC_ALIAS[n] || SPEC_ALIAS[String(k).toLowerCase().trim()];
      if (a && map[a]) return map[a];
      for (const w of Object.keys(map)) {
        if (n.startsWith(w + " ") || (w.length > 4 && n === w + "s")) return map[w];
      }
      return null;
    };
    return { keys: keys, match: match };
  }
  function specJsonCands(o, c, d) {
    d = d || 0;
    if (d > 14 || o == null) return;
    if (Array.isArray(o)) { o.forEach(x => specJsonCands(x, c, d + 1)); return; }
    if (typeof o !== "object") return;
    const nm = o.name || o.label || o.key || o.title || o.attribute,
      vl = o.value != null ? o.value : o.values || o.terms || o.options || o.description;
    if (typeof nm === "string" && vl != null) {
      const v = Array.isArray(vl)
        ? vl.map(x => (typeof x === "string" ? x : (x && (x.name || x.value || x.label)) || "")).join(", ")
        : typeof vl === "string" || typeof vl === "number" ? String(vl) : "";
      if (v) c.push([specClean(nm), specClean(new DOMParser().parseFromString(v, "text/html").body.textContent)]);
    }
    Object.keys(o).forEach(k => {
      const v = o[k];
      if (typeof v === "string" && v.length < 500 && v.length > 1 && !/^https?:/.test(v))
        c.push([specClean(k.replace(/_/g, " ")), specClean(v)]);
      else if (typeof v === "string" && /<(table|tr|li|p)\b/i.test(v)) c.push(["__html", v]);
      else specJsonCands(v, c, d + 1);
    });
  }
  function specParseText(text) {
    const sm = specMatcher(), keys = sm.keys, match = sm.match;
    const names = keys
      .concat(Object.keys(SPEC_ALIAS).filter(a => a.length >= 5 && keys.some(k => specNormKey(k) === SPEC_ALIAS[a])))
      .map(x => x.toUpperCase().replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&"))
      .sort((a, b) => b.length - a.length);
    const kre = new RegExp("(^|[^A-Za-z0-9])(" + names.join("|") + ")(?![A-Za-z0-9])", "g");
    text = String(text || "").replace(kre, (m, pre, k, off, str) => {
      const before = str.slice(Math.max(0, off - 8), off + pre.length);
      if (/(YEARS?|YRS?)\s*$/i.test(before)) return m;
      if (/^\s*[–—-]/.test(str.slice(off + m.length, off + m.length + 3))) return m;
      return pre + "\n" + k + "\n";
    });
    const L = String(text || "").replace(/\r/g, "").split("\n").map(x => specClean(x)).filter(Boolean),
      got = {};
    for (let i = 0; i < L.length; i++) {
      let m = L[i].match(/^([A-Za-z][A-Za-z0-9 \/&\-\.]{1,30}?)\s*[:–—]\s*(.{2,})$/),
        w = m && match(m[1]);
      if (w) { if (!got[w]) got[w] = m[2]; continue; }
      const tab = String(L[i]).split(/\t+/);
      if (tab.length >= 2 && (w = match(tab[0]))) { if (!got[w]) got[w] = tab.slice(1).join(" "); continue; }
      if ((w = match(L[i])) && L[i].length < 32 && !got[w]) {
        const v = [];
        for (let j = i + 1; j < L.length && v.length < 3; j++) {
          if (match(L[j]) && L[j].length < 32) break;
          if (/^(related|you may also|description|reviews?|add to cart|share|sku|categor|tags?|additional information|customers? (also|who)|recently viewed|buy now|compare|wishlist)/i.test(L[j])) break;
          v.push(L[j]);
        }
        if (v.length) got[w] = v.join(" ");
      }
    }
    const cut = (v) => v.replace(/\s+(Related products|You may also like|Customers (also|who)|Recently viewed|Reviews?\b|Add to cart|Additional information|Share this).*$/i, "").trim();
    return { matched: keys.filter(k => got[k]).map(k => [k, cut(got[k])]), other: [] };
  }
  function specParseSpecs(html) {
    const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
    const jc = [];
    doc.querySelectorAll("script").forEach(sc => {
      const t = sc.textContent || "";
      if (!/json/i.test(sc.type || "") && !/__NEXT_DATA__|__NUXT__/.test(sc.id + t.slice(0, 40))) return;
      try { specJsonCands(JSON.parse(t), jc); } catch (e) {}
    });
    doc.querySelectorAll("script,style,noscript").forEach(n => n.remove());
    doc.querySelectorAll("br").forEach(b => b.replaceWith("\n"));
    const sm = specMatcher(), keys = sm.keys, match = sm.match;
    const cand = [];
    jc.forEach(c => {
      if (c[0] === "__html") { const r = specParseSpecs(c[1]); r.matched.forEach(x => cand.push(x)); }
      else cand.push(c);
    });
    doc.querySelectorAll("tr").forEach(tr => {
      const c = [...tr.children].filter(x => /^(TD|TH)$/.test(x.tagName));
      if (c.length >= 2) cand.push([specClean(c[0].textContent), specClean(c.slice(1).map(x => x.textContent).join(" "))]);
    });
    doc.querySelectorAll("dt").forEach(dt => {
      const dd = dt.nextElementSibling;
      if (dd && dd.tagName === "DD") cand.push([specClean(dt.textContent), specClean(dd.textContent)]);
    });
    doc.querySelectorAll("li,p,div,span").forEach(el => {
      if (el.querySelector("li,p,div,table")) return;
      String(el.textContent).split("\n").forEach(l => {
        const m = l.match(/^\s*([A-Za-z][A-Za-z0-9 \/&\-\.]{1,30}?)\s*[:–—]\s*(.{2,})$/);
        if (m) cand.push([specClean(m[1]), specClean(m[2])]);
      });
    });
    const got = {}, any = [];
    cand.forEach(([k, v]) => {
      if (!k || !v || v.length > 500) return;
      const w = match(k);
      if (w) { if (!got[w]) got[w] = v; }
      else if (!any.find(a => a[0] === k)) any.push([k, v]);
    });
    return { matched: keys.filter(k => got[k]).map(k => [k, got[k]]), other: any };
  }
  function applySpecImport(list, pairs) {
    const norm = (pairs || []).map(p => Array.isArray(p) ? { k: p[0], v: p[1] } : p).filter(s => s && String(s.k || "").trim() && String(s.v || "").trim());
    const rowsAll = Array.from(list.querySelectorAll(".specRow"));
    const usedRows = new Set();
    let applied = 0;
    norm.forEach(s => {
      const keyNorm = specNormKey(s.k);
      let target = rowsAll.find(r => !usedRows.has(r) && specNormKey(r.querySelector(".specK").value) === keyNorm && !r.querySelector(".specV").value.trim());
      if (!target) target = rowsAll.find(r => !usedRows.has(r) && specNormKey(r.querySelector(".specK").value) === keyNorm);
      if (!target) target = rowsAll.find(r => !usedRows.has(r) && !r.querySelector(".specK").value.trim() && !r.querySelector(".specV").value.trim());
      if (target) {
        if (!target.querySelector(".specK").value.trim()) target.querySelector(".specK").value = s.k;
        target.querySelector(".specV").value = s.v;
        usedRows.add(target);
      } else {
        const nr = createSpecRow({ k: s.k, v: s.v });
        list.appendChild(nr);
        rowsAll.push(nr);
        usedRows.add(nr);
      }
      applied++;
    });
    return applied;
  }
  async function fetchSpecsForRow(rowEl) {
    const urlInp = rowEl.querySelector(".specUrlInput");
    const st = rowEl.querySelector(".specFetchStatus");
    const say = (t) => { if (st) st.textContent = t; };
    const u = String(urlInp && urlInp.value || "").trim();
    let U;
    try { U = new URL(u); } catch (e) { showToast("Paste the full product link (https://...)"); return; }
    say("Fetching...");
    const log = [], short = (url) => url.replace(/^https?:\/\//, "").slice(0, 40);
    const J = async (url) => {
      try {
        const r = await fetch(url);
        log.push(short(url) + " -> " + r.status);
        return r.ok ? await r.json() : null;
      } catch (e) { log.push(short(url) + " -> blocked"); return null; }
    };
    const X = async (url) => {
      try {
        const r = await fetch(url);
        log.push(short(url) + " -> " + r.status);
        if (!r.ok) return null;
        const t = await r.text();
        return t.length > 800 ? t : null;
      } catch (e) { log.push(short(url) + " -> blocked"); return null; }
    };
    const segs = U.pathname.split("/").filter(Boolean),
      slug = decodeURIComponent(segs[segs.length - 1] || ""),
      pid = U.searchParams.get("p") || U.searchParams.get("product_id");
    let name = "", price = "", frags = [];
    let sa = pid
      ? await J(U.origin + "/wp-json/wc/store/v1/products/" + pid)
      : await J(U.origin + "/wp-json/wc/store/v1/products?slug=" + encodeURIComponent(slug));
    if (Array.isArray(sa)) sa = sa[0];
    if (sa && sa.name) {
      name = specClean(new DOMParser().parseFromString(sa.name, "text/html").body.textContent);
      if (sa.prices && sa.prices.price)
        price = +sa.prices.price / Math.pow(10, sa.prices.currency_minor_unit == null ? 2 : sa.prices.currency_minor_unit);
      frags.push(sa.short_description || "", sa.description || "");
      (sa.attributes || []).forEach(a => frags.push("<table><tr><td>" + a.name + "</td><td>" + (a.terms || []).map(t => t.name).join(", ") + "</td></tr></table>"));
    } else {
      let w = pid
        ? await J(U.origin + "/wp-json/wp/v2/product/" + pid)
        : await J(U.origin + "/wp-json/wp/v2/product?slug=" + encodeURIComponent(slug));
      if (Array.isArray(w)) w = w[0];
      if (w && w.content) {
        name = specClean(new DOMParser().parseFromString((w.title || {}).rendered || "", "text/html").body.textContent);
        frags.push(w.content.rendered || "", (w.excerpt || {}).rendered || "");
      }
    }
    let r = specParseSpecs(frags.join("\n"));
    if (r.matched.length < 4) {
      for (const link of [u, "https://api.allorigins.win/raw?url=" + encodeURIComponent(u), "https://corsproxy.io/?url=" + encodeURIComponent(u)]) {
        const html = await X(link);
        if (!html) continue;
        const r2 = specParseSpecs(html);
        if (!name) {
          const d = new DOMParser().parseFromString(html, "text/html");
          name = specClean((d.querySelector("h1.product_title,h1") || {}).textContent || "");
        }
        if (r2.matched.length > r.matched.length) r = r2;
        if (r.matched.length >= 4) break;
      }
    }
    if (!r.matched.length) {
      say("Could not read the specs automatically (" + log.join("; ") + '). Easy way: open the product page, press Ctrl+A then Ctrl+C, paste everything in the "Paste spec lines" box and click Import spec lines - it picks only the key specifications.');
      return;
    }
    const list = rowEl.querySelector(".specList");
    const applied = applySpecImport(list, r.matched);
    const nameInp = rowEl.querySelector(".itName"), rateInp = rowEl.querySelector(".itRate");
    if (name && nameInp && !nameInp.value.trim()) nameInp.value = name;
    if (price && rateInp && !rateInp.value.trim()) rateInp.value = price;
    const frm = rowEl.closest("form");
    if (frm) frm.dispatchEvent(new Event("input", { bubbles: true }));
    say("Done: " + applied + " specifications fetched. Please check them, and fill any empty rows manually.");
  }
  function parseProductLines(text) {
    const out = [];
    const num = (p) => { const n = parseFloat(String(p || "").replace(/[^\d.\-]/g, "")); return isNaN(n) ? null : n; };
    String(text || "").split(/\r?\n/).forEach(line => {
      const t = line.trim();
      if (!t) return;
      let parts = null;
      if (t.includes("\t")) parts = t.split("\t").map(s => s.trim()).filter(s => s !== "");
      else if (t.includes(",")) parts = t.split(",").map(s => s.trim()).filter(s => s !== "");
      if (parts && parts.length >= 2) {
        const last = num(parts[parts.length - 1]);
        if (last !== null) {
          let qty = 1;
          let nameParts = parts.slice(0, -1);
          const first = num(parts[0]);
          if (parts.length >= 3 && first !== null && /^\d/.test(parts[0])) { qty = first; nameParts = parts.slice(1, -1); }
          const name = nameParts.join(" ").trim();
          if (name) { out.push({ qty: qty, name: name, rate: last }); return; }
        }
      }
      let m = t.match(/^(\d+(?:\.\d+)?)\s+(.+?)\s+([\d,]+(?:\.\d+)?)$/);
      if (m) { out.push({ qty: parseFloat(m[1]), name: m[2].trim(), rate: num(m[3]) }); return; }
      m = t.match(/^(.+?)\s+([\d,]+(?:\.\d+)?)$/);
      if (m) out.push({ qty: 1, name: m[1].trim(), rate: num(m[2]) });
    });
    return out;
  }
  function defaultSpecKeys() {
    const qf = (bizDB && bizDB.quoteFormat) || {};
    const src = (qf.specKeysText || "").trim() ? qf.specKeysText : "Processor\nMemory\nStorage\nGraphics\nDisplay\nWireless\nKeyboard\nCamera\nAudio\nPorts\nBattery\nAdapter\nWeight\nOperating System\nHardware Warranty\nService Warranty\nFree";
    return src.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  }
  function createItemRow(item, withSpecsFlag, specKeysArr) {
    const row = el("div", "itemRow");
    const top = el("div", "itemTop");
    const name = el("input", "itName");
    name.type = "text";
    name.setAttribute("list", "stockNameList");
    name.placeholder = "Item / product name";
    name.value = item && item.name ? item.name : "";
    const qty = el("input", "itQty");
    qty.type = "number"; qty.min = "0"; qty.step = "any";
    qty.value = item && item.qty !== undefined ? item.qty : 1;
    const rate = el("input", "itRate");
    rate.type = "number"; rate.min = "0"; rate.step = "any"; rate.placeholder = "0.00";
    rate.value = item && item.rate !== undefined ? item.rate : "";
    const total = el("span", "itTotal", "Rs. 0");
    const del = el("button", "itRemove", "×");
    del.type = "button";
    del.setAttribute("aria-label", "Remove item");
    top.appendChild(name); top.appendChild(qty); top.appendChild(rate); top.appendChild(total); top.appendChild(del);
    row.appendChild(top);
    const withSpecs = withSpecsFlag !== undefined ? withSpecsFlag : !(item && item.withSpecs === false);
    if (withSpecs) {
      const toggle = el("button", "itSpecsToggle", "\u25b8 Specifications"); toggle.type = "button";
      row.appendChild(toggle);
      const panel = el("div", "itemSpecs");
      panel.hidden = !(item && item.specs && item.specs.length) && !(specKeysArr && specKeysArr.length);
      panel.appendChild(el("div", "specHead", "Technical specifications (rows with an empty value are not printed)"));
      const list = el("div", "specList");
      const seedSpecs = (item && item.specs && item.specs.length) ? item.specs : (specKeysArr && specKeysArr.length ? specKeysArr.map(k => ({ k: k, v: "" })) : []);
      seedSpecs.forEach(s => list.appendChild(createSpecRow(s)));
      if (!list.children.length) list.appendChild(createSpecRow());
      panel.appendChild(list);
      const add = el("button", "specAddBtn specAddRowBtn", "+ Add spec row"); add.type = "button";
      panel.appendChild(add);
      const urlRow = el("div", "specFetchRow");
      const urlInp = el("input", "specUrlInput"); urlInp.type = "text"; urlInp.placeholder = "Paste product link to fetch specs, e.g. https://your-shop.lk/product/...";
      const fetchBtn = el("button", "specAddBtn specFetchBtn", "Fetch specs from link"); fetchBtn.type = "button";
      urlRow.appendChild(urlInp); urlRow.appendChild(fetchBtn);
      panel.appendChild(urlRow);
      const fst = el("div", "editorHint specFetchStatus", ""); fst.style.margin = "6px 0 0"; panel.appendChild(fst);
      const fetchNote = el("div", "editorHint", "Fetching sends the product link to that website (through allorigins/corsproxy if the site blocks direct access).");
      fetchNote.style.margin = "4px 0 8px"; panel.appendChild(fetchNote);
      const impHint = el("div", "editorHint", "Paste spec lines copied from a specs table \u2014 one per line as Label, then Tab / | / : , then the value:");
      impHint.style.margin = "10px 0 6px";
      panel.appendChild(impHint);
      const ta = el("textarea", "specImportText"); ta.rows = 3;
      ta.placeholder = "PROCESSOR\tAMD Ryzen 7 7445HS (6 cores)\nMEMORY\t16 GB DDR5-5600";
      panel.appendChild(ta);
      const impBtn = el("button", "specAddBtn specImportBtn", "Import spec lines"); impBtn.type = "button"; impBtn.style.marginTop = "8px";
      panel.appendChild(impBtn);
      const serLbl = el("div", "editorHint", "Serial numbers sold with this item (one per line, serial-tracked items):");
      serLbl.style.margin = "10px 0 6px";
      panel.appendChild(serLbl);
      const serTa = el("textarea", "itSerials"); serTa.rows = 2; serTa.placeholder = "e.g. SN123456";
      serTa.value = item && item.serials ? item.serials.join("\n") : "";
      panel.appendChild(serTa);
      row.appendChild(panel);
      updateSpecToggle(row);
    }
    return row;
  }

  function collectItems(rowsWrap) {
    const items = [];
    rowsWrap.querySelectorAll(".itemRow").forEach(row => {
      const name = row.querySelector(".itName").value.trim();
      const qty = parseFloat(row.querySelector(".itQty").value) || 0;
      const rate = parseFloat(row.querySelector(".itRate").value) || 0;
      const specs = [];
      row.querySelectorAll(".specRow").forEach(sr => {
        const k = sr.querySelector(".specK").value.trim();
        const v = sr.querySelector(".specV").value.trim();
        if (k || v) specs.push({ k: k, v: v });
      });
      if (name || qty > 0 || rate > 0) {
        const serTa = row.querySelector(".itSerials");
        const serials = serTa ? serTa.value.split(/\r?\n/).map(x => x.trim()).filter(Boolean) : [];
        items.push({ name: name, qty: qty, rate: rate, specs: specs, serials: serials });
      }
    });
    return items;
  }

  function recalcEditor(ed) {
    let subtotal = 0;
    ed.rows.querySelectorAll(".itemRow").forEach(row => {
      const qty = parseFloat(row.querySelector(".itQty").value) || 0;
      const rate = parseFloat(row.querySelector(".itRate").value) || 0;
      const amount = qty * rate;
      subtotal += amount;
      row.querySelector(".itTotal").textContent = fmtMoney(amount);
    });
    const discount = ed.discount ? (parseFloat(ed.discount.value) || 0) : 0;
    const taxRate = ed.tax ? (parseFloat(ed.tax.value) || 0) : 0;
    const totals = calcTotals([{ qty: 1, rate: subtotal }], discount, taxRate);
    if (ed.subEl) ed.subEl.textContent = fmtMoney(subtotal);
    if (ed.taxEl) ed.taxEl.textContent = fmtMoney(totals.taxAmount);
    if (ed.grandEl) ed.grandEl.textContent = fmtMoney(totals.total);
    if (ed.key === "inv" && $("invPaidTotalEl") && typeof collectPaymentsFrom === "function") {
      const paid = collectPaymentsFrom($("invPaymentRows")).reduce((t, p) => t + p.amt, 0);
      $("invPaidTotalEl").textContent = fmtMoney(paid);
      $("invBalanceEl").textContent = fmtMoney(Math.max(0, totals.total - paid));
    }
    return totals;
  }

  function bindEditor(ed) {
    ed.form.addEventListener("input", () => recalcEditor(ed));
    ed.form.addEventListener("change", () => recalcEditor(ed));
    ed.rows.addEventListener("click", (e) => {
      const specBtn = e.target.closest(".itSpecsToggle,.specAddRowBtn,.specImportBtn,.specDelBtn,.specUpBtn,.specDownBtn,.specFetchBtn");
      if (specBtn) {
        const sRow = specBtn.closest(".itemRow");
        const panel = sRow.querySelector(".itemSpecs");
        const list = sRow.querySelector(".specList");
        if (specBtn.classList.contains("itSpecsToggle")) {
          panel.hidden = !panel.hidden;
        } else if (specBtn.classList.contains("specUpBtn")) {
          const r = specBtn.closest(".specRow");
          if (r.previousElementSibling) list.insertBefore(r, r.previousElementSibling);
        } else if (specBtn.classList.contains("specDownBtn")) {
          const r = specBtn.closest(".specRow");
          if (r.nextElementSibling) list.insertBefore(r.nextElementSibling, r);
        } else if (specBtn.classList.contains("specDelBtn")) {
          const r = specBtn.closest(".specRow");
          if (list.children.length > 1) r.remove();
          else { r.querySelector(".specK").value = ""; r.querySelector(".specV").value = ""; }
        } else if (specBtn.classList.contains("specFetchBtn")) {
          fetchSpecsForRow(sRow);
        } else if (specBtn.classList.contains("specImportBtn")) {
          const ta = sRow.querySelector(".specImportText");
          let parsed = [];
          try { const pt = specParseText(ta.value); if (pt && pt.matched && pt.matched.length >= 2) parsed = pt.matched.map(p => ({ k: p[0], v: p[1] })); } catch (e) {}
          if (!parsed.length) parsed = parseSpecLines(ta.value).filter(s => s.k && s.v);
          if (!parsed.length) { showToast("No spec lines found \u2014 paste lines like: Processor [tab] Intel Core i5"); return; }
          const appliedCount = applySpecImport(list, parsed);
          ta.value = "";
          panel.hidden = false;
          showToast("Imported " + appliedCount + " spec line(s).");
        }
        updateSpecToggle(sRow);
        recalcEditor(ed);
        return;
      }
      const btn = e.target.closest(".itRemove");
      if (!btn) return;
      const row = btn.closest(".itemRow");
      if (ed.rows.querySelectorAll(".itemRow").length > 1) row.remove();
      else {
        row.querySelector(".itName").value = "";
        row.querySelector(".itQty").value = 1;
        row.querySelector(".itRate").value = "";
        const list = row.querySelector(".specList");
        if (list) { list.innerHTML = ""; list.appendChild(createSpecRow()); }
        updateSpecToggle(row);
      }
      recalcEditor(ed);
    });
    // stock name pick -> auto-fill rate
    ed.rows.addEventListener("change", (e) => {
      if (!e.target.classList.contains("itName")) return;
      const st = findStockByName(e.target.value);
      if (st) {
        const rateInput = e.target.closest(".itemRow").querySelector(".itRate");
        if (!rateInput.value) rateInput.value = st.price;
        recalcEditor(ed);
      }
    });
    if (ed.addBtn) ed.addBtn.addEventListener("click", () => {
      const row = createItemRow(null, ed.key !== "grn", ed.key === "quo" ? defaultSpecKeys() : null);
      ed.rows.appendChild(row);
      row.querySelector(".itName").focus();
      recalcEditor(ed);
    });
  }

  function showEditorError(ed, msg) {
    ed.error.textContent = msg;
    ed.error.className = "banner show error";
  }
  function hideEditorError(ed) {
    ed.error.textContent = "";
    ed.error.className = "banner";
  }

  const EDITORS = {
    inv: {
      key: "inv", form: $("invForm"), rows: $("invItemsRows"), addBtn: $("invAddItemBtn"),
      error: $("invErrorEl"), discount: $("invDiscount"), tax: $("invTaxRate"),
      subEl: $("invSubTotalEl"), taxEl: $("invTaxAmtEl"), grandEl: $("invGrandTotalEl"),
      customer: $("invCustomer"), phone: $("invPhone"), address: $("invAddress"),
      date: $("invDate"), due: $("invDue"), notes: $("invNotes"), warranty: $("invWarrantyMonths"),
      wrap: $("invEditorWrap"), dueDays: 14
    },
    quo: {
      key: "quo", form: $("quoForm"), rows: $("quoItemsRows"), addBtn: $("quoAddItemBtn"),
      error: $("quoErrorEl"), discount: $("quoDiscount"), tax: $("quoTaxRate"),
      subEl: $("quoSubTotalEl"), taxEl: $("quoTaxAmtEl"), grandEl: $("quoGrandTotalEl"),
      customer: $("quoCustomer"), phone: $("quoPhone"), address: $("quoAddress"),
      date: $("quoDate"), due: $("quoDue"), notes: $("quoNotes"), warranty: null,
      wrap: $("quoEditorWrap"), dueDays: 14
    },
    grn: {
      key: "grn", form: $("grnFormEl"), rows: $("grnItemsRows"), addBtn: $("grnAddItemBtn"),
      error: $("grnErrorEl"), discount: null, tax: null,
      subEl: null, taxEl: null, grandEl: $("grnGrandTotalEl"),
      customer: $("grnSupplier"), phone: null, address: $("grnRef"),
      date: $("grnDate"), due: null, notes: $("grnNotes"), warranty: null,
      wrap: null, dueDays: 0
    }
  };

  function syncQuoKindUI(force) {
    const sel = $("quoKind"); if (!sel) return;
    const acc = sel.value === "acc";
    const subjRow = $("quoSubjectRow"); if (subjRow) subjRow.hidden = acc;
    const nl = $("quoNotesLabel"); if (nl) nl.textContent = acc ? "Terms & Conditions (one point per line)" : "Notes / Terms";
    const hint = $("quoKindHint"); if (hint) hint.textContent = acc ? "Accessories quotation \u2014 one-page A4 format (Summary, Terms & Conditions, Bank Details). Specifications are not printed." : "Laptop quotation \u2014 proposal format with technical specifications for each product.";
    const qf = ((typeof bizDB !== "undefined" && bizDB && bizDB.quoteFormat) || {});
    const vt = $("quoValidText");
    if (vt && (force || !vt.value.trim())) vt.value = acc ? (qf.accValidText || "03 Days") : (qf.lapValidText || "7 Days");
    if (acc) { const n = $("quoNotes"); if (n && !n.value.trim()) n.value = qf.accTermsText || ""; }
  }
  function resetEditor(ed) {
    hideEditorError(ed);
    if (ed.customer) ed.customer.value = "";
    if (ed.phone) ed.phone.value = "";
    if (ed.address) ed.address.value = "";
    if (ed.date) ed.date.value = todayStr(0);
    if (ed.due) ed.due.value = todayStr(ed.dueDays || 0);
    if (ed.discount) ed.discount.value = 0;
    if (ed.tax) ed.tax.value = 0;
    if (ed.notes) ed.notes.value = "";
    if (ed.warranty) ed.warranty.value = 0;
    ed.rows.innerHTML = "";
    ed.rows.appendChild(createItemRow(null, ed.key !== "grn", ed.key === "quo" ? defaultSpecKeys() : null));
    if (ed.key === "inv") {
      if ($("invRep")) $("invRep").value = "";
      if ($("invEmail")) $("invEmail").value = "";
      if ($("invPaymentRows")) { $("invPaymentRows").innerHTML = ""; if (typeof createPaymentRow === "function") $("invPaymentRows").appendChild(createPaymentRow(null)); }
    }
    if (ed.key === "quo") {
      const qf = ((typeof bizDB !== "undefined" && bizDB && bizDB.quoteFormat) || {});
      const kindSel = $("quoKind"); if (kindSel) kindSel.value = quoKindFilter === "acc" ? "acc" : "lap";
      if ($("quoSubject")) $("quoSubject").value = "LAPTOP SUPPLY PROPOSAL";
      if ($("quoPrep")) $("quoPrep").value = qf.sigName || "";
      if ($("quoExtraNote")) $("quoExtraNote").value = "";
      if ($("quoEmail")) $("quoEmail").value = "";
      syncQuoKindUI(true);
    }
    recalcEditor(ed);
  }
  function resetAllEditors() {
    resetEditor(EDITORS.inv);
    resetEditor(EDITORS.quo);
    resetEditor(EDITORS.grn);
    $("invEditorWrap").hidden = true;
    $("quoEditorWrap").hidden = true;
  }
  function setFormDateDefaults() {
    if (!$("chqDate").value) $("chqDate").value = todayStr(0);
    if (!$("chqDueDate").value) $("chqDueDate").value = todayStr(7);
  }

  Object.values(EDITORS).forEach(bindEditor);
  [EDITORS.inv, EDITORS.quo].forEach(ed => {
    if (!ed.customer) return;
    ed.customer.addEventListener("change", () => {
      const v = ed.customer.value.trim().toLowerCase();
      if (!v) return;
      const c = (bizDB.customers || []).find(x => (x.name || "").toLowerCase() === v || (x.code || "").toLowerCase() === v);
      if (!c) return;
      if (ed.phone && !ed.phone.value.trim()) ed.phone.value = c.phone || "";
      if (ed.address && !ed.address.value.trim()) ed.address.value = c.address || "";
      if (ed.key === "quo" && $("quoEmail") && !$("quoEmail").value.trim()) $("quoEmail").value = c.email || "";
      if (ed.key === "inv" && $("invEmail") && !$("invEmail").value.trim()) $("invEmail").value = c.email || "";
    });
  });

  function importProductLines(ed, textareaId) {
    const ta = $(textareaId);
    if (!ta) return;
    const parsed = parseProductLines(ta.value);
    if (!parsed.length) { showToast("No product lines found \u2014 use: Qty [tab] Description [tab] Unit price"); return; }
    parsed.forEach(it => {
      let row = Array.from(ed.rows.querySelectorAll(".itemRow")).find(r =>
        !r.querySelector(".itName").value.trim() &&
        !r.querySelector(".itRate").value.trim() &&
        !Array.from(r.querySelectorAll(".specV")).some(i => i.value.trim()));
      if (!row) { row = createItemRow(null, ed.key !== "grn", ed.key === "quo" ? defaultSpecKeys() : null); ed.rows.appendChild(row); }
      row.querySelector(".itName").value = it.name;
      row.querySelector(".itQty").value = it.qty;
      row.querySelector(".itRate").value = it.rate;
    });
    ta.value = "";
    recalcEditor(ed);
    showToast("Imported " + parsed.length + " product line(s).");
  }
  $("invImportItemsBtn").addEventListener("click", () => importProductLines(EDITORS.inv, "invPasteItems"));
  $("quoImportItemsBtn").addEventListener("click", () => importProductLines(EDITORS.quo, "quoPasteItems"));

  function openEditor(section, wrapId, focusId) {
    if (section === "invoices" || section === "quotations") showDocuments(section === "quotations" && currentDocTab === "accessories" ? "accessories" : section);
    else showSection(section);
    $(wrapId).hidden = false;
    setTimeout(() => { const f = $(focusId); if (f) f.focus(); }, 80);
  }
  $("newInvoiceBtn").addEventListener("click", () => openEditor("invoices", "invEditorWrap", "invCustomer"));
  $("newQuotationBtn").addEventListener("click", () => { const ks = $("quoKind"); if (ks) ks.value = quoKindFilter === "acc" ? "acc" : "lap"; syncQuoKindUI(true); openEditor("quotations", "quoEditorWrap", "quoCustomer"); });
  $("quoKind").addEventListener("change", () => syncQuoKindUI(false));
  $("invCancelBtn").addEventListener("click", () => { $("invEditorWrap").hidden = true; resetEditor(EDITORS.inv); });
  $("quoCancelBtn").addEventListener("click", () => { $("quoEditorWrap").hidden = true; resetEditor(EDITORS.quo); });

  function buildDoc(ed) {
    const itemsRaw = collectItems(ed.rows).filter(it => it.name);
    if (!ed.customer.value.trim()) return { error: "Please enter the customer name." };
    if (!itemsRaw.length) return { error: "Please add at least one item with a name." };
    const items = [];
    for (const it of itemsRaw) {
      if (!(it.qty > 0)) return { error: 'Please enter a quantity greater than 0 for "' + it.name + '".' };
      if (it.rate < 0) return { error: 'Rate cannot be negative for "' + it.name + '".' };
      items.push({ name: it.name, qty: it.qty, rate: it.rate, specs: it.specs || [], serials: it.serials || [] });
    }
    const totals = calcTotals(items, ed.discount ? parseFloat(ed.discount.value) || 0 : 0, ed.tax ? parseFloat(ed.tax.value) || 0 : 0);
    return {
      customer: {
        name: ed.customer.value.trim(),
        phone: ed.phone ? ed.phone.value.trim() : "",
        email: (ed.key === "quo" && $("quoEmail")) ? $("quoEmail").value.trim() : ((ed.key === "inv" && $("invEmail")) ? $("invEmail").value.trim() : ""),
        address: ed.address ? ed.address.value.trim() : ""
      },
      date: ed.date && ed.date.value ? ed.date.value : todayStr(0),
      dueDate: ed.due && ed.due.value ? ed.due.value : "",
      items: items,
      notes: ed.notes ? ed.notes.value.trim() : "",
      warrantyMonths: ed.warranty ? (parseInt(ed.warranty.value, 10) || 0) : 0,
      subtotal: totals.subtotal, discount: totals.discount, taxRate: totals.taxRate,
      qkind: ed.key === "quo" ? ($("quoKind").value === "acc" ? "acc" : "lap") : undefined,
      subject: ed.key === "quo" ? ($("quoSubject").value || "").trim() : "",
      validText: ed.key === "quo" ? ($("quoValidText").value || "").trim() : "",
      prep: ed.key === "quo" ? ($("quoPrep").value || "").trim() : "",
      extraNote: ed.key === "quo" ? ($("quoExtraNote").value || "").trim() : "",
      rep: ed.key === "inv" && $("invRep") ? $("invRep").value : "",
      payments: ed.key === "inv" && typeof collectPaymentsFrom === "function" ? collectPaymentsFrom($("invPaymentRows")) : [],
      taxAmount: totals.taxAmount, total: totals.total,
      createdAt: Date.now()
    };
  }

  function registerWarranties(doc) {
    if (!doc.warrantyMonths || doc.warrantyMonths <= 0) return;
    doc.items.forEach(it => {
      bizDB.warranties.unshift({
        id: "war" + Date.now() + Math.floor(Math.random() * 1e6),
        customer: doc.customer.name, product: it.name, serial: "",
        invoiceNo: doc.number, purchaseDate: doc.date, months: doc.warrantyMonths,
        createdAt: Date.now()
      });
    });
  }

  EDITORS.inv.form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("invoices", "create invoices")) return;
    const ed = EDITORS.inv;
    const built = buildDoc(ed);
    if (built.error) { showEditorError(ed, built.error); return; }
    const stockErr = stockErrorFor(built.items);
    if (stockErr) { showEditorError(ed, stockErr); return; }
    const doc = Object.assign({}, built, {
      id: "inv" + Date.now(), number: nextNumber("invoice"), status: (built.payments && built.payments.length) ? (((built.payments.reduce((t, p) => t + p.amt, 0)) >= (built.total || 0) && (built.total || 0) > 0) ? "Paid" : "Partial") : "Unpaid"
    });
    bizDB.invoices.push(doc);
    applyStock(doc.items, -1);
    markSerialsSold(doc);
    registerWarranties(doc);
    saveBizDB();
    renderAllBusiness();
    $("invEditorWrap").hidden = true;
    resetEditor(ed);
    openPrint(doc, "INVOICE");
    showToast("Invoice " + doc.number + " created — " + fmtMoney(doc.total));
  });

  EDITORS.quo.form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("quotations", "create quotations")) return;
    const ed = EDITORS.quo;
    const built = buildDoc(ed);
    if (built.error) { showEditorError(ed, built.error); return; }
    const doc = Object.assign({}, built, {
      id: "quo" + Date.now(), number: nextNumber("quotation"), status: "Draft"
    });
    bizDB.quotations.push(doc);
    saveBizDB();
    renderAllBusiness();
    $("quoEditorWrap").hidden = true;
    resetEditor(ed);
    openPrint(doc, "QUOTATION");
    showToast("Quotation " + doc.number + " saved — " + fmtMoney(doc.total));
  });

  EDITORS.grn.form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("grn", "create GRNs")) return;
    const ed = EDITORS.grn;
    const itemsRaw = collectItems(ed.rows).filter(it => it.name);
    if (!ed.customer.value.trim()) { showEditorError(ed, "Please enter the supplier name."); return; }
    if (!itemsRaw.length) { showEditorError(ed, "Please add at least one received item."); return; }
    for (const it of itemsRaw) {
      if (!(it.qty > 0)) { showEditorError(ed, 'Please enter a quantity greater than 0 for "' + it.name + '".'); return; }
    }
    const totals = calcTotals(itemsRaw, 0, 0);
    const doc = {
      id: "grn" + Date.now(), number: nextNumber("grn"),
      supplier: ed.customer.value.trim(),
      date: ed.date.value || todayStr(0),
      ref: ed.address ? ed.address.value.trim() : "",
      notes: ed.notes ? ed.notes.value.trim() : "",
      items: itemsRaw, total: totals.total, status: "Received", createdAt: Date.now()
    };
    bizDB.grns.push(doc);
    applyStock(doc.items, +1);
    saveBizDB();
    renderAllBusiness();
    resetEditor(ed);
    showToast("GRN " + doc.number + " saved — stock updated.");
  });

  // ================= print preview =================
  let classicSheetHTML = "";
  function fmtMoneyPlain(n) { return (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function fmtDateLong(dstr) {
    const d = new Date(dstr);
    if (isNaN(d)) return dstr || "";
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" }).toUpperCase();
  }
  function qtDateLong(dstr) {
    const m = String(dstr || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    const mon = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
    if (m) return (+m[3]) + " " + mon[(+m[2]) - 1] + " " + m[1];
    return fmtDateLong(dstr);
  }
  function qtDmy(dstr) {
    const m = String(dstr || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + "/" + m[2] + "/" + m[1] : String(dstr || "");
  }
  function proposalColors(fmt) {
    return {
      name: fmt.nameColor || "#323E4F", title: fmt.titleColor || "#323E4F",
      value: fmt.valueColor || "#262626", border: fmt.borderColor || "#000000",
      line: fmt.lineColor || "#bfbfbf", headBg: fmt.headBgColor || "#ffffff", headText: fmt.headTextColor || "#000000"
    };
  }
  function qtSigHtml(doc, fmt) {
    if (fmt.showPreparedSig === false) return "";
    const nm = String(doc.prep != null && doc.prep !== "" ? doc.prep : fmt.sigName || "").trim();
    const L = (fmt.sigLabel || "").trim() || "Prepared by";
    const C = (fmt.custSigLabel || "").trim() || "Customer acceptance";
    const ln = "border-top:1px solid #000;padding-top:3px;text-align:center;";
    let h = '<div style="display:flex;gap:50px;margin-top:14px;padding-top:30px;"><div style="flex:1;max-width:260px;"><div style="' + ln + '"><b>' + jobEsc(L) + "</b>" + (nm ? "<div>" + jobEsc(nm) + "</div>" : "") + "</div></div>";
    if (fmt.sigCust) h += '<div style="flex:1;max-width:260px;margin-left:auto;"><div style="' + ln + '"><b>' + jobEsc(C) + "</b><div>&nbsp;</div></div></div>";
    return h + "</div>";
  }
  function buildProposalHtml(docIn, fmtIn, opts) {
    const fmt = Object.assign(docFormatDefaults(), fmtIn || {});
    const o = opts || {};
    const co = o.company || ((bizDB && bizDB.company) || {});
    const doc = docIn || {};
    const accent = fmt.accent || "#BF8F00";
    const G = proposalColors(fmt);
    const fs = Number(fmt.bodySize) || 12;
    const phoneDisp = (fmt.phoneText || "").trim() || co.phone || "";
    const kindWord = doc.kindWord || "INVOICE";
    const isQuo = kindWord === "QUOTATION";
    const coName = co.name || "Your Company";
    const esc = jobEsc;
    const logoH = Math.min(Number(fmt.logoSize) || 36, 120);
    const logoHtml = (fmt.showLogo !== false && co.logo) ? '<img src="' + co.logo + '" alt="" style="display:block;margin-bottom:3px;height:' + logoH + 'px;max-width:300px;object-fit:contain;">' : "";
    const addr = String(co.address || "").split("\n").filter(Boolean).join(", ");
    let lh = "";
    if (fmt.showLH !== false) {
      lh = '<div style="border-bottom:2px solid ' + accent + ';padding-bottom:6px;margin-bottom:10px;font-size:' + (fs * 0.92) + 'px;line-height:1.3;">' + logoHtml +
        '<div style="font-size:' + (fs * 1.05) + 'px;font-weight:700;color:' + G.name + ';">' + esc(coName) + "</div>" +
        (addr ? "<div>" + esc(addr) + "</div>" : "") +
        (phoneDisp ? "<div>Tel: " + esc(phoneDisp) + "</div>" : "") +
        (co.email ? "<div>Email: " + esc(co.email) + "</div>" : "") +
        (co.website ? "<div>" + esc(co.website) + "</div>" : "") + "</div>";
    }
    const cust = (doc.customer && doc.customer.name) || "";
    const custAddr = (doc.customer && doc.customer.address) || "";
    const custLabel = (fmt.customerLabel || "").trim() || (isQuo ? "Prepared For:" : "Billed To:");
    const validLabel = (fmt.validLabelText || "").trim() || (isQuo ? "Valid Until:" : "Due Date:");
    const numLabel = isQuo ? "Quotation No:" : "Invoice No:";
    const metaLine = (label, valHtml) => '<div style="margin:2px 0;"><b>' + esc(label) + "</b> " + valHtml + "</div>";
    const sec = (inner, avoid) => '<div style="border-top:1px solid ' + G.line + ';margin-top:9px;padding-top:7px;' + (avoid === false ? "" : "page-break-inside:avoid;") + '">' + inner + "</div>";
    const hd = (txt) => txt ? '<div style="font-weight:700;color:' + G.title + ';margin-bottom:5px;">' + esc(txt) + "</div>" : "";
    const paras = (txt) => String(txt || "").split(/\n+/).map(p => p.trim()).filter(Boolean).map(p => '<div style="margin:0 0 4px;font-size:' + (fs * 0.9) + 'px;line-height:1.4;">' + esc(p) + "</div>").join("");
    let body = "";
    body += '<div style="font-size:' + (fs * 1.15) + 'px;font-weight:700;color:' + G.title + ';margin:2px 0 7px;">' + esc((fmt.titleText || "").trim() || kindWord) + "</div>";
    body += metaLine("Date:", "<span>" + esc(qtDateLong(doc.date)) + "</span>");
    if (doc.number) body += metaLine(numLabel, "<span>" + esc(doc.number) + "</span>");
    if (cust) body += metaLine(custLabel, "<b>" + esc(isQuo ? String(cust).toUpperCase() : cust) + "</b>");
    if (custAddr) body += metaLine("Address:", "<span>" + esc(custAddr).replace(/\n/g, ", ") + "</span>");
    if (fmt.showDue !== false) {
      let validVal = "";
      if (isQuo) validVal = (doc.validText || "").trim() || (fmt.lapValidText || "").trim() || (doc.dueDate ? qtDateLong(doc.dueDate) : "");
      else validVal = doc.dueDate ? qtDateLong(doc.dueDate) : "";
      if (validVal) body += metaLine(validLabel, "<span>" + esc(validVal) + "</span>");
    }
    const subjVal = (doc.subject || "").trim() || (fmt.subjectText || "").trim();
    if (subjVal) body += metaLine(((fmt.subjectLabelText || "").trim() || "Subject").replace(/:+$/, "") + ":", '<b style="color:' + accent + ';">' + esc(subjVal.toUpperCase()) + "</b>");
    if (fmt.showAbout !== false && (fmt.aboutText || "").trim()) {
      body += sec(hd((fmt.aboutTitle || "").trim() || "ABOUT US") + paras(fmt.aboutText));
    }
    const items = doc.items || [];
    if (items.length) {
      let prod = hd((fmt.productDetailsTitle || "").trim() || "PRODUCT DETAILS");
      items.forEach(it => {
        const specs = (it.specs || []).filter(sp => sp && String(sp.k || "").trim() && String(sp.v || "").trim());
        prod += '<div style="margin:2px 0 6px;"><b>' + esc((fmt.modelLabelText || "").trim() || "MODEL:") + '</b> <span>' + esc(String(it.name || "").toUpperCase()) + "</span></div>";
        if (specs.length) {
          prod += '<div style="text-align:center;font-weight:700;color:' + G.title + ';font-size:' + (fs * 1.05) + 'px;margin:8px 0 6px;">' + esc((fmt.specsTitle || "").trim() || "TECHNICAL SPECIFICATIONS") + "</div>";
          prod += '<table style="width:100%;border-collapse:collapse;border:1px solid ' + G.border + ';">';
          if (fmt.showDetailsHead !== false) prod += '<tr><td colspan="2" style="text-align:center;font-weight:700;background:' + G.headBg + ';color:' + G.headText + ';padding:3px 8px;font-size:' + (fs * 0.88) + 'px;">' + esc((fmt.detailsLabelText || "").trim() || "DETAILS") + "</td></tr>";
          const rowStyle = (fmt.specLines === false ? "" : "border-top:1px solid " + G.line + ";");
          prod += specs.map(sp => '<tr><td style="padding:3px 8px;font-size:' + (fs * 0.88) + 'px;vertical-align:top;font-weight:700;width:26%;' + rowStyle + (fmt.specUpper === false ? "" : "text-transform:uppercase;") + '">' + esc(sp.k) + '</td><td style="padding:3px 8px;font-size:' + (fs * 0.88) + 'px;vertical-align:top;' + rowStyle + '">' + esc(sp.v) + "</td></tr>").join("");
          prod += "</table>";
        }
      });
      body += sec(prod, false);
    }
    if (items.length) {
      const cur = (fmt.currencyLabel || "").trim() || (isQuo ? "LKR" : "");
      const curSuf = cur ? " (" + cur + ")" : "";
      const thBase = "border:1px solid " + G.border + ";padding:3px 8px;font-size:" + (fs * 0.95) + "px;font-weight:700;background:" + G.headBg + ";color:" + G.headText + ";";
      const tdBase = "border:1px solid " + G.border + ";padding:3px 8px;font-size:" + (fs * 0.95) + "px;";
      let price = hd((fmt.pricingTitle || "").trim() || "PRICING SUMMARY");
      price += '<table style="width:100%;border-collapse:collapse;border:1px solid ' + G.border + ';"><tr>' +
        '<td style="' + thBase + '">' + esc((fmt.itemLabel || "").trim() || "Description") + "</td>" +
        '<td style="' + thBase + 'text-align:right;">' + esc(((fmt.unitPriceLabel || "").trim() || "Unit Price") + curSuf) + "</td>" +
        '<td style="' + thBase + 'text-align:center;">' + esc((fmt.qtyLabel || "").trim() || "Qty") + "</td>" +
        '<td style="' + thBase + 'text-align:right;">' + esc(((fmt.amountLabel || "").trim() || "Total") + curSuf) + "</td></tr>";
      price += items.map(it => '<tr><td style="' + tdBase + '">' + esc(it.name || "") + '</td><td style="' + tdBase + 'text-align:right;">' + fmtMoneyPlain(it.rate) + '</td><td style="' + tdBase + 'text-align:center;">' + String(it.qty).padStart(2, "0") + '</td><td style="' + tdBase + 'text-align:right;">' + fmtMoneyPlain((Number(it.qty) || 0) * (Number(it.rate) || 0)) + "</td></tr>").join("");
      if ((Number(doc.discount) || 0) > 0) price += '<tr><td colspan="3" style="' + tdBase + 'text-align:right;">' + esc((fmt.discountLabel || "").trim() || "Discount") + '</td><td style="' + tdBase + 'text-align:right;">' + fmtMoneyPlain(doc.discount) + "</td></tr>";
      if ((Number(doc.taxAmount) || 0) > 0) price += '<tr><td colspan="3" style="' + tdBase + 'text-align:right;">' + esc((fmt.taxLabel || "").trim() || "Tax") + '</td><td style="' + tdBase + 'text-align:right;">' + fmtMoneyPlain(doc.taxAmount) + "</td></tr>";
      price += '<tr><td colspan="3" style="' + tdBase + 'font-weight:700;">' + esc((fmt.totalAmountLabel || "").trim() || "Total Amount") + '</td><td style="' + tdBase + 'text-align:right;font-weight:700;">' + fmtMoneyPlain(doc.total) + "</td></tr></table>";
      if ((fmt.priceNoteText || "").trim()) price += '<div style="margin-top:8px;font-style:italic;font-size:' + (fs * 0.9) + 'px;">' + esc(fmt.priceNoteText.trim()) + "</div>";
      if ((doc.extraNote || "").trim()) price += '<div style="margin-top:8px;font-style:italic;font-size:' + (fs * 0.9) + 'px;">' + esc(doc.extraNote).replace(/\n/g, "<br>") + "</div>";
      body += sec(price);
    }
    if (fmt.showWhy !== false && (fmt.whyText || "").trim()) {
      const whyLines = String(fmt.whyText).split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => '<div style="margin:2px 0;"><span style="color:' + G.title + ';">✔&nbsp;</span>' + esc(x) + "</div>").join("");
      body += sec(hd((fmt.whyTitle || "").trim() || "WHY CHOOSE US") + whyLines);
    }
    if (fmt.showClosing !== false && (fmt.closingText || "").trim()) {
      body += sec(hd((fmt.closingTitle || "").trim() || "CLOSING NOTE") + paras(fmt.closingText));
    }
    let sig = '<div style="font-weight:700;">' + esc((fmt.signOffText || "").trim() || "Best Regards,") + "</div>";
    sig += '<div style="font-weight:700;">' + esc(String(coName).toUpperCase()) + "</div>";
    if (phoneDisp) sig += "<div>Tel: " + esc(phoneDisp) + "</div>";
    if (co.email) sig += "<div>" + esc(co.email) + "</div>";
    if (fmt.showCheque !== false) {
      const legacy = (fmt.chequeNoteText || "").trim();
      if (legacy) sig += '<div style="margin-top:8px;font-size:' + (fs * 0.9) + 'px;">' + esc(legacy).replace(/\{company\}/gi, '<b style="color:' + accent + ';">' + esc(coName) + "</b>") + "</div>";
      else {
        const pre = (fmt.chequePreText || "").trim() || "Note: Cheques should be drawn in favor of";
        const nm = (fmt.chequeNameText || "").trim() || coName;
        sig += '<div style="margin-top:8px;font-size:' + (fs * 0.9) + 'px;">' + esc(pre) + ' <b style="color:' + accent + ';">' + esc(nm) + "</b></div>";
      }
    }
    body += sec(sig);
    if ((fmt.footerText || "").trim()) body += '<div style="margin-top:22px;text-align:center;font-size:' + Math.max(11, fs - 2) + 'px;color:#5b6478;">' + esc(fmt.footerText.trim()) + "</div>";
    return '<div style="color:' + G.value + ';font-size:' + fs + 'px;line-height:1.3;">' +
      '<table style="width:100%;border-collapse:collapse;"><thead><tr><td style="padding:0;border:0;">' + lh + '</td></tr></thead><tbody><tr><td style="padding:0;border:0;">' + body + qtSigHtml(doc, fmt) + "</td></tr></tbody></table></div>";
  }
  function buildAccHtml(docIn, fmtIn, opts) {
    const fmt = Object.assign(docFormatDefaults(), fmtIn || {});
    const o = opts || {};
    const co = o.company || ((bizDB && bizDB.company) || {});
    const doc = docIn || {};
    const G = proposalColors(fmt);
    const fs = Number(fmt.bodySize) || 12;
    const phoneDisp = (fmt.phoneText || "").trim() || co.phone || "";
    const coName = co.name || "Your Company";
    const esc = jobEsc;
    const CAM = "Cambria,Georgia,serif";
    const items = (doc.items || []).filter(i => String(i.name || "").trim() || Number(i.rate));
    const sub = items.reduce((t, i) => t + (Number(i.qty) || 0) * (Number(i.rate) || 0), 0);
    const disc = Number(doc.discount) || 0;
    const net = (doc.total != null ? Number(doc.total) : sub - disc);
    const cur = (fmt.currencyLabel || "").trim() || "LKR";
    const logoH = Math.min(Number(fmt.logoSize) || 36, 120);
    const addr = String(co.address || "").split("\n").filter(Boolean).join(", ");
    const ln = '<div style="border-top:1px solid ' + G.line + ';margin:' + (fs * 0.9) + 'px 0;"></div>';
    const h2 = (txt) => txt ? '<div style="font:700 ' + (fs * 1.25) + 'px/1.2 ' + CAM + ';color:' + G.title + ';margin:0 0 ' + (fs * 0.5) + 'px;">' + esc(txt) + "</div>" : "";
    const ul = (inner) => '<ul style="margin:0;padding-left:' + (fs * 1.5) + 'px;font-size:' + (fs * 0.9) + 'px;">' + inner + "</ul>";
    const li = (inner) => '<li style="margin:2px 0;">' + inner + "</li>";
    let h = '<div id="accFitBox" style="color:' + G.value + ';font-size:' + fs + 'px;line-height:1.35;width:100%;">';
    h += '<table style="width:100%;border-collapse:collapse;"><tr><td style="padding:0;border:0;vertical-align:middle;width:60%;">' + ((fmt.showLogo !== false && co.logo) ? '<img src="' + co.logo + '" alt="" style="display:block;height:' + logoH + 'px;max-width:340px;object-fit:contain;">' : "") + '</td><td style="padding:0;border:0;vertical-align:middle;text-align:right;font-size:' + (fs * 2) + 'px;font-weight:700;color:#7f7f7f;letter-spacing:.02em;">' + esc((fmt.titleText || "").trim() || "QUOTATION") + "</td></tr></table>";
    if (fmt.showLH !== false) {
      h += '<div style="margin-top:8px;font-size:' + (fs * 0.82) + 'px;color:#595959;line-height:1.5;"><b style="color:' + G.name + ';">' + esc(String(coName).toUpperCase()) + "</b>" +
        (addr ? "<div>" + esc(addr) + "</div>" : "") +
        "<div>" + esc([phoneDisp, co.email || ""].filter(Boolean).join("  |  ")) + "</div>" +
        (co.website ? "<div>" + esc(co.website) + "</div>" : "") + "</div>";
    }
    h += ln;
    h += h2((fmt.accDetailsTitle || "").trim() || "Quotation Details");
    h += ul(li("<b>" + esc((fmt.accNoLabel || "").trim() || "Quotation No:") + "</b> " + esc(doc.number || "")) +
      li("<b>" + esc((fmt.accDateLabel || "").trim() || "Date:") + "</b> " + esc(qtDmy(doc.date))) +
      li("<b>" + esc((fmt.accValidLabel || "").trim() || "Valid Until:") + "</b> " + esc((doc.validText || "").trim() || (fmt.accValidText || "").trim() || "")));
    h += ln;
    const custName = (doc.customer && doc.customer.name) || "";
    const custAddr = (doc.customer && doc.customer.address) || "";
    h += '<div style="font:700 ' + (fs * 1.1) + 'px/1.3 ' + CAM + ';margin:' + (fs * 0.4) + 'px 0 ' + (fs * 0.9) + 'px;">' + esc((fmt.accCustLabel || "").trim() || "Customer Name :") + " <span>" + esc(String(custName).toUpperCase()) + "</span>" +
      (custAddr ? '<div style="font-size:' + (fs * 0.85) + 'px;color:#595959;font-weight:400;">' + esc(custAddr).replace(/\n/g, ", ") + "</div>" : "") + "</div>";
    h += h2((fmt.productDetailsTitle || "").trim() || "PRODUCT DETAILS");
    const thS = "font:700 " + (fs * 0.62) + 'px Arial,sans-serif;text-align:center;background:' + G.headBg + ";color:" + G.headText + ";text-transform:uppercase;letter-spacing:.04em;padding:2px 6px;border:1px solid " + G.border + ";";
    const tdS = "border:1px solid " + G.border + ";padding:3px 7px;font:" + (fs * 0.95) + "px/1.3 " + CAM + ";";
    h += '<table style="width:100%;border-collapse:collapse;border:1px solid ' + G.border + ';"><tr>' +
      '<td style="' + thS + '">' + esc((fmt.accQtyLabel || "").trim() || "Qty") + '</td><td style="' + thS + '">' + esc((fmt.accDescLabel || "").trim() || "Description") + '</td><td style="' + thS + '">' + esc((fmt.accUnitLabel || "").trim() || "Unit Price") + '</td><td style="' + thS + '">' + esc((fmt.accTotalLabel || "").trim() || "Line Total") + "</td></tr>";
    h += items.map(i => '<tr><td style="' + tdS + 'text-align:center;width:9%;">' + esc(i.qty != null ? i.qty : "") + '</td><td style="' + tdS + 'font-weight:700;text-align:center;">' + esc(i.name || "") + '</td><td style="' + tdS + 'text-align:right;width:17%;font-weight:700;">' + fmtMoneyPlain(i.rate) + '</td><td style="' + tdS + 'text-align:right;width:17%;font-weight:700;">' + fmtMoneyPlain((Number(i.qty) || 0) * (Number(i.rate) || 0)) + "</td></tr>").join("");
    const fill = Math.max(0, 6 - items.length);
    for (let f = 0; f < fill; f++) h += '<tr><td style="' + tdS + 'height:' + (fs * 1.5) + 'px;"></td><td style="' + tdS + '"></td><td style="' + tdS + '"></td><td style="' + tdS + '"></td></tr>';
    const xBase = "text-align:right;padding:2px 7px;font:" + (fs * 0.95) + "px/1.3 " + CAM + ";";
    h += '<tr><td colspan="3" style="' + xBase + 'font-variant:small-caps;">' + esc((fmt.accDiscountLabel || "").trim() || "Discount") + '</td><td style="' + xBase + 'border:1px solid ' + G.border + ';font-weight:700;">' + fmtMoneyPlain(disc) + "</td></tr>";
    h += '<tr><td colspan="3" style="' + xBase + 'font-weight:700;">' + esc((fmt.accGrandLabel || "").trim() || "Total") + '</td><td style="' + xBase + 'border:1px solid ' + G.border + ';font-weight:700;">' + fmtMoneyPlain(net) + "</td></tr></table>";
    h += '<div style="height:' + (fs * 1.1) + 'px;"></div>';
    h += h2((fmt.accSummaryTitle || "").trim() || "Summary");
    h += ul(li("<b>" + esc((fmt.subtotalLabel || "").trim() || "Subtotal") + ":</b> " + esc(cur) + " " + fmtMoneyPlain(sub)) +
      li("<b>" + esc((fmt.discountLabel || "").trim() || "Discount") + ":</b> " + esc(cur) + " " + fmtMoneyPlain(disc)) +
      li("<b>" + esc((fmt.totalAmountLabel || "").trim() || "Total Amount") + ": " + esc(cur) + " " + fmtMoneyPlain(net) + "</b>"));
    h += ln;
    h += h2((fmt.accTermsTitle || "").trim() || "Terms & Conditions");
    const termsT = (doc.notes || "").trim() ? doc.notes : (fmt.accTermsText || "");
    h += ul(String(termsT || "").split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => li(esc(x))).join(""));
    const bankRows = [
      [(fmt.accBankNameLabel || "").trim() || "Bank Name:", (fmt.accBankName || "").trim()],
      [(fmt.accBankAccLabel || "").trim() || "Account Name:", (fmt.accBankAcc || "").trim()],
      [(fmt.accBankNoLabel || "").trim() || "Account Number:", (fmt.accBankNo || "").trim()]
    ].filter(r => r[1]);
    if (bankRows.length) {
      h += ln;
      h += h2((fmt.accBankTitle || "").trim() || "Bank Details");
      h += '<div style="font:' + (fs * 0.95) + 'px/1.4 ' + CAM + ';">' + bankRows.map(r => "<div><b>" + esc(r[0]) + "</b> " + esc(r[1]) + "</div>").join("") + "</div>";
    }
    h += qtSigHtml(doc, fmt);
    if ((fmt.accAboutText || "").trim()) {
      h += '<div style="margin-top:' + (fs * 1.2) + 'px;font:700 ' + (fs * 1.25) + "px Arial,sans-serif;color:" + G.title + ';">' + esc((fmt.accAboutTitle || "").trim() || "DISCOVER US") + "</div>";
      h += String(fmt.accAboutText).split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => '<div style="margin:0 0 ' + (fs * 0.5) + 'px;font-size:' + (fs * 0.82) + 'px;line-height:1.5;">' + esc(x) + "</div>").join("");
    }
    if ((fmt.accBanner || "").trim()) h += '<img src="' + fmt.accBanner + '" alt="" style="display:block;width:100%;max-width:100%;margin-top:' + (fs * 0.9) + 'px;">';
    h += "</div>";
    return h;
  }
  function fitAccBox(box, maxH) {
    if (!box || !maxH) return;
    box.style.zoom = 1;
    let hgt = box.getBoundingClientRect().height, z = 1, k = 0;
    while (hgt > maxH - 4 && k < 12) { z = z * ((maxH - 6) / hgt); box.style.zoom = z.toFixed(4); hgt = box.getBoundingClientRect().height; k++; }
  }
  function renderProposalPreview(f) {
    const sheetEl = $("fmtProposalPreviewEl");
    if (!sheetEl || !f) return;
    const savedCo = (bizDB && bizDB.company) || {};
    const coNow = {
      name: $("coNameInput").value.trim() || savedCo.name || "",
      address: $("coAddressInput").value.trim() || savedCo.address || "",
      phone: $("coPhoneInput").value.trim() || savedCo.phone || "",
      email: $("coEmailInput").value.trim() || savedCo.email || "",
      logo: savedCo.logo || "",
      website: savedCo.website || ""
    };
    const isQuo = currentFmtTab === "quotation";
    const kindSel = $("fmtPreviewKindSelect");
    const wantAcc = isQuo && kindSel && kindSel.value === "acc";
    const todayIso = new Date().toISOString().slice(0, 10);
    let sample;
    if (wantAcc) {
      sample = {
        kindWord: "QUOTATION", qkind: "acc", number: "QTN-00094", date: todayIso,
        customer: { name: "Lanka Canneries (Pvt) Ltd" },
        items: [
          { name: "Logitech B100 USB Optical Mouse", qty: 10, rate: 1900, specs: [] },
          { name: "TP-Link 8 Port Gigabit Switch", qty: 5, rate: 8500, specs: [] }
        ],
        subtotal: 61500, discount: 0, taxAmount: 0, taxRate: 0, total: 61500, notes: ""
      };
    } else {
      sample = {
        kindWord: isQuo ? "QUOTATION" : "INVOICE",
        number: isQuo ? "QT-00001" : "INV-00001",
        date: todayIso,
        dueDate: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10),
        subject: "LAPTOP SUPPLY PROPOSAL",
        customer: { name: "Sample Customer Pvt Ltd", address: "No 10, Main Street, Colombo 03" },
        items: [
          { name: "HP Victus FA2082WM", qty: 1, rate: 312000, specs: [
            { k: "Operating System", v: "Windows 11 64 Bit" },
            { k: "Processor", v: "Intel Core i5-13420H (up to 4.60 GHz) - 8 Cores, 12 Threads, 12MB Cache" },
            { k: "Graphics", v: "NVIDIA GeForce RTX 4050 Laptop GPU (6 GB GDDR6 dedicated)" },
            { k: "Memory", v: "16GB DDR4-3200 MHz RAM Max Up to 40 GB" },
            { k: "Storage", v: "512GB NVMe SSD" },
            { k: "Display", v: '39.6 cm (15.6") diagonal, FHD (1920 x 1080), 144 Hz, IPS' },
            { k: "Warranty", v: "1 Year Hardware + 2 Year Service Warranty" }
          ] }
        ],
        subtotal: 312000, discount: 0, taxAmount: 0, taxRate: 0, total: 312000
      };
    }
    sheetEl.style.fontFamily = f.font;
    sheetEl.innerHTML = wantAcc ? buildAccHtml(sample, f, { company: coNow }) : buildProposalHtml(sample, f, { company: coNow });
    if (wantAcc) requestAnimationFrame(() => { const bx = sheetEl.querySelector("#accFitBox"); if (bx) fitAccBox(bx, 1060); requestAnimationFrame(fitProposalPreview); });
    else requestAnimationFrame(fitProposalPreview);
  }
  function fitProposalPreview() {
    const vp = $("fmtProposalPrevViewportEl"), sheetEl = $("fmtProposalPreviewEl");
    if (!vp || !sheetEl || !vp.clientWidth) return;
    const scale = vp.clientWidth / 794;
    sheetEl.style.transform = "scale(" + scale + ")";
    vp.style.height = Math.max(220, Math.round(sheetEl.scrollHeight * scale)) + "px";
  }
  function openPrint(doc, kind) {
    const co = (bizDB && bizDB.company) || {};
    if (kind === "QUOTATION") {
      const fmt = Object.assign(docFormatDefaults(), (bizDB && (bizDB.quoteFormat || bizDB.docFormat)) || {});
      const isAccDoc = doc.qkind === "acc";
      const inner = isAccDoc ? buildAccHtml(Object.assign({}, doc, { kindWord: kind }), fmt, { company: co }) : buildProposalHtml(Object.assign({}, doc, { kindWord: kind }), fmt, { company: co });
      sysWrapPrint(inner, 12, "Quotation " + (doc.number || ""));
      return;
    }
    const fmt = Object.assign(docFormatDefaults(), (bizDB && bizDB.docFormat) || {});
    sysShowPreview(sysInvoiceDoc(doc, fmt, co, true), sysInvoiceDoc(doc, fmt, co, false));
  }
  $("printCloseBtn").addEventListener("click", () => { $("printModalEl").hidden = true; });
  $("printNowBtn").addEventListener("click", () => {
    const m = $("printModalEl");
    if (m && m.classList.contains("sysMode") && !m.classList.contains("letterMode") && sysPrintHtml) sysSlipPrint(sysPrintHtml);
    else window.print();
  });
  // ================= SYSTEM print engine (standalone A4 documents) =================
  // Print rendering follows the attached SYSTEM-main templates: a complete
  // standalone HTML document with @page A4 margins, printed through a hidden
  // iframe (the SYSTEM slipPrintDoc method). Editors/data are unchanged.
  let sysPrintHtml = null;
  function exitSysPreview() {
    const m = $("printModalEl"); if (m) m.classList.remove("sysMode");
    const f = $("sysPrintPreviewEl"); if (f) { f.hidden = true; f.removeAttribute("srcdoc"); }
    sysPrintHtml = null;
  }
  function sysSlipPrint(html) {
    const f = document.createElement("iframe");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(() => {
      try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {}
      setTimeout(() => f.remove(), 60000);
    }, 500);
  }
  function sysShowPreview(previewHtml, printHtml) {
    const m = $("printModalEl");
    m.classList.remove("letterMode"); m.classList.remove("jobMode"); m.classList.add("sysMode");
    m.hidden = false;
    const f = $("sysPrintPreviewEl");
    if (f) { f.hidden = false; f.srcdoc = previewHtml || printHtml; }
    sysPrintHtml = printHtml || previewHtml;
    window.scrollTo({ top: 0 });
  }
  function sysFitJs(HHmm, Mmm) {
    const H = Math.round((HHmm - 2 * Mmm) * 3.7795) - 10;
    return "<script>(function(){var f=document.getElementById('fitbox');if(!f)return;var H=" + H + ";function fit(){f.style.zoom=1;var h=f.getBoundingClientRect().height,z=1,k=0;while(h>H-4&&k<12){z=z*((H-6)/h);f.style.zoom=z.toFixed(4);h=f.getBoundingClientRect().height;k++}}fit();window.addEventListener('load',fit);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);var im=f.querySelectorAll('img');for(var i=0;i<im.length;i++)im[i].addEventListener('load',fit)})()<\/script>";
  }
  function sysFontLink() { return '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&display=swap" rel="stylesheet">'; }
  // Wrap an existing inline-style builder HTML (quotation / PO / proforma / advance)
  // in a standalone A4 document with the SYSTEM fit-to-one-page script.
  function sysInlineDoc(inner, opts) {
    const o = opts || {}, M = o.margin != null ? o.margin : 12, pv = !!o.pv;
    const css = "@page{size:A4;margin:" + M + "mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
      "html,body{margin:0;padding:0}body{font:12px/1.4 Arial,Helvetica,sans-serif;color:#000;" + (pv ? "background:#dfe3e8;" : "") + "}" +
      ".sheet{" + (pv ? "width:210mm;min-height:297mm;padding:" + M + "mm;background:#fff;margin:0 auto;" : "") + "}";
    return "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>" + jobEsc(o.title || "Document") + "</title>" + sysFontLink() + "<style>" + css + "</style></head><body><div class=\"sheet\"><div id=\"fitbox\">" + inner + "</div></div>" + sysFitJs(297, M) + "</body></html>";
  }
  function sysWrapPrint(inner, margin, title) {
    sysShowPreview(sysInlineDoc(inner, { margin: margin, title: title, pv: true }), sysInlineDoc(inner, { margin: margin, title: title, pv: false }));
  }
  function sysWtyText(m) {
    m = +m || 0; if (!m) return "";
    return m % 12 === 0 ? (m / 12) + (m === 12 ? " YEAR" : " YEARS") : m + (m === 1 ? " MONTH" : " MONTHS");
  }
  // ---------- INVOICE (SYSTEM invDoc, A4) ----------
  function sysInvoiceDoc(doc, fmtIn, coIn, pv) {
    const fmt = Object.assign(docFormatDefaults(), fmtIn || {});
    const co = coIn || ((bizDB && bizDB.company) || {});
    const esc = jobEsc;
    const M = 10, W = 210, H = 297;
    let fs = Number(fmt.bodySize) || 12; if (fs > 13) fs = 12;
    const nameSize = Math.max(18, Math.min(30, Number(fmt.companySize) || 26));
    const titleSize = Math.max(16, Math.min(40, Number(fmt.titleSize) || 26));
    const logoH = Math.min(Number(fmt.logoSize) || 80, 110);
    const cust = doc.customer || {};
    const stockByName = {};
    ((bizDB && bizDB.stock) || []).forEach(s => { if (s && s.name) stockByName[String(s.name).toLowerCase()] = s; });
    const custCode = (() => {
      const rec = ((bizDB && bizDB.customers) || []).find(c => c && String(c.name || "").trim().toLowerCase() === String(cust.name || "").trim().toLowerCase() && String(cust.name || "").trim());
      return rec && rec.code ? String(rec.code) : "";
    })();
    const items = (doc.items || []).map(it => {
      const st = stockByName[String(it.name || "").toLowerCase()];
      const serials = (it.serials || []).map(x => (typeof x === "string" ? x : (x && x.serial != null ? String(x.serial) : ""))).filter(Boolean);
      return {
        code: it.sku || (st && st.sku && st.sku !== "—" ? String(st.sku) : ""),
        desc: it.name || "",
        details: (it.specs || []).filter(s => s && String(s.k || "").trim() && String(s.v || "").trim()).map(s => s.k + ": " + s.v).join("\n"),
        serials: serials, qty: it.qty, price: Number(it.rate) || 0,
        amount: (Number(it.qty) || 0) * (Number(it.rate) || 0)
      };
    });
    const showC = items.some(i => i.code);
    const showW = (Number(doc.warrantyMonths) || 0) > 0;
    const serList = (arr) => arr.map(t => "<div>" + esc(t) + "</div>").join("");
    const rows = items.map(l =>
      "<tr>" + (showC ? "<td>" + esc(l.code) + "</td>" : "") +
      "<td>" + esc(l.desc) + (l.details ? "<div class=\"dt\">" + esc(l.details).replace(/\n/g, "<br>") + "</div>" : "") + (l.serials.length ? serList(l.serials) : "") + "</td>" +
      (showW ? "<td style=\"text-align:center;white-space:nowrap\">" + esc(sysWtyText(doc.warrantyMonths)) + "</td>" : "") +
      "<td class=\"r\">" + esc(l.qty != null ? l.qty : "") + "</td><td class=\"r\">" + fmtMoneyPlain(l.price) + "</td><td class=\"r\">" + fmtMoneyPlain(l.amount) + "</td></tr>"
    ).join("");
    const cw = [];
    if (showC) cw.push(13);
    cw.push(100 - (showC ? 13 : 0) - (showW ? 11 : 0) - 37);
    if (showW) cw.push(11);
    cw.push(6, 15, 16);
    let acc = 0;
    const vlines = cw.slice(0, -1).map(w => { acc += w; return "<div class=\"vl\" style=\"left:" + acc + "%\"></div>"; }).join("");
    const colg = "<colgroup>" + cw.map(w => "<col style=\"width:" + w + "%\">").join("") + "</colgroup>";
    const pays = Array.isArray(doc.payments) ? doc.payments : [];
    const paidTot = pays.reduce((a, p) => a + (Number(p.amt != null ? p.amt : p.amount) || 0), 0);
    const bal = Math.max(0, (Number(doc.total) || 0) - paidTot);
    const payRows = pays.length
      ? pays.map(p => "<tr class=\"pr\"><td>" + esc((p.m || p.method || "Payment") + ((p.ref ? " (" + p.ref + ")" : ""))) + "</td><td>" + fmtMoneyPlain(p.amt != null ? p.amt : p.amount) + "</td></tr>").join("") +
        (bal > 0.005 ? "<tr class=\"pr\"><td>Balance</td><td>" + fmtMoneyPlain(bal) + "</td></tr>" : "")
      : "";
    const totRows = (Number(doc.discount) || 0) > 0
      ? "<tr><td>Subtotal</td><td>" + fmtMoneyPlain(doc.subtotal || 0) + "</td></tr><tr><td>Discount</td><td>" + fmtMoneyPlain(doc.discount) + "</td></tr>"
      : "";
    const taxRow = (Number(doc.taxAmount) || 0) > 0
      ? "<tr><td>Tax" + ((Number(doc.taxRate) || 0) ? " (" + doc.taxRate + "%)" : "") + "</td><td>" + fmtMoneyPlain(doc.taxAmount) + "</td></tr>"
      : "";
    const tot = "<table class=\"tt\">" + totRows + taxRow + "<tr class=\"g\"><td>Total</td><td>" + fmtMoneyPlain(doc.total) + "</td></tr>" + payRows + "</table>";
    const termsTxt = (fmt.termsText || "").trim();
    const termsBlk = (fmt.showTerms !== false && termsTxt)
      ? "<div class=\"tm\"><b><u>" + esc((fmt.termsTitle || "").trim() || "TERMS & CONDITIONS") + "</u></b><div>" + esc(termsTxt).replace(/\n/g, "<br>") + "</div></div>"
      : "";
    const notesBlk = (doc.notes || "").trim()
      ? "<div style=\"margin-top:6px;font-size:" + (fs * 0.92) + "px;white-space:pre-line;\">" + esc(doc.notes) + "</div>"
      : "";
    const footerTxt = (fmt.footerText || "").trim() || "Thank you for your business.";
    let sigR = (fmt.signatureText || "").trim();
    if (!sigR || sigR === "Authorised Signature") sigR = "Customer signature";
    const sigLabels = ["Prepared by", sigR].filter(Boolean);
    const sig = (fmt.showSign !== false && sigLabels.length)
      ? "<div class=\"sGrow\"><div class=\"sg\">" + sigLabels.map(x => "<div>" + esc(x) + "</div>").join("") + "</div></div>"
      : "";
    const cl = (x) => (x ? "<div>" + esc(x) + "</div>" : "");
    const contact = [
      co.phone ? "Mob : " + co.phone : "",
      co.email ? "Email : " + co.email : "",
      co.website ? "Website : " + co.website : ""
    ].filter(Boolean).map(esc).join("&nbsp;&nbsp;&nbsp;");
    const comp = "<div><div class=\"nm\">" + esc(co.name || "Your Company") + "</div>" +
      String(co.address || "").split("\n").filter(Boolean).map(cl).join("") +
      (contact ? "<div>" + contact + "</div>" : "") + "</div>";
    const logo = (fmt.showLogo !== false && co.logo)
      ? "<img src=\"" + co.logo + "\" alt=\"\" style=\"height:" + logoH + "px;width:auto;max-width:100%;display:block\">"
      : "";
    const head = fmt.layout === "center"
      ? "<div class=\"c\">" + logo + comp + "</div>"
      : fmt.layout === "left"
        ? "<div class=\"hd\"><div class=\"co\">" + logo + comp + "</div></div>"
        : "<div class=\"hd\"><div>" + comp + "</div><div>" + logo + "</div></div>";
    const titleTxt = (fmt.titleText || "").trim() || "INVOICE";
    const termsVal = doc.dueDate ? "Due " + doc.dueDate : (doc.status || "");
    const meta = "<table class=\"mt\">" +
      "<tr><th>Invoice #</th><td>" + esc(doc.number || "") + "</td></tr>" +
      "<tr><th>Date</th><td>" + esc(doc.date || "") + "</td></tr>" +
      "<tr><th>Terms</th><td>" + esc(termsVal) + "</td></tr>" +
      "<tr><th>PO No</th><td>" + esc(doc.poNo || "") + "</td></tr>" +
      "<tr><th>Rep Code</th><td>" + esc(doc.rep || "") + "</td></tr></table>";
    const custBlk = "<div class=\"cbox\"><div class=\"cr\"><span>Customer :</span><span>" + esc(custCode) + "</span></div>" +
      "<div class=\"cn\">" + esc(cust.name || "") + "</div>" +
      (cust.address ? "<div>" + esc(cust.address).replace(/\n/g, "<br>") + "</div>" : "") +
      (cust.phone ? "<div>" + esc(cust.phone) + "</div>" : "") + "</div>";
    const css = "@page{size:A4;margin:" + M + "mm}" +
      "*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
      "html,body{margin:0}" +
      "body{font:" + fs + "px/1.4 Arial,Helvetica,sans-serif;color:#000;" + (pv ? "background:#dfe3e8;" : "") + "}" +
      ".sheet{" + (pv ? "width:" + W + "mm;padding:" + M + "mm;background:#fff;margin:0 auto;" : "width:" + (W - 2 * M) + "mm;") + "}" +
      ".pg{display:flex;flex-direction:column;width:100%;min-height:" + (H - 2 * M - 2) + "mm;overflow-x:clip;border:1.5px solid #000;padding:4mm}" +
      ".sGrow{margin-top:auto}" +
      ".nm{font-size:" + nameSize + "px;font-weight:700;line-height:1.15;margin-bottom:2px}" +
      ".ti{font-size:" + titleSize + "px;text-align:center;text-decoration:underline;margin:6px 0 4px;letter-spacing:1px;white-space:pre-wrap}" +
      ".hd{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.co{display:flex;gap:14px;align-items:flex-start}.c{text-align:center}" +
      ".mrow{display:flex;gap:16px;align-items:flex-start;margin-top:6px}.mrow>.cw{flex:1}.mrow>.mw{width:40%}" +
      ".cbox{border:1.5px solid #000;border-radius:14px;padding:6px 12px;min-height:26mm;height:100%}.cr{display:flex;justify-content:space-between}.cn{margin-top:4px;font-weight:600}" +
      ".mt{border-collapse:collapse;width:100%}.mt th{text-align:left;padding:3px 8px 3px 0;white-space:nowrap}.mt td{padding:3px 0}" +
      ".itbox{position:relative;flex:1 0 auto;min-height:60mm;border:1.5px solid #000;margin-top:10px}" +
      ".itbox .vl{position:absolute;top:0;bottom:0;border-left:1px solid #000;z-index:0}" +
      ".it{position:relative;z-index:1;width:100%;border-collapse:collapse;table-layout:fixed}" +
      ".it th{border-bottom:1.5px solid #000;padding:4px 6px;text-align:center}" +
      ".it td{padding:3px 6px;vertical-align:top;overflow-wrap:anywhere}" +
      ".r{text-align:right}.dt{font-size:.9em}" +
      ".btm{display:flex;justify-content:flex-end;gap:12px;margin-top:6px;align-items:flex-start}.btm>.tt2{width:44%}.tfull{margin-top:8px}" +
      ".tm{font-size:9px;line-height:1.3}" +
      ".tt{border-collapse:collapse;width:100%}.tt td{border:1.5px solid #000;padding:4px 8px}.tt td:last-child{text-align:right}.tt tr.g td{font-weight:700}.tt tr.pr td{font-size:.92em;padding:2px 8px}" +
      ".sg{display:flex;justify-content:space-between;gap:20px;margin-top:26px}.sg div{border-top:1px solid #000;padding-top:3px;flex:1;text-align:center}";
    const html = "<div class=\"sheet\"><div class=\"pg\">" + head +
      "<div class=\"ti\">" + esc(titleTxt) + "</div>" +
      "<div class=\"mrow\"><div class=\"cw\">" + custBlk + "</div><div class=\"mw\">" + meta + "</div></div>" +
      "<div class=\"itbox\">" + vlines + "<table class=\"it\">" + colg + "<thead><tr>" +
      (showC ? "<th>Code</th>" : "") + "<th>Item Description</th>" + (showW ? "<th>Wty</th>" : "") + "<th>Qty</th><th>Unit Price</th><th>Amount</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      notesBlk +
      "<div class=\"btm\"><div class=\"tt2\">" + tot + "</div></div>" +
      (termsBlk ? "<div class=\"tfull\">" + termsBlk + "</div>" : "") +
      "<p style=\"text-align:center;margin:10px 0 0\">" + esc(footerTxt) + "</p>" +
      sig + "</div></div>";
    return "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>" + esc(doc.number || "Invoice") + "</title>" + sysFontLink() + "<style>" + css + "</style></head><body>" + html + "</body></html>";
  }
  // ---------- JOB NOTE (SYSTEM jobDoc, A4) ----------
  function sysJobDoc(job, fmtIn, coIn, pv) {
    const fmt = Object.assign(jobFormatDefaults(), fmtIn || {});
    const co = coIn || ((bizDB && bizDB.company) || {});
    const j = job || {};
    const esc = jobEsc;
    const A = fmt.accent || "#e8731a";
    const M = 7;
    let fs = Number(fmt.bodySize) || 10.5; if (fs >= 12.5) fs = 10.5;
    const W = 210 - 2 * M, H = 297 - 2 * M;
    const G = { border: "#6a6a6a", headBg: "#e8e8e8", headText: "#111111", label: "#111111", value: "#111111", line: "#c4c4c4", title: "#1d2b3a", subtitle: "#444444", box: "#444444" };
    const bc = G.border, hb = G.headBg, ht = G.headText, lc = G.label, vc = G.value, ln = G.line, cbc = G.box;
    const ff = "Arial, Helvetica, sans-serif";
    const coName = co.name || "Your Company";
    const addr = String(co.address || "").split("\n").filter(Boolean).join(", ");
    const phoneDisp = (fmt.phoneText || "").trim() || co.phone || "";
    const contact = phoneDisp ? "Contact: " + phoneDisp : "";
    const foot = (fmt.footerText || "").trim() || [coName, addr, co.phone || ""].filter(Boolean).join("   |   ");
    const logo = (fmt.showLogo && co.logo) ? co.logo : "";
    const titleTxt = fmt.showTitle === false ? "" : ((fmt.titleText || "").trim() || "JOB NOTE");
    const subtitleTxt = fmt.showSubtitle === false ? "" : ((fmt.subtitleText || "").trim() || "SERVICE INTAKE / REPAIR RECORD");
    const titlePx = Math.min(Number(fmt.titleSize) || Math.round(fs * 2.6), 36);
    const secTitle = (keyName, defTitle) => {
      const rawTitles = fmt.sectionTitles || {};
      const raw = rawTitles[keyName];
      return (raw === undefined ? defTitle : String(raw)).trim();
    };
    const lb = (t) => "<b>" + esc(t) + "</b>";
    const cell = (l, v, fl) => "<div class=\"gc\" style=\"flex:" + (fl || 1) + "\">" + lb(l) + "<span class=\"v\">" + esc(v) + "</span></div>";
    const sec = (keyName, defTitle, body, cls) => {
      const t = secTitle(keyName, defTitle);
      return "<div class=\"sec" + (cls ? " " + cls : "") + "\">" + (t ? "<div class=\"sh\">" + esc(t) + "</div>" : "") + body + "</div>";
    };
    const ci = (list, selArr, otherTxt) =>
      list.map(x => "<span class=\"ci\"><i class=\"cb\">" + ((selArr || []).includes(x) ? "&#10003;" : "") + "</i>" + esc(x) + (/other/i.test(x) && otherTxt ? ": <u>" + esc(otherTxt) + "</u>" : "") + "</span>").join("");
    const rich = (v, color) => "<div style=\"color:" + color + "\">" + esc(v || "").replace(/\n/g, "<br>") + "</div>";
    const selectedTech = (j.technicians || []).filter(Boolean).join(", ");
    const custDisp = (j.customer || "") + (j.customerCode ? "  (" + j.customerCode + ")" : "");
    const dtDisp = j.dateTime ? String(j.dateTime).replace("T", " ") : "";
    const rbName = (j.receivedByName || "").trim() || (j.technicians && j.technicians[0]) || "STAFF";
    const js2 = (bizDB && bizDB.jobSettings) || {};
    const rulesDefault = "A hard disk or operating system failure may require formatting and cause data loss. Please back up important data and programs before handing over any device. {COMPANY} WILL NOT BE RESPONSIBLE FOR LOSS OF DATA. Customers will be informed when repairs are complete and are requested to collect items within 14 days. Items uncollected after 30 days may incur storage charges; the original collection and disposal conditions apply.";
    const rulesTxt = (((js2.rules != null ? js2.rules : "") || "").trim() || rulesDefault).replace(/\{COMPANY\}/g, String(coName || "THE COMPANY").toUpperCase());
    const css = "@page{size:A4;margin:" + M + "mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
      "html,body{margin:0}body{font:" + fs + "px/1.3 " + ff + ";color:" + vc + ";" + (pv ? "background:#dfe3e8;" : "") + "}" +
      ".sheet{" + (pv ? "width:210mm;padding:" + M + "mm;background:#fff;margin:0 auto;min-height:297mm;" : "width:" + W + "mm;") + "}" +
      ".jp{display:flex;flex-direction:column;min-height:" + (H - 2) + "mm;width:100%;border-top:2.2mm solid " + A + "}" +
      ".jh{display:flex;justify-content:space-between;align-items:center;padding:1.6mm 0 .7mm}.jh img{display:block}" +
      ".t1{font-size:" + titlePx + "px;font-weight:800;letter-spacing:1px;text-align:right;color:" + G.title + "}.t2{font-size:" + (fs * 0.85) + "px;letter-spacing:.6px;text-align:right;color:" + G.subtitle + "}" +
      ".jc{display:flex;justify-content:space-between;align-items:flex-end;padding:.7mm 0 1.3mm;border-bottom:1.5px solid " + A + "}.jc b{font-size:" + (fs * 1.25) + "px}.ct{color:" + A + ";font-weight:800;font-size:" + (fs * 1.1) + "px}" +
      ".sec{margin-top:1.8mm;border:1px solid " + bc + "}.sh{background:" + hb + ";color:" + ht + ";border-left:3mm solid " + A + ";padding:1mm 2.5mm;font-weight:800;letter-spacing:.4px;border-bottom:1px solid " + bc + "}" +
      ".gr{display:flex;border-bottom:1px solid " + bc + ";min-height:6.5mm}.gr:last-child{border-bottom:0}" +
      ".gc{display:flex;align-items:flex-end;gap:2.5mm;padding:.8mm 2.5mm;border-right:1px solid " + bc + "}.gc:last-child{border-right:0}.gc b{white-space:nowrap;font-size:" + (fs * 0.92) + "px;color:" + lc + "}" +
      ".v{flex:1;border-bottom:1px solid " + ln + ";min-height:4.6mm;padding:0 1mm;overflow-wrap:anywhere;color:" + vc + "}" +
      ".chk2{display:flex;align-items:center;gap:6mm;flex-wrap:wrap;padding:1.2mm 3mm;border-bottom:1px solid " + bc + ";min-height:6.5mm}.chk2:last-child{border-bottom:0}.chk2>b{min-width:25mm;font-size:" + (fs * 0.92) + "px;color:" + lc + "}" +
      ".ci{display:inline-flex;align-items:center;gap:1.8mm;margin-right:4mm}.cb{display:inline-block;width:4.2mm;height:4.2mm;border:1.2px solid " + cbc + ";color:" + cbc + ";text-align:center;line-height:3.6mm;font-style:normal;font-weight:700;font-size:" + (fs * 1.1) + "px;font-family:'Segoe UI Symbol','DejaVu Sans',Arial,sans-serif}" +
      ".is{display:flex;border-bottom:1px solid " + bc + "}.is>b{width:31mm;padding:.8mm 2.5mm;border-right:1px solid " + bc + ";font-size:" + (fs * 0.92) + "px;color:" + lc + "}" +
      ".rich{white-space:normal}.rich p{margin:0}.rich ul,.rich ol{margin:0 0 0 5mm;padding:0}.rich img{max-width:100%}" +
      ".sigbox{padding:1.5mm 3mm;display:flex;justify-content:space-between;gap:8mm;align-items:flex-end;min-height:20mm}.sigbox .received{flex:1;padding-bottom:.6mm}.sigline{border-top:1px solid " + cbc + ";min-width:52mm;text-align:center;padding-top:.5mm;font-size:" + (fs * 0.72) + "px;color:" + lc + "}.handSig{width:62mm}" +
      ".ruled{flex:1;line-height:5.1mm;min-height:24mm;padding:0 3mm;white-space:pre-wrap;background-image:linear-gradient(to bottom,transparent calc(5.1mm - 1px)," + ln + " calc(5.1mm - 1px));background-size:100% 5.1mm}" +
      ".txt{padding:1.1mm 2.5mm;font-size:" + (fs * 0.76) + "px;line-height:1.25;color:" + vc + "}" +
      ".sigrow{display:flex;justify-content:flex-end;gap:10mm;align-items:flex-end;padding:0 3mm 1.5mm}.sgcol{min-width:48mm;text-align:center}.sgcol img{display:block;margin:0 auto 0;height:12mm;max-width:100%;object-fit:contain}.sgcol .sn{font-size:" + (fs * 0.8) + "px;color:" + vc + "}.sgcol .sl{border-top:1px solid " + cbc + ";font-size:" + (fs * 0.72) + "px;padding-top:.5mm;color:" + lc + "}" +
      ".foot{margin-top:auto;background:" + A + ";color:#fff;font-weight:800;font-size:" + (fs * 0.85) + "px;padding:1.6mm 3mm;display:flex;justify-content:space-between;gap:6mm}" +
      ".sgs{flex:1 1 0;max-height:30mm;min-height:14mm;display:flex;flex-direction:column}.sgs .txt{flex:1;padding-bottom:2mm}" +
      ".spacer{height:2.6mm}";
    const parts = {};
    parts.customer = sec("customer", "CUSTOMER PROFILE",
      "<div class=\"gr\">" + cell("DATE / TIME", dtDisp, 1) + cell("JOB NO", j.jobNo || "", 1) + "</div>" +
      "<div class=\"gr\">" + cell("CUSTOMER", custDisp, 1) + cell("MOBILE", j.mobile || "", 1) + "</div>" +
      "<div class=\"gr\">" + cell("EMAIL", j.email || "", 1) + cell("WHATSAPP", j.whatsapp || "", 1) + "</div>" +
      "<div class=\"gr\">" + cell("PURCHASING DATE", j.purchaseDate || "", 1) + cell("INVOICE NO", j.invoiceNo || "", 1) + "</div>" +
      "<div class=\"gr\"><div class=\"gc\" style=\"flex:1\">" + lb("TECHNICIAN / HANDLER") + "<span class=\"v\" style=\"color:#111111;font-weight:700\">" + esc(selectedTech) + "</span></div></div>" +
      ((j.supplier || j.supplierStatus) ? "<div class=\"gr\"><div class=\"gc\" style=\"flex:1\">" + lb("SUPPLIER / HAND-OVER") + "<span class=\"v\">" + esc([j.supplier || "", j.supplierStatus || ""].filter(Boolean).join(" — ")) + "</span></div></div>" : ""));
    parts.product = sec("product", "PRODUCT PROFILE",
      "<div class=\"chk2\">" + lb("PRODUCT") + ci(JOB_PRODUCT_OPTIONS, j.products, j.otherProduct) + "</div>" +
      "<div class=\"gr\">" + cell("BRAND / MODEL", j.brandModel || j.product || "", 1) + cell("ITEM / REFERENCE", j.itemRef || "", 1) + "</div>" +
      "<div class=\"gr\">" + cell("SERIAL NO.", j.serial || "", 1) + cell("PRODUCT ID", j.productId || "", 1) + "</div>" +
      "<div class=\"is\">" + lb("ISSUE REPORTED") + "<div class=\"ruled rich\">" + rich(j.issue || "", "#d00000") + "</div></div>" +
      "<div class=\"chk2\">" + lb("SERVICE TYPE") + ci(JOB_SERVICE_OPTIONS, j.serviceTypes, j.otherServiceType || "") + "</div>" +
      "<div class=\"chk2\">" + lb("ACCESSORIES") + ci(JOB_ACCESSORY_OPTIONS, j.accessories, j.otherAccessories) + "</div>" +
      "<div class=\"chk2\">" + lb("WORK TYPE") + ci(JOB_WORK_OPTIONS, j.workTypes, j.otherWorkType) + "</div>");
    parts.remarks = sec("remarks", "REMARKS / CONDITION NOTES",
      "<div class=\"ruled rich\" style=\"min-height:20mm;padding-top:0\">" + rich(j.remarks || "", "#d00000") + "</div>");
    parts.rules = sec("rules", "RULES & REGULATIONS",
      "<div class=\"txt\">" + esc(rulesTxt).replace(/\n/g, "<br>") + "</div>");
    const staffSig = (j.signature && /^data:image\//.test(j.signature)) ? "<img src=\"" + j.signature + "\" alt=\"\">" : "";
    parts.authorization = sec("authorization", "CUSTOMER AUTHORIZATION",
      "<div class=\"txt\" style=\"display:flex;justify-content:space-between;gap:8mm;align-items:flex-end\"><span>" + esc("I agree to the conditions stated above and authorize inspection / repair.") + "</span>" +
      "<span class=\"sigrow\" style=\"padding:0\">" +
      "<div class=\"sgcol\">" + staffSig + "<div class=\"sl\">" + esc("RECEIVED BY (" + String(rbName || "STAFF").toUpperCase() + ")") + "</div></div>" +
      "<div class=\"sgcol\"><div class=\"sl\">CUSTOMER SIGNATURE</div></div></span></div>", "sgs");
    parts.delivery = sec("delivery", "DELIVERY ACKNOWLEDGEMENT",
      "<div class=\"txt\">" + esc("I received the above item(s) in good condition.") + "</div>" +
      "<div class=\"sigbox\"><div class=\"received\">" + lb("RECEIVED BY:") + " " + esc(j.receivedPerson || "") + "</div>" +
      "<div class=\"sigline handSig\">RECEIVED PERSON SIGNATURE</div><div class=\"sigline\">DATE</div></div>", "sgs");
    JOB_SECTION_DEFS.forEach(d => { if (fmt.showSections && fmt.showSections[d.key] === false) parts[d.key] = ""; });
    const order = normalizeSectionOrder(fmt.sectionOrder, JOB_SECTION_DEFS);
    const logoH = Math.min(Number(fmt.logoSize) || 60, 110);
    const html = "<div class=\"sheet\"><div class=\"jp\">" +
      "<div class=\"jh\"><div>" + (logo ? "<img src=\"" + logo + "\" style=\"height:" + logoH + "px\" alt=\"\">" : "") + "</div><div>" +
      (titleTxt ? "<div class=\"t1\">" + esc(titleTxt) + "</div>" : "") +
      (subtitleTxt ? "<div class=\"t2\">" + esc(subtitleTxt) + "</div>" : "") + "</div></div>" +
      "<div class=\"jc\"><div><b>" + esc(coName) + "</b><div>" + esc(addr) + "</div>" +
      (co.email ? "<div>Email: " + esc(co.email) + "</div>" : "") + "</div>" +
      (contact ? "<div class=\"ct\">" + esc(contact) + "</div>" : "") + "</div>" +
      order.map(k => parts[k] || "").join("") +
      (fmt.showFooter === false ? "" : "<div class=\"spacer\"></div><div class=\"foot\"><span>" + esc(foot) + "</span></div>") +
      "</div></div>";
    return "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>" + esc(j.jobNo || "Job note") + "</title>" + sysFontLink() + "<style>" + css + "</style></head><body>" + html + "</body></html>";
  }

  // ================= lists =================
  function renderInvoices() {
    const tbody = $("invTbodyEl");
    tbody.innerHTML = "";
    const q = searchQueryFor("invoices");
    const docs = bizDB.invoices
      .slice()
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .filter(d => !q || d.number.toLowerCase().includes(q) || (d.customer.name || "").toLowerCase().includes(q));
    docs.forEach(doc => {
      const tr = el("tr");
      const cNum = el("td"); cNum.appendChild(el("span", "cellMain", doc.number));
      const cDate = el("td", "", fmtDate(doc.date));
      const cCust = el("td");
      cCust.appendChild(el("div", "cellMain", doc.customer.name));
      if (doc.customer.phone) cCust.appendChild(el("div", "cellSub", doc.customer.phone));
      const cTot = el("td"); cTot.appendChild(el("span", "cellMain", fmtMoney(doc.total)));
      if ((doc.payments || []).length) cTot.appendChild(el("div", "cellSub", "Paid " + fmtMoney(invPaidTotal(doc)) + " · Bal " + fmtMoney(invBalance(doc))));
      const cStatus = el("td");
      cStatus.appendChild(statusSelect(doc.status, ["Unpaid", "Partial", "Paid"], (val) => {
        doc.status = val;
        saveBizDB();
        renderAllBusiness();
        showToast(doc.number + " marked " + val + ".");
      }));
      const cAct = el("td");
      const actions = el("div", "rowActions");
      actions.appendChild(miniBtn("View", "", () => openPrint(doc, "INVOICE")));
      actions.appendChild(miniBtn("Payments", "", () => openPaymentsModal(doc)));
      if (doc.status !== "Paid") {
        actions.appendChild(miniBtn("Mark Paid", "miniBtnGreen", () => {
          doc.status = "Paid";
          saveBizDB();
          renderAllBusiness();
          showToast(doc.number + " marked Paid.");
        }));
      }
      if (hasPerm("delete")) actions.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        applyStock(doc.items, +1);
        bizDB.warranties = bizDB.warranties.filter(w => w.invoiceNo !== doc.number);
        bizDB.invoices = bizDB.invoices.filter(i => i.id !== doc.id);
        saveBizDB();
        renderAllBusiness();
        showToast(doc.number + " deleted — stock restored.");
      }));
      cAct.appendChild(actions);
      tr.appendChild(cNum); tr.appendChild(cDate); tr.appendChild(cCust); tr.appendChild(cTot); tr.appendChild(cStatus); tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("invEmptyEl").hidden = docs.length > 0;
    $("invTableCardEl").hidden = docs.length === 0;
  }

  // ---- invoice payments (multiple) + daily sales ----
  const PAY_METHODS = ["Cash", "Card", "Bank transfer", "Cheque", "Credit"];
  function invPaidTotal(doc) { return (doc.payments || []).reduce((t, p) => t + (Number(p.amt) || 0), 0); }
  function invBalance(doc) { return Math.round(((Number(doc.total) || 0) - invPaidTotal(doc)) * 100) / 100; }
  function invStatusFromPayments(doc) {
    const paid = invPaidTotal(doc);
    if (paid <= 0) return doc.status === "Paid" ? "Paid" : "Unpaid";
    return paid >= (Number(doc.total) || 0) ? "Paid" : "Partial";
  }
  function createPaymentRow(pay) {
    const row = el("div", "payRow");
    const mSel = el("select", "bizInput payMethod");
    PAY_METHODS.forEach(m => { const o = el("option"); o.value = m; o.textContent = m; if (pay && pay.m === m) o.selected = true; mSel.appendChild(o); });
    const amt = el("input", "bizInput payAmt"); amt.type = "number"; amt.min = "0"; amt.step = "0.01"; amt.placeholder = "Amount (Rs.)"; amt.value = pay && pay.amt != null ? pay.amt : "";
    const ref = el("input", "bizInput payRef"); ref.type = "text"; ref.placeholder = "Bank / reference or cheque no (optional)"; ref.value = pay && pay.ref ? pay.ref : "";
    const del = el("button", "itRemove payRemoveBtn", "×"); del.type = "button"; del.setAttribute("aria-label", "Remove payment");
    row.appendChild(mSel); row.appendChild(amt); row.appendChild(ref); row.appendChild(del);
    return row;
  }
  function collectPaymentsFrom(container) {
    const out = [];
    if (!container) return out;
    container.querySelectorAll(".payRow").forEach(r => {
      const amt = parseFloat(r.querySelector(".payAmt").value) || 0;
      if (amt > 0) out.push({ m: r.querySelector(".payMethod").value, amt: amt, ref: r.querySelector(".payRef").value.trim(), date: todayStr(0) });
    });
    return out;
  }
  $("invAddPaymentBtn").addEventListener("click", () => {
    $("invPaymentRows").appendChild(createPaymentRow(null));
    recalcEditor(EDITORS.inv);
  });
  $("invPaymentRows").addEventListener("click", (e) => {
    const b = e.target.closest(".payRemoveBtn");
    if (!b) return;
    b.closest(".payRow").remove();
    recalcEditor(EDITORS.inv);
  });
  let payModalEl = null, payModalDocId = null;
  function updatePayModalSummary() {
    const doc = bizDB.invoices.find(i => i.id === payModalDocId);
    if (!doc || !payModalEl) return;
    const paid = collectPaymentsFrom(payModalEl.querySelector("#payModalRows")).reduce((t, p) => t + p.amt, 0);
    payModalEl.querySelector("#payModalSummaryEl").textContent = "Invoice total " + fmtMoney(doc.total) + " · Paid " + fmtMoney(paid) + " · Balance " + fmtMoney(Math.max(0, (Number(doc.total) || 0) - paid));
  }
  function savePaymentsModal() {
    const doc = bizDB.invoices.find(i => i.id === payModalDocId);
    if (!doc) return;
    const existing = doc.payments || [];
    const collected = collectPaymentsFrom(payModalEl.querySelector("#payModalRows"));
    doc.payments = collected.map(p => {
      const match = existing.find(x => x.m === p.m && (Number(x.amt) || 0) === p.amt && (x.ref || "") === p.ref);
      return { m: p.m, amt: p.amt, ref: p.ref, date: match && match.date ? match.date : todayStr(0) };
    });
    if (doc.payments.length) doc.status = invStatusFromPayments(doc);
    saveBizDB();
    payModalEl.hidden = true;
    renderAllBusiness();
    showToast(doc.number + " payments saved — balance " + fmtMoney(invBalance(doc)) + ".");
  }
  function openPaymentsModal(doc) {
    if (!payModalEl) {
      payModalEl = el("div", "payModalOverlay");
      payModalEl.innerHTML = '<div class="payModalCard"><div class="editorHead"><h3 id="payModalTitleEl">Payments</h3><button type="button" class="ghostBtn" id="payModalCloseBtn">Close</button></div><div id="payModalRows"></div><button type="button" class="addItemBtn" id="payModalAddBtn">+ Add payment</button><p class="editorHint" id="payModalSummaryEl"></p><div class="editorActions"><button type="button" class="primaryBtn" id="payModalSaveBtn">Save payments</button></div></div>';
      document.body.appendChild(payModalEl);
      payModalEl.querySelector("#payModalCloseBtn").addEventListener("click", () => { payModalEl.hidden = true; });
      payModalEl.querySelector("#payModalAddBtn").addEventListener("click", () => { payModalEl.querySelector("#payModalRows").appendChild(createPaymentRow(null)); updatePayModalSummary(); });
      payModalEl.querySelector("#payModalRows").addEventListener("click", (e) => { const b = e.target.closest(".payRemoveBtn"); if (b) { b.closest(".payRow").remove(); updatePayModalSummary(); } });
      payModalEl.querySelector("#payModalRows").addEventListener("input", updatePayModalSummary);
      payModalEl.querySelector("#payModalSaveBtn").addEventListener("click", savePaymentsModal);
    }
    payModalDocId = doc.id;
    payModalEl.querySelector("#payModalTitleEl").textContent = "Payments — " + doc.number;
    const rowsC = payModalEl.querySelector("#payModalRows");
    rowsC.innerHTML = "";
    (doc.payments && doc.payments.length ? doc.payments : [null]).forEach(p => rowsC.appendChild(createPaymentRow(p)));
    payModalEl.hidden = false;
    updatePayModalSummary();
  }
  function dailySalesRows(from, to) {
    const rows = [];
    bizDB.invoices.forEach(inv => {
      (inv.payments || []).forEach(p => {
        const d = p.date || inv.date || "";
        if (from && d < from) return;
        if (to && d > to) return;
        rows.push({ date: d, customer: (inv.customer && inv.customer.name) || "", invNo: inv.number, rep: inv.rep || "", method: p.m, amt: Number(p.amt) || 0, ref: p.ref || "" });
      });
    });
    rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.invNo).localeCompare(String(b.invNo))));
    return rows;
  }
  function renderDailySales() {
    const from = $("dsFromInput").value, to = $("dsToInput").value;
    const rows = dailySalesRows(from, to);
    const out = $("dsResultEl");
    if (!rows.length) { out.innerHTML = '<span class="cellSub">No payments in this period.</span>'; return; }
    const totals = {};
    let grand = 0;
    rows.forEach(r => { totals[r.method] = (totals[r.method] || 0) + r.amt; grand += r.amt; });
    const tbl = el("table", "bizTable");
    tbl.innerHTML = "<thead><tr><th>Date</th><th>Customer</th><th>Invoice</th><th>Rep</th><th>Method</th><th>Reference</th><th style=\"text-align:right\">Amount</th></tr></thead>";
    const tb = el("tbody");
    rows.forEach(r => {
      const tr = el("tr");
      tr.appendChild(el("td", "", fmtDate(r.date)));
      tr.appendChild(el("td", "", r.customer));
      tr.appendChild(el("td", "", r.invNo));
      tr.appendChild(el("td", "", r.rep));
      tr.appendChild(el("td", "", r.method));
      tr.appendChild(el("td", "", r.ref));
      const cA = el("td", "", fmtMoney(r.amt)); cA.style.textAlign = "right"; tr.appendChild(cA);
      tb.appendChild(tr);
    });
    tbl.appendChild(tb);
    out.innerHTML = "";
    out.appendChild(tbl);
    const sum = el("div", "totalsBox");
    sum.style.maxWidth = "420px"; sum.style.marginLeft = "auto";
    PAY_METHODS.forEach(m => {
      if (totals[m]) {
        const row = el("div", "totalsRow");
        row.appendChild(el("span", "", m));
        row.appendChild(el("span", "", fmtMoney(totals[m])));
        sum.appendChild(row);
      }
    });
    const grow = el("div", "totalsRow grand");
    grow.appendChild(el("span", "", "Grand total"));
    grow.appendChild(el("span", "", fmtMoney(grand)));
    sum.appendChild(grow);
    out.appendChild(sum);
  }
  function printDailySales() {
    exitSysPreview();
    const from = $("dsFromInput").value, to = $("dsToInput").value;
    const rows = dailySalesRows(from, to);
    const sheet = $("printSheet");
    if (!classicSheetHTML && sheet.querySelector("#printDocTitleEl")) classicSheetHTML = sheet.innerHTML;
    const co = bizDB.company || {};
    let h = '<div style="font-family:Inter,Arial,sans-serif;">';
    h += '<div style="font-size:22px;font-weight:800;">' + jobEsc(co.name || "Your Company") + '</div>';
    h += '<div style="font-size:12px;color:#5b6478;margin:2px 0 14px;">Daily Sales — ' + jobEsc(from || "…") + " to " + jobEsc(to || "…") + "</div>";
    h += '<table style="width:100%;border-collapse:collapse;font-size:13px;"><thead><tr>' + ["Date", "Customer", "Invoice", "Rep", "Method", "Reference"].map(t => '<th style="border:1px solid #333;background:#e9edf5;padding:6px 8px;text-align:left;">' + t + '</th>').join("") + '<th style="border:1px solid #333;background:#e9edf5;padding:6px 8px;text-align:right;">Amount</th></tr></thead><tbody>';
    let grand = 0;
    rows.forEach(r => {
      grand += r.amt;
      h += "<tr>" + [fmtDate(r.date), r.customer, r.invNo, r.rep, r.method, r.ref].map(v => '<td style="border:1px solid #333;padding:6px 8px;">' + jobEsc(String(v)) + "</td>").join("") + '<td style="border:1px solid #333;padding:6px 8px;text-align:right;">' + fmtMoneyPlain(r.amt) + "</td></tr>";
    });
    h += '<tr><td colspan="6" style="border:1px solid #333;padding:6px 8px;font-weight:700;text-align:right;">Grand Total</td><td style="border:1px solid #333;padding:6px 8px;text-align:right;font-weight:700;">' + fmtMoneyPlain(grand) + "</td></tr></tbody></table></div>";
    sheet.innerHTML = h;
    sheet.style.fontFamily = "Inter, Arial, sans-serif";
    $("printModalEl").classList.remove("letterMode");
    $("printModalEl").classList.remove("jobMode");
    $("printModalEl").hidden = false;
    window.scrollTo({ top: 0 });
  }
  $("dsFromInput").value = todayStr(0);
  $("dsToInput").value = todayStr(0);
  $("dsRunBtn").addEventListener("click", renderDailySales);
  $("dsPrintBtn").addEventListener("click", printDailySales);
  const dsNavBtn = document.querySelector('[data-section="dailysales"]');
  if (dsNavBtn) dsNavBtn.addEventListener("click", () => setTimeout(renderDailySales, 60));

  // ---- purchase orders / advance receipts / proformas (from the attached HTML system) ----
  function poFormatDefaults() {
    return { font: "Calibri, Arial, Helvetica, sans-serif", fontSize: 12, accent: "#323E4F", border: "#000000", headBg: "#f2f2f2", headText: "#000000", text: "#262626", title: "PURCHASE ORDER", showLH: true, showLogo: true, terms: "Please quote the PO number on your invoice and delivery note\nGoods must be delivered in good condition with warranty\nDelivery as per the date mentioned above", showSign: true, sign1: "Prepared by", sign2: "Authorized by", supLabel: "Supplier" };
  }
  function advFormatDefaults() {
    return { font: "Calibri, Arial, Helvetica, sans-serif", fontSize: 11, accent: "#323E4F", border: "#000000", headBg: "#f2f2f2", headText: "#000000", text: "#262626", title: "ADVANCE RECEIPT", showLH: true, showLogo: true, terms: "Advance payment is received to reserve the above item(s)\nBalance must be paid when the item is collected\nAdvance is non-refundable unless agreed in writing", showSign: true, sign1: "Customer signature", sign2: "Authorized by" };
  }
  function pfFormatDefaults() {
    return { font: "Calibri, Arial, Helvetica, sans-serif", fontSize: 12, accent: "#323E4F", border: "#000000", headBg: "#f2f2f2", headText: "#000000", text: "#262626", title: "PROFORMA INVOICE", showLH: true, showLogo: true, terms: "This is a proforma invoice and not a tax invoice\nGoods will be released after payment\nPrices are valid until the date mentioned above", bankName: "", bankAcc: "", bankNo: "", showSign: true, sign1: "Customer signature", sign2: "Authorized by", aboutTitle: "DISCOVER US", about: "", banner: "" };
  }
  function showSheetPrint(html) {
    exitSysPreview();
    const sheet = $("printSheet");
    if (!classicSheetHTML && sheet.querySelector("#printDocTitleEl")) classicSheetHTML = sheet.innerHTML;
    sheet.style.fontFamily = "Calibri, Arial, Helvetica, sans-serif";
    sheet.style.maxWidth = "";
    sheet.innerHTML = html;
    $("printModalEl").classList.remove("letterMode");
    $("printModalEl").classList.remove("jobMode");
    $("printModalEl").hidden = false;
    window.scrollTo({ top: 0 });
  }
  function poPfHeader(co, fmt, titleTxt) {
    const fs = Number(fmt.fontSize) || 12;
    const logoHtml = (fmt.showLogo !== false && co.logo) ? '<img src="' + co.logo + '" alt="" style="display:block;height:44px;max-width:320px;object-fit:contain;">' : "";
    let h = '<table style="width:100%;border-collapse:collapse;"><tr><td style="padding:0;vertical-align:middle;">' + logoHtml + '</td><td style="padding:0;vertical-align:middle;text-align:right;font-size:' + (fs * 2) + 'px;font-weight:700;color:' + (fmt.accent || "#323E4F") + ';letter-spacing:.02em;">' + jobEsc(titleTxt) + "</td></tr></table>";
    if (fmt.showLH !== false) {
      const addr = String(co.address || "").split("\n").filter(Boolean).join(", ");
      h += '<div style="margin-top:8px;font-size:' + (fs * 0.85) + 'px;color:#595959;line-height:1.5;"><b style="color:' + (fmt.accent || "#323E4F") + ';">' + jobEsc(String(co.name || "").toUpperCase()) + "</b>" +
        (addr ? "<div>" + jobEsc(addr) + "</div>" : "") +
        "<div>" + jobEsc([co.phone || "", co.email || ""].filter(Boolean).join("  |  ")) + "</div></div>";
    }
    return h;
  }
  function poPfLn(fs) { return '<div style="border-top:1px solid #bfbfbf;margin:' + fs + 'px 0;"></div>'; }
  function poPfList(txt, fs, bold) {
    return '<ul style="margin:0;padding-left:' + (fs * 1.5) + 'px;font-size:' + (fs * 0.9) + 'px;' + (bold ? "font-weight:700;" : "") + '">' +
      String(txt || "").split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => "<li>" + jobEsc(x) + "</li>").join("") + "</ul>";
  }
  function poPfSigns(fmt, fs, marginMul) {
    if (fmt.showSign === false) return "";
    return '<div style="display:flex;justify-content:space-between;gap:40px;margin-top:' + (fs * (marginMul || 4)) + 'px;"><div style="flex:1;border-top:1px solid #000;padding-top:4px;text-align:center;font-size:' + (fs * 0.85) + 'px;">' + jobEsc(fmt.sign1 || "") + '</div><div style="flex:1;border-top:1px solid #000;padding-top:4px;text-align:center;font-size:' + (fs * 0.85) + 'px;">' + jobEsc(fmt.sign2 || "") + "</div></div>";
  }
  function poPfTable(items, fmt, fillTo, discount) {
    const fs = Number(fmt.fontSize) || 12;
    const bdr = fmt.border || "#000000";
    const thS = "font:700 " + (fs * 0.7) + 'px Arial,sans-serif;text-align:center;background:' + (fmt.headBg || "#f2f2f2") + ";color:" + (fmt.headText || "#000000") + ";text-transform:uppercase;letter-spacing:.04em;border:1px solid " + bdr + ";padding:4px 7px;";
    const tdS = "border:1px solid " + bdr + ";padding:4px 7px;font-size:" + (fs * 0.95) + "px;";
    const sub = items.reduce((a, i) => a + (Number(i.qty) || 0) * (Number(i.rate) || 0), 0);
    const d = Math.min(Number(discount) || 0, sub);
    let h = '<table style="width:100%;border-collapse:collapse;border:1px solid ' + bdr + ';margin-top:' + (fs * 0.8) + 'px;"><tr>' +
      '<td style="' + thS + ';width:8%">#</td><td style="' + thS + '">Description</td><td style="' + thS + ';width:8%">Qty</td><td style="' + thS + ';width:17%">Unit price</td><td style="' + thS + ';width:17%">Line total</td></tr>';
    h += items.map((i, n) => '<tr><td style="' + tdS + 'text-align:center;">' + (n + 1) + '</td><td style="' + tdS + '">' + jobEsc(i.name || "") + '</td><td style="' + tdS + 'text-align:center;">' + jobEsc(i.qty != null ? i.qty : "") + '</td><td style="' + tdS + 'text-align:right;">' + (Number(i.rate) ? fmtMoneyPlain(i.rate) : "") + '</td><td style="' + tdS + 'text-align:right;">' + (Number(i.rate) ? fmtMoneyPlain((Number(i.qty) || 0) * (Number(i.rate) || 0)) : "") + "</td></tr>").join("");
    const fill = Math.max(0, fillTo - items.length);
    for (let f = 0; f < fill; f++) h += '<tr><td style="' + tdS + 'height:' + (fs * 1.7) + 'px;"></td><td style="' + tdS + '"></td><td style="' + tdS + '"></td><td style="' + tdS + '"></td><td style="' + tdS + '"></td></tr>';
    const xS = "text-align:right;padding:3px 7px;";
    if (d > 0) {
      h += '<tr><td colspan="4" style="' + xS + '">Subtotal</td><td style="' + xS + 'border:1px solid ' + bdr + '">' + fmtMoneyPlain(sub) + '</td></tr>';
      h += '<tr><td colspan="4" style="' + xS + '">Discount</td><td style="' + xS + 'border:1px solid ' + bdr + '">- ' + fmtMoneyPlain(d) + "</td></tr>";
    }
    h += '<tr><td colspan="4" style="' + xS + 'font-weight:700;">Total (LKR)</td><td style="' + xS + 'border:1px solid ' + bdr + ';font-weight:700;">' + fmtMoneyPlain(sub - d) + "</td></tr></table>";
    return h;
  }
  function buildPoHtml(doc, fmtIn, co) {
    const fmt = Object.assign(poFormatDefaults(), fmtIn || {});
    const fs = Number(fmt.fontSize) || 12;
    const items = (doc.items || []).filter(i => String(i.name || "").trim() || Number(i.rate));
    let h = '<div id="poFitBox" style="font-family:' + (fmt.font || "Calibri, Arial, sans-serif") + ";color:" + (fmt.text || "#262626") + ";font-size:" + fs + 'px;line-height:1.4;width:100%;">';
    h += poPfHeader(co, fmt, fmt.title || "PURCHASE ORDER");
    h += poPfLn(fs);
    h += '<div style="display:flex;justify-content:space-between;gap:20px;"><div style="flex:1;"><div style="font:700 ' + (fs * 1.1) + 'px Cambria,Georgia,serif;color:' + fmt.accent + ';margin:0 0 4px;">' + jobEsc(fmt.supLabel || "Supplier") + '</div><div style="font:700 ' + (fs * 1.15) + 'px Cambria,Georgia,serif;">' + jobEsc(doc.supplierName || "") + "</div>" +
      (doc.supplierAddress ? '<div style="font-size:' + (fs * 0.95) + 'px;line-height:1.6;">' + jobEsc(doc.supplierAddress).replace(/\n/g, ", ") + "</div>" : "") + '</div>' +
      '<div style="font-size:' + (fs * 0.95) + 'px;line-height:1.6;flex:0 0 250px;"><div><b style="display:inline-block;min-width:92px;">PO No:</b> ' + jobEsc(doc.number || "") + '</div><div><b style="display:inline-block;min-width:92px;">Date:</b> ' + jobEsc(qtDmy(doc.date)) + "</div>" +
      (doc.delivery ? '<div><b style="display:inline-block;min-width:92px;">Delivery date:</b> ' + jobEsc(doc.delivery) + "</div>" : "") +
      (doc.ref ? '<div><b style="display:inline-block;min-width:92px;">Reference:</b> ' + jobEsc(doc.ref) + "</div>" : "") + "</div></div>";
    h += poPfTable(items, fmt, 8, 0);
    if ((doc.note || "").trim()) h += poPfLn(fs) + '<div style="font:700 ' + (fs * 1.1) + 'px Cambria,Georgia,serif;color:' + fmt.accent + ';margin:0 0 4px;">Note</div><div style="font-size:' + (fs * 0.9) + 'px;white-space:pre-wrap;">' + jobEsc(doc.note) + "</div>";
    const termsT = (doc.terms != null && String(doc.terms).trim() !== "") ? doc.terms : fmt.terms;
    if (String(termsT || "").trim()) h += poPfLn(fs) + '<div style="font:700 ' + (fs * 1.1) + 'px Cambria,Georgia,serif;color:' + fmt.accent + ';margin:0 0 4px;">Terms &amp; Conditions</div>' + poPfList(termsT, fs, false);
    h += poPfSigns(fmt, fs, 4);
    return h + "</div>";
  }
  function buildPfHtml(doc, fmtIn, co) {
    const fmt = Object.assign(pfFormatDefaults(), fmtIn || {});
    const fs = Number(fmt.fontSize) || 12;
    const qf = (bizDB && bizDB.quoteFormat) || {};
    const items = (doc.items || []).filter(i => String(i.name || "").trim() || Number(i.rate));
    let h = '<div id="pfFitBox" style="font-family:' + (fmt.font || "Calibri, Arial, sans-serif") + ";color:" + (fmt.text || "#262626") + ";font-size:" + fs + 'px;line-height:1.4;width:100%;">';
    h += poPfHeader(co, fmt, fmt.title || "PROFORMA INVOICE");
    h += poPfLn(fs);
    const cust = doc.customer || {};
    h += '<div style="display:flex;justify-content:space-between;gap:20px;"><div style="flex:1;"><div style="font:700 ' + (fs * 1.1) + 'px Cambria,Georgia,serif;color:' + fmt.accent + ';margin:0 0 4px;">Bill to</div><div style="font:700 ' + (fs * 1.15) + 'px Cambria,Georgia,serif;">' + jobEsc(cust.name || "") + "</div>" +
      (cust.address ? '<div style="font-size:' + (fs * 0.95) + 'px;line-height:1.6;">' + jobEsc(cust.address).replace(/\n/g, ", ") + "</div>" : "") +
      (cust.phone ? '<div style="font-size:' + (fs * 0.95) + 'px;line-height:1.6;">' + jobEsc(cust.phone) + "</div>" : "") + '</div>' +
      '<div style="font-size:' + (fs * 0.95) + 'px;line-height:1.6;flex:0 0 250px;"><div><b style="display:inline-block;min-width:100px;">Proforma No:</b> ' + jobEsc(doc.number || "") + '</div><div><b style="display:inline-block;min-width:100px;">Date:</b> ' + jobEsc(qtDmy(doc.date)) + "</div>" +
      (doc.valid ? '<div><b style="display:inline-block;min-width:100px;">Valid until:</b> ' + jobEsc(doc.valid) + "</div>" : "") +
      (doc.quoteRef ? '<div><b style="display:inline-block;min-width:100px;">Quotation ref:</b> ' + jobEsc(doc.quoteRef) + "</div>" : "") + "</div></div>";
    h += poPfTable(items, fmt, 6, doc.discount);
    if ((doc.note || "").trim()) h += poPfLn(fs) + '<div style="font:700 ' + (fs * 1.1) + 'px Cambria,Georgia,serif;color:' + fmt.accent + ';margin:0 0 4px;">Note</div><div style="font-size:' + (fs * 0.9) + 'px;white-space:pre-wrap;">' + jobEsc(doc.note) + "</div>";
    const bankName = (fmt.bankName || "").trim() || (qf.accBankName || "").trim();
    const bankAcc = (fmt.bankAcc || "").trim() || (qf.accBankAcc || "").trim();
    const bankNo = (fmt.bankNo || "").trim() || (qf.accBankNo || "").trim();
    if (bankName || bankAcc || bankNo) {
      h += poPfLn(fs) + '<div style="font:700 ' + (fs * 1.1) + 'px Cambria,Georgia,serif;color:' + fmt.accent + ';margin:0 0 4px;">Bank details</div><div style="font-size:' + (fs * 0.95) + 'px;line-height:1.6;">' +
        (bankName ? '<div><b style="display:inline-block;min-width:100px;">Bank:</b> ' + jobEsc(bankName) + "</div>" : "") +
        (bankAcc ? '<div><b style="display:inline-block;min-width:100px;">Account name:</b> ' + jobEsc(bankAcc) + "</div>" : "") +
        (bankNo ? '<div><b style="display:inline-block;min-width:100px;">Account number:</b> ' + jobEsc(bankNo) + "</div>" : "") + "</div>";
    }
    const termsT = (doc.terms != null && String(doc.terms).trim() !== "") ? doc.terms : fmt.terms;
    if (String(termsT || "").trim()) h += poPfLn(fs) + '<div style="font:700 ' + (fs * 1.1) + 'px Cambria,Georgia,serif;color:' + fmt.accent + ';margin:0 0 4px;">Terms &amp; Conditions</div>' + poPfList(termsT, fs, false);
    h += poPfSigns(fmt, fs, 3.5);
    const aboutTxt = (fmt.about || "").trim() || (qf.accAboutText || "").trim();
    if (aboutTxt) {
      h += '<div style="margin-top:' + (fs * 1.2) + 'px;font:700 ' + (fs * 1.25) + "px Arial,sans-serif;color:" + fmt.accent + ';">' + jobEsc(fmt.aboutTitle || "DISCOVER US") + "</div>";
      h += aboutTxt.split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => '<div style="margin:0 0 ' + (fs * 0.5) + 'px;font-size:' + (fs * 0.82) + 'px;line-height:1.5;">' + jobEsc(x) + "</div>").join("");
    }
    const banner = (fmt.banner || "").trim() || (qf.accBanner || "").trim();
    if (banner) h += '<img src="' + banner + '" alt="" style="display:block;width:100%;max-width:100%;margin-top:' + (fs * 0.9) + 'px;">';
    return h + "</div>";
  }
  function buildAdvHtml(doc, fmtIn, co) {
    const fmt = Object.assign(advFormatDefaults(), fmtIn || {});
    const fs = Number(fmt.fontSize) || 11;
    const total = Number(doc.total) || 0, paid = Number(doc.paid) || 0, bal = total - paid, sett = !!doc.settled;
    const models = String(doc.models || "").split(/\n+/).map(x => x.trim()).filter(Boolean);
    const ln = '<div style="border-top:1px solid #bfbfbf;margin:' + (fs * 0.7) + 'px 0;"></div>';
    const row = (l, v) => v ? '<tr><td style="padding:2px 0;vertical-align:top;font-size:' + fs + 'px;width:34%;font-weight:700;color:' + fmt.accent + ';">' + jobEsc(l) + '</td><td style="padding:2px 0;vertical-align:top;font-size:' + fs + 'px;">' + jobEsc(String(v)).replace(/\n/g, ", ") + "</td></tr>" : "";
    let h = '<div id="advFitBox" style="font-family:' + (fmt.font || "Calibri, Arial, sans-serif") + ";color:" + (fmt.text || "#262626") + ";font-size:" + fs + 'px;line-height:1.4;width:100%;">';
    const logoHtml = (fmt.showLogo !== false && co.logo) ? '<img src="' + co.logo + '" alt="" style="display:block;height:38px;max-width:240px;object-fit:contain;">' : "";
    h += '<table style="width:100%;border-collapse:collapse;"><tr><td style="padding:0;vertical-align:middle;">' + logoHtml + '</td><td style="padding:0;vertical-align:middle;text-align:right;font-size:' + (fs * 1.7) + 'px;font-weight:700;color:' + fmt.accent + ';">' + jobEsc(fmt.title || "ADVANCE RECEIPT") + "</td></tr></table>";
    if (fmt.showLH !== false) {
      const addr = String(co.address || "").split("\n").filter(Boolean).join(", ");
      h += '<div style="margin-top:6px;font-size:' + (fs * 0.82) + 'px;color:#595959;line-height:1.45;"><b style="color:' + fmt.accent + ';">' + jobEsc(String(co.name || "").toUpperCase()) + "</b>" +
        (addr ? "<div>" + jobEsc(addr) + "</div>" : "") +
        "<div>" + jobEsc([co.phone || "", co.email || ""].filter(Boolean).join("  |  ")) + "</div></div>";
    }
    h += ln;
    h += '<div style="display:flex;justify-content:space-between;font-size:' + fs + 'px;font-weight:700;"><span>Receipt No: ' + jobEsc(doc.number || "") + '</span><span>Date: ' + jobEsc(qtDmy(doc.date)) + "</span></div>";
    h += ln;
    const cust = doc.customer || {};
    h += '<div style="font:700 ' + (fs * 1.05) + 'px Cambria,Georgia,serif;color:' + fmt.accent + ';margin:0 0 3px;">Customer</div>';
    h += '<table style="width:100%;border-collapse:collapse;">' + row("Name", cust.name) + row("Contact", cust.phone) + row("Address", cust.address) + row("NIC No", doc.nic) + "</table>";
    h += ln;
    h += '<div style="font:700 ' + (fs * 1.05) + 'px Cambria,Georgia,serif;color:' + fmt.accent + ';margin:0 0 3px;">Reserved item(s)</div>';
    h += models.length ? poPfList(models.join("\n"), fs, true) : '<div>-</div>';
    const amS = "border:1px solid " + (fmt.border || "#000000") + ";padding:5px 8px;font-size:" + fs + "px;";
    const amV = "text-align:right;font-weight:700;width:38%;";
    h += '<table style="width:100%;border-collapse:collapse;border:1px solid ' + (fmt.border || "#000000") + ';margin-top:' + (fs * 0.6) + 'px;">' +
      '<tr><td style="' + amS + '">Total amount</td><td style="' + amS + amV + '">LKR ' + fmtMoneyPlain(total) + "</td></tr>" +
      '<tr><td style="' + amS + '">Advance paid' + (doc.date ? " (" + jobEsc(qtDmy(doc.date)) + ")" : "") + (doc.method ? " - " + jobEsc(doc.method) : "") + '</td><td style="' + amS + amV + '">LKR ' + fmtMoneyPlain(paid) + "</td></tr>" +
      (sett ? '<tr><td style="' + amS + '">Balance paid (' + jobEsc(qtDmy(doc.settledDate)) + ")" + (doc.settledMethod ? " - " + jobEsc(doc.settledMethod) : "") + '</td><td style="' + amS + amV + '">LKR ' + fmtMoneyPlain(bal) + "</td></tr>" : "") +
      '<tr><td style="' + amS + "background:" + (fmt.headBg || "#f2f2f2") + ";color:" + (fmt.headText || "#000000") + ';font-weight:700;">Balance amount</td><td style="' + amS + amV + "background:" + (fmt.headBg || "#f2f2f2") + ";color:" + (fmt.headText || "#000000") + ';">LKR ' + fmtMoneyPlain(sett ? 0 : bal) + "</td></tr></table>";
    if (sett) h += '<div style="margin:' + (fs * 0.8) + 'px auto 0;width:max-content;border:3px solid #1e8e3e;color:#1e8e3e;font:800 ' + (fs * 1.6) + 'px Arial,sans-serif;letter-spacing:.12em;padding:3px 16px;border-radius:6px;transform:rotate(-4deg);">FULLY PAID</div>';
    if ((doc.note || "").trim()) h += ln + '<div style="font-size:' + (fs * 0.9) + 'px;white-space:pre-wrap;"><b>Note:</b> ' + jobEsc(doc.note) + "</div>";
    const termsT = (doc.terms != null && String(doc.terms).trim() !== "") ? doc.terms : fmt.terms;
    if (String(termsT || "").trim()) h += ln + '<div style="font:700 ' + (fs * 1.05) + 'px Cambria,Georgia,serif;color:' + fmt.accent + ';margin:0 0 3px;">Terms</div>' + poPfList(termsT, fs, false);
    h += poPfSigns(fmt, fs, 3);
    return h + "</div>";
  }
  function fitOnePageBox(container, selector, maxH) {
    const box = container.querySelector(selector);
    if (box) fitAccBox(box, maxH);
  }
  function openPoPrint(doc) {
    const co = (bizDB && bizDB.company) || {};
    sysWrapPrint(buildPoHtml(doc, bizDB.poFormat || {}, co), 12, "PO " + (doc.number || ""));
  }
  function openPfPrint(doc) {
    const co = (bizDB && bizDB.company) || {};
    sysWrapPrint(buildPfHtml(doc, bizDB.pfFormat || {}, co), 12, "Proforma " + (doc.number || ""));
  }
  function openAdvPrint(doc) {
    const co = (bizDB && bizDB.company) || {};
    sysWrapPrint(buildAdvHtml(doc, bizDB.advFormat || {}, co), 8, "Advance " + (doc.number || ""));
  }
  // ---- purchase orders module ----
  let editingPoId = null;
  function poRecalc() {
    let sub = 0;
    $("poItemsRows").querySelectorAll(".itemRow").forEach(r => {
      const q = parseFloat(r.querySelector(".itQty").value) || 0;
      const rate = parseFloat(r.querySelector(".itRate").value) || 0;
      r.querySelector(".itTotal").textContent = fmtMoney(q * rate);
      sub += q * rate;
    });
    $("poGrandTotalEl").textContent = fmtMoney(sub);
    return sub;
  }
  function resetPoForm() {
    editingPoId = null;
    $("poEditorWrap").hidden = true;
    $("poFormTitleEl").textContent = "New Purchase Order";
    $("poSupplier").value = ""; $("poAddress").value = "";
    $("poDate").value = todayStr(0); $("poDelivery").value = ""; $("poRef").value = "";
    $("poItemsRows").innerHTML = "";
    $("poItemsRows").appendChild(createItemRow(null, false));
    $("poNote").value = "";
    $("poTerms").value = ((bizDB.poFormat || {}).terms || "");
    poRecalc();
  }
  $("newPoBtn").addEventListener("click", () => { resetPoForm(); $("poEditorWrap").hidden = false; $("poSupplier").focus(); });
  $("poCancelBtn").addEventListener("click", () => { resetPoForm(); });
  $("poAddItemBtn").addEventListener("click", () => { $("poItemsRows").appendChild(createItemRow(null, false)); poRecalc(); });
  $("poItemsRows").addEventListener("click", (e) => { const b = e.target.closest(".itRemove"); if (!b) return; const row = b.closest(".itemRow"); if ($("poItemsRows").querySelectorAll(".itemRow").length > 1) row.remove(); else { row.querySelector(".itName").value = ""; row.querySelector(".itQty").value = 1; row.querySelector(".itRate").value = ""; } poRecalc(); });
  $("poItemsRows").addEventListener("input", poRecalc);
  $("poSupplier").addEventListener("change", () => {
    const v = $("poSupplier").value.trim().toLowerCase();
    const s = (bizDB.suppliers || []).find(x => (x.name || "").toLowerCase() === v);
    if (s && s.address && !$("poAddress").value.trim()) $("poAddress").value = s.address || "";
  });
  $("poFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("po", "create purchase orders")) return;
    const supplier = $("poSupplier").value.trim();
    if (!supplier) { showToast("Please enter the supplier name."); $("poSupplier").focus(); return; }
    const items = collectItems($("poItemsRows")).filter(it => it.name).map(it => ({ name: it.name, qty: it.qty, rate: it.rate }));
    if (!items.length) { showToast("Please add at least one item."); return; }
    const total = items.reduce((t, i) => t + i.qty * i.rate, 0);
    const data = {
      supplierName: supplier, supplierAddress: $("poAddress").value.trim(),
      date: $("poDate").value || todayStr(0), delivery: $("poDelivery").value.trim(), ref: $("poRef").value.trim(),
      items: items, note: $("poNote").value.trim(), terms: $("poTerms").value.trim(), total: total
    };
    if (editingPoId) {
      const d = bizDB.purchaseOrders.find(x => x.id === editingPoId);
      if (d) Object.assign(d, data);
      showToast("Purchase order updated.");
    } else {
      bizDB.purchaseOrders.unshift(Object.assign({ id: "po" + Date.now(), number: nextNumber("po"), createdAt: Date.now() }, data));
      showToast("Purchase order saved.");
    }
    saveBizDB();
    resetPoForm();
    renderAllBusiness();
  });
  function renderPos() {
    const tbody = $("poTbodyEl");
    if (!tbody) return;
    tbody.innerHTML = "";
    const q = searchQueryFor("po");
    const docs = (bizDB.purchaseOrders || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .filter(d => !q || d.number.toLowerCase().includes(q) || (d.supplierName || "").toLowerCase().includes(q) || (d.items || []).some(i => (i.name || "").toLowerCase().includes(q)));
    docs.forEach(doc => {
      const tr = el("tr");
      tr.appendChild(el("td", "cellMain", doc.number));
      tr.appendChild(el("td", "", fmtDate(doc.date)));
      tr.appendChild(el("td", "cellMain", doc.supplierName));
      const cItems = el("td");
      (doc.items || []).forEach((it, idx) => cItems.appendChild(el("div", idx === 0 ? "cellMain" : "cellSub", it.name + " × " + it.qty)));
      tr.appendChild(cItems);
      tr.appendChild(el("td", "cellMain", fmtMoney(doc.total)));
      const cAct = el("td");
      const actions = el("div", "rowActions");
      actions.appendChild(miniBtn("View", "", () => openPoPrint(doc)));
      actions.appendChild(miniBtn("Edit", "", () => {
        editingPoId = doc.id;
        $("poFormTitleEl").textContent = "Edit Purchase Order " + doc.number;
        $("poSupplier").value = doc.supplierName || ""; $("poAddress").value = doc.supplierAddress || "";
        $("poDate").value = doc.date || todayStr(0); $("poDelivery").value = doc.delivery || ""; $("poRef").value = doc.ref || "";
        $("poItemsRows").innerHTML = "";
        (doc.items && doc.items.length ? doc.items : [null]).forEach(it => $("poItemsRows").appendChild(createItemRow(it, false)));
        $("poNote").value = doc.note || ""; $("poTerms").value = doc.terms || "";
        $("poEditorWrap").hidden = false;
        poRecalc();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }));
      if (hasPerm("delete")) actions.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        if (!window.confirm("Delete purchase order " + doc.number + "?")) return;
        bizDB.purchaseOrders = bizDB.purchaseOrders.filter(x => x.id !== doc.id);
        saveBizDB();
        renderAllBusiness();
        showToast("Purchase order deleted.");
      }));
      cAct.appendChild(actions);
      tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("poEmptyEl").hidden = docs.length > 0;
    $("poTableCardEl").hidden = docs.length === 0;
  }
  // ---- advance receipts module ----
  let editingAdvId = null;
  function resetAdvForm() {
    editingAdvId = null;
    $("advEditorWrap").hidden = true;
    $("advFormTitleEl").textContent = "New Advance Receipt";
    $("advCustomer").value = ""; $("advPhone").value = ""; $("advNic").value = ""; $("advAddress").value = "";
    $("advModels").value = ""; $("advTotal").value = ""; $("advPaid").value = ""; $("advMethod").value = "Cash";
    $("advDate").value = todayStr(0); $("advNote").value = "";
    $("advTerms").value = ((bizDB.advFormat || {}).terms || "");
  }
  $("newAdvBtn").addEventListener("click", () => { resetAdvForm(); $("advEditorWrap").hidden = false; $("advCustomer").focus(); });
  $("advCancelBtn").addEventListener("click", resetAdvForm);
  $("advFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("adv", "create advance receipts")) return;
    const customer = $("advCustomer").value.trim();
    if (!customer) { showToast("Please enter the customer name."); $("advCustomer").focus(); return; }
    const models = $("advModels").value.trim();
    if (!models) { showToast("Please enter the reserved item(s)."); $("advModels").focus(); return; }
    const data = {
      customer: { name: customer, phone: $("advPhone").value.trim(), address: $("advAddress").value.trim() },
      nic: $("advNic").value.trim(), models: models,
      total: parseFloat($("advTotal").value) || 0, paid: parseFloat($("advPaid").value) || 0,
      method: $("advMethod").value, date: $("advDate").value || todayStr(0),
      note: $("advNote").value.trim(), terms: $("advTerms").value.trim()
    };
    if (editingAdvId) {
      const d = bizDB.advances.find(x => x.id === editingAdvId);
      if (d) Object.assign(d, data);
      showToast("Advance receipt updated.");
    } else {
      bizDB.advances.unshift(Object.assign({ id: "adv" + Date.now(), number: nextNumber("adv"), settled: false, settledDate: "", settledMethod: "", createdAt: Date.now() }, data));
      showToast("Advance receipt saved.");
    }
    saveBizDB();
    resetAdvForm();
    renderAllBusiness();
  });
  let advSettleEl = null, advSettleId = null;
  function openAdvSettle(doc) {
    if (!advSettleEl) {
      advSettleEl = el("div", "payModalOverlay");
      advSettleEl.innerHTML = '<div class="payModalCard"><div class="editorHead"><h3>Settle balance</h3><button type="button" class="ghostBtn" id="advSettleCloseBtn">Close</button></div><div class="formGrid2"><div><label class="bizLabel">Balance paid date</label><input type="date" class="bizInput" id="advSettleDateInput"></div><div><label class="bizLabel">Method</label><select class="bizInput" id="advSettleMethodInput">' + PAY_METHODS.map(m => '<option>' + m + "</option>").join("") + '</select></div></div><div class="editorActions"><button type="button" class="primaryBtn" id="advSettleSaveBtn">Mark fully paid</button></div></div>';
      document.body.appendChild(advSettleEl);
      advSettleEl.querySelector("#advSettleCloseBtn").addEventListener("click", () => { advSettleEl.hidden = true; });
      advSettleEl.querySelector("#advSettleSaveBtn").addEventListener("click", () => {
        const d = bizDB.advances.find(x => x.id === advSettleId);
        if (!d) return;
        d.settled = true;
        d.settledDate = advSettleEl.querySelector("#advSettleDateInput").value || todayStr(0);
        d.settledMethod = advSettleEl.querySelector("#advSettleMethodInput").value;
        saveBizDB();
        advSettleEl.hidden = true;
        renderAllBusiness();
        showToast(d.number + " marked fully paid.");
      });
    }
    advSettleId = doc.id;
    advSettleEl.querySelector("#advSettleDateInput").value = todayStr(0);
    advSettleEl.hidden = false;
  }
  function renderAdvs() {
    const tbody = $("advTbodyEl");
    if (!tbody) return;
    tbody.innerHTML = "";
    const q = searchQueryFor("adv");
    const docs = (bizDB.advances || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .filter(d => !q || d.number.toLowerCase().includes(q) || ((d.customer && d.customer.name) || "").toLowerCase().includes(q) || (d.nic || "").toLowerCase().includes(q) || (d.models || "").toLowerCase().includes(q));
    docs.forEach(doc => {
      const tr = el("tr");
      tr.appendChild(el("td", "cellMain", doc.number));
      tr.appendChild(el("td", "", fmtDate(doc.date)));
      const cCust = el("td"); cCust.appendChild(el("div", "cellMain", (doc.customer && doc.customer.name) || ""));
      if (doc.customer && doc.customer.phone) cCust.appendChild(el("div", "cellSub", doc.customer.phone));
      tr.appendChild(cCust);
      tr.appendChild(el("td", "", fmtMoney(doc.total)));
      tr.appendChild(el("td", "", fmtMoney(doc.paid)));
      const bal = doc.settled ? 0 : Math.max(0, (Number(doc.total) || 0) - (Number(doc.paid) || 0));
      tr.appendChild(el("td", "cellMain", fmtMoney(bal)));
      const cSt = el("td");
      const pill = el("span", doc.settled ? "pillPaid" : "pillPartial", doc.settled ? "Fully Paid" : "Advance");
      pill.style.cssText = "display:inline-block;padding:3px 10px;border-radius:99px;font-size:12px;font-weight:700;";
      cSt.appendChild(pill);
      tr.appendChild(cSt);
      const cAct = el("td");
      const actions = el("div", "rowActions");
      actions.appendChild(miniBtn("View", "", () => openAdvPrint(doc)));
      actions.appendChild(miniBtn("Edit", "", () => {
        editingAdvId = doc.id;
        $("advFormTitleEl").textContent = "Edit Advance Receipt " + doc.number;
        $("advCustomer").value = (doc.customer && doc.customer.name) || "";
        $("advPhone").value = (doc.customer && doc.customer.phone) || "";
        $("advNic").value = doc.nic || "";
        $("advAddress").value = (doc.customer && doc.customer.address) || "";
        $("advModels").value = doc.models || "";
        $("advTotal").value = doc.total != null ? doc.total : "";
        $("advPaid").value = doc.paid != null ? doc.paid : "";
        $("advMethod").value = doc.method || "Cash";
        $("advDate").value = doc.date || todayStr(0);
        $("advNote").value = doc.note || "";
        $("advTerms").value = doc.terms || "";
        $("advEditorWrap").hidden = false;
        window.scrollTo({ top: 0, behavior: "smooth" });
      }));
      if (!doc.settled) actions.appendChild(miniBtn("Settle", "miniBtnGreen", () => openAdvSettle(doc)));
      else actions.appendChild(miniBtn("Unsettle", "", () => {
        doc.settled = false; doc.settledDate = ""; doc.settledMethod = "";
        saveBizDB(); renderAllBusiness();
        showToast(doc.number + " marked not settled.");
      }));
      if (hasPerm("delete")) actions.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        if (!window.confirm("Delete advance receipt " + doc.number + "?")) return;
        bizDB.advances = bizDB.advances.filter(x => x.id !== doc.id);
        saveBizDB();
        renderAllBusiness();
        showToast("Advance receipt deleted.");
      }));
      cAct.appendChild(actions);
      tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("advEmptyEl").hidden = docs.length > 0;
    $("advTableCardEl").hidden = docs.length === 0;
  }
  // ---- proforma invoices module ----
  let editingPfId = null, pfQuoteRef = "";
  function pfRecalc() {
    let sub = 0;
    $("pfItemsRows").querySelectorAll(".itemRow").forEach(r => {
      const q = parseFloat(r.querySelector(".itQty").value) || 0;
      const rate = parseFloat(r.querySelector(".itRate").value) || 0;
      r.querySelector(".itTotal").textContent = fmtMoney(q * rate);
      sub += q * rate;
    });
    const disc = parseFloat($("pfDiscount").value) || 0;
    $("pfSubTotalEl").textContent = fmtMoney(sub);
    $("pfGrandTotalEl").textContent = fmtMoney(Math.max(0, sub - disc));
    return { sub: sub, disc: disc, total: Math.max(0, sub - disc) };
  }
  function resetPfForm() {
    editingPfId = null;
    pfQuoteRef = "";
    $("pfEditorWrap").hidden = true;
    $("pfFormTitleEl").textContent = "New Proforma Invoice";
    $("pfQuoteRefBadge").hidden = true;
    $("pfCustomer").value = ""; $("pfPhone").value = ""; $("pfAddress").value = "";
    $("pfDate").value = todayStr(0); $("pfValid").value = ""; $("pfDiscount").value = 0;
    $("pfItemsRows").innerHTML = "";
    $("pfItemsRows").appendChild(createItemRow(null, false));
    $("pfNote").value = "";
    $("pfTerms").value = ((bizDB.pfFormat || {}).terms || "");
    pfRecalc();
  }
  $("newPfBtn").addEventListener("click", () => { resetPfForm(); $("pfEditorWrap").hidden = false; $("pfCustomer").focus(); });
  $("pfCancelBtn").addEventListener("click", resetPfForm);
  $("pfAddItemBtn").addEventListener("click", () => { $("pfItemsRows").appendChild(createItemRow(null, false)); pfRecalc(); });
  $("pfItemsRows").addEventListener("click", (e) => { const b = e.target.closest(".itRemove"); if (!b) return; const row = b.closest(".itemRow"); if ($("pfItemsRows").querySelectorAll(".itemRow").length > 1) row.remove(); else { row.querySelector(".itName").value = ""; row.querySelector(".itQty").value = 1; row.querySelector(".itRate").value = ""; } pfRecalc(); });
  $("pfItemsRows").addEventListener("input", pfRecalc);
  $("pfDiscount").addEventListener("input", pfRecalc);
  $("pfFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("pf", "create proforma invoices")) return;
    const customer = $("pfCustomer").value.trim();
    if (!customer) { showToast("Please enter the customer name."); $("pfCustomer").focus(); return; }
    const items = collectItems($("pfItemsRows")).filter(it => it.name).map(it => ({ name: it.name, qty: it.qty, rate: it.rate }));
    if (!items.length) { showToast("Please add at least one item."); return; }
    const t = pfRecalc();
    const data = {
      customer: { name: customer, phone: $("pfPhone").value.trim(), address: $("pfAddress").value.trim() },
      date: $("pfDate").value || todayStr(0), valid: $("pfValid").value.trim(),
      items: items, discount: t.disc, total: t.total,
      note: $("pfNote").value.trim(), terms: $("pfTerms").value.trim(), quoteRef: pfQuoteRef
    };
    if (editingPfId) {
      const d = bizDB.proformas.find(x => x.id === editingPfId);
      if (d) Object.assign(d, data);
      showToast("Proforma updated.");
    } else {
      bizDB.proformas.unshift(Object.assign({ id: "pf" + Date.now(), number: nextNumber("pf"), createdAt: Date.now() }, data));
      showToast("Proforma saved.");
    }
    saveBizDB();
    resetPfForm();
    renderAllBusiness();
  });
  let pfImportEl = null;
  function openPfImport() {
    if (!pfImportEl) {
      pfImportEl = el("div", "payModalOverlay");
      pfImportEl.innerHTML = '<div class="payModalCard"><div class="editorHead"><h3>Import from a quotation</h3><button type="button" class="ghostBtn" id="pfImportCloseBtn">Close</button></div><div id="pfImportListEl"></div></div>';
      document.body.appendChild(pfImportEl);
      pfImportEl.querySelector("#pfImportCloseBtn").addEventListener("click", () => { pfImportEl.hidden = true; });
      pfImportEl.querySelector("#pfImportListEl").addEventListener("click", (e) => {
        const b = e.target.closest("[data-pf-import]");
        if (!b) return;
        const doc = bizDB.quotations.find(x => x.id === b.dataset.pfImport);
        if (!doc) return;
        resetPfForm();
        editingPfId = null;
        $("pfFormTitleEl").textContent = "New Proforma Invoice";
        $("pfCustomer").value = (doc.customer && doc.customer.name) || "";
        $("pfPhone").value = (doc.customer && doc.customer.phone) || "";
        $("pfAddress").value = (doc.customer && doc.customer.address) || "";
        $("pfValid").value = doc.validText || "";
        $("pfDiscount").value = doc.discount || 0;
        pfQuoteRef = doc.number || "";
        const badge = $("pfQuoteRefBadge");
        badge.hidden = false;
        badge.textContent = "Imported from quotation " + pfQuoteRef;
        $("pfItemsRows").innerHTML = "";
        ((doc.items && doc.items.length) ? doc.items : [null]).forEach(it => $("pfItemsRows").appendChild(createItemRow(it ? { name: it.name, qty: it.qty, rate: it.rate } : null, false)));
        $("pfEditorWrap").hidden = false;
        pfImportEl.hidden = true;
        pfRecalc();
        showToast("Imported from quotation " + pfQuoteRef + " — check, then Save Proforma.");
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
    const listEl = pfImportEl.querySelector("#pfImportListEl");
    listEl.innerHTML = "";
    const docs = (bizDB.quotations || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    if (!docs.length) listEl.innerHTML = '<span class="cellSub">No quotations yet.</span>';
    docs.forEach(doc => {
      const row = el("div");
      row.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #eef1f8;";
      const label = el("span", "", doc.number + " · " + ((doc.customer && doc.customer.name) || "") + " · " + fmtMoney(doc.total));
      const btn = el("button", "miniBtn miniBtnPrimary", "Import");
      btn.type = "button";
      btn.dataset.pfImport = doc.id;
      row.appendChild(label);
      row.appendChild(btn);
      listEl.appendChild(row);
    });
    pfImportEl.hidden = false;
  }
  $("pfImportBtn").addEventListener("click", openPfImport);
  function renderPfs() {
    const tbody = $("pfTbodyEl");
    if (!tbody) return;
    tbody.innerHTML = "";
    const q = searchQueryFor("pf");
    const docs = (bizDB.proformas || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .filter(d => !q || d.number.toLowerCase().includes(q) || ((d.customer && d.customer.name) || "").toLowerCase().includes(q) || (d.items || []).some(i => (i.name || "").toLowerCase().includes(q)));
    docs.forEach(doc => {
      const tr = el("tr");
      const cNum = el("td"); cNum.appendChild(el("span", "cellMain", doc.number));
      if (doc.quoteRef) cNum.appendChild(el("div", "cellSub", "From " + doc.quoteRef));
      tr.appendChild(cNum);
      tr.appendChild(el("td", "", fmtDate(doc.date)));
      tr.appendChild(el("td", "cellMain", (doc.customer && doc.customer.name) || ""));
      const cItems = el("td");
      (doc.items || []).forEach((it, idx) => cItems.appendChild(el("div", idx === 0 ? "cellMain" : "cellSub", it.name + " × " + it.qty)));
      tr.appendChild(cItems);
      tr.appendChild(el("td", "cellMain", fmtMoney(doc.total)));
      const cAct = el("td");
      const actions = el("div", "rowActions");
      actions.appendChild(miniBtn("View", "", () => openPfPrint(doc)));
      actions.appendChild(miniBtn("Edit", "", () => {
        editingPfId = doc.id;
        pfQuoteRef = doc.quoteRef || "";
        $("pfFormTitleEl").textContent = "Edit Proforma " + doc.number;
        const badge = $("pfQuoteRefBadge");
        badge.hidden = !pfQuoteRef;
        badge.textContent = pfQuoteRef ? "Imported from quotation " + pfQuoteRef : "";
        $("pfCustomer").value = (doc.customer && doc.customer.name) || "";
        $("pfPhone").value = (doc.customer && doc.customer.phone) || "";
        $("pfAddress").value = (doc.customer && doc.customer.address) || "";
        $("pfDate").value = doc.date || todayStr(0);
        $("pfValid").value = doc.valid || "";
        $("pfDiscount").value = doc.discount || 0;
        $("pfItemsRows").innerHTML = "";
        (doc.items && doc.items.length ? doc.items : [null]).forEach(it => $("pfItemsRows").appendChild(createItemRow(it, false)));
        $("pfNote").value = doc.note || "";
        $("pfTerms").value = doc.terms || "";
        $("pfEditorWrap").hidden = false;
        pfRecalc();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }));
      if (hasPerm("delete")) actions.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        if (!window.confirm("Delete proforma " + doc.number + "?")) return;
        bizDB.proformas = bizDB.proformas.filter(x => x.id !== doc.id);
        saveBizDB();
        renderAllBusiness();
        showToast("Proforma deleted.");
      }));
      cAct.appendChild(actions);
      tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("pfEmptyEl").hidden = docs.length > 0;
    $("pfTableCardEl").hidden = docs.length === 0;
  }
  // ---- other document formats (Settings -> More Formats) ----
  function fillOtherFormats() {
    if (!bizDB) return;
    const po = Object.assign(poFormatDefaults(), bizDB.poFormat || {});
    const adv = Object.assign(advFormatDefaults(), bizDB.advFormat || {});
    const pf = Object.assign(pfFormatDefaults(), bizDB.pfFormat || {});
    const set = (id, v) => { const n = $(id); if (n) n.value = v == null ? "" : v; };
    set("mPoTitle", po.title); set("mPoTerms", po.terms); set("mPoSign1", po.sign1); set("mPoSign2", po.sign2); set("mPoSupLabel", po.supLabel);
    if ($("mPoAccent")) $("mPoAccent").value = po.accent || "#323E4F";
    set("mAdvTitle", adv.title); set("mAdvTerms", adv.terms); set("mAdvSign1", adv.sign1); set("mAdvSign2", adv.sign2);
    if ($("mAdvAccent")) $("mAdvAccent").value = adv.accent || "#323E4F";
    set("mPfTitle", pf.title); set("mPfTerms", pf.terms); set("mPfSign1", pf.sign1); set("mPfSign2", pf.sign2);
    if ($("mPfAccent")) $("mPfAccent").value = pf.accent || "#323E4F";
    set("mPfBankName", pf.bankName); set("mPfBankAcc", pf.bankAcc); set("mPfBankNo", pf.bankNo);
    set("mPfAboutTitle", pf.aboutTitle); set("mPfAbout", pf.about);
  }
  function saveOtherFormats() {
    if (!requirePerm("settings", "change the document formats")) return;
    const get = (id) => { const n = $(id); return n ? n.value.trim() : ""; };
    bizDB.poFormat = Object.assign(poFormatDefaults(), bizDB.poFormat || {}, {
      title: get("mPoTitle"), terms: get("mPoTerms"), sign1: get("mPoSign1"), sign2: get("mPoSign2"), supLabel: get("mPoSupLabel"),
      accent: $("mPoAccent") ? $("mPoAccent").value : "#323E4F"
    });
    bizDB.advFormat = Object.assign(advFormatDefaults(), bizDB.advFormat || {}, {
      title: get("mAdvTitle"), terms: get("mAdvTerms"), sign1: get("mAdvSign1"), sign2: get("mAdvSign2"),
      accent: $("mAdvAccent") ? $("mAdvAccent").value : "#323E4F"
    });
    bizDB.pfFormat = Object.assign(pfFormatDefaults(), bizDB.pfFormat || {}, {
      title: get("mPfTitle"), terms: get("mPfTerms"), sign1: get("mPfSign1"), sign2: get("mPfSign2"),
      bankName: get("mPfBankName"), bankAcc: get("mPfBankAcc"), bankNo: get("mPfBankNo"),
      aboutTitle: get("mPfAboutTitle"), about: get("mPfAbout"),
      accent: $("mPfAccent") ? $("mPfAccent").value : "#323E4F"
    });
    saveBizDB();
    showToast("More formats saved — Purchase Order, Advance Receipt and Proforma formats updated.");
  }
  $("otherFmtSaveBtn").addEventListener("click", saveOtherFormats);

  // ================= STAFF + SALARY SLIPS + SET-OFF + PURCHASES (Batch E) =================
  function slipFormatDefaults() {
    return { title: "", footer: "", fontSize: 11, accent: "#000000", border: "#000000", headBg: "#dddddd",
      showLH: true, showBranch: true, showPos: true, showEmp: true, showMonth: true, showComm: true, showBonus: true, showNotes: true, showSig: false };
  }
  function stfId() { return "stf" + Date.now() + Math.floor(Math.random() * 1e6); }
  function stfSalFor(s, mo) {
    const h = (s.hist || []).slice().sort((a, b) => String(a.effDate).localeCompare(String(b.effDate)));
    let v = null;
    h.forEach(x => { if (String(x.effDate) <= mo + "-31") v = Number(x.amount); });
    return v === null ? (Number(s.salary) || 0) : v;
  }
  const STF_KIND_KEY = { "Advance": "adv", "Bonus": "bonus", "Commission": "comm", "Late Attendance": "late", "Leave Deduction": "leave", "Deduction": "ded", "Salary": "paid" };
  function stfSumsFor(s, mo) {
    const o = { adv: 0, bonus: 0, comm: 0, late: 0, leave: 0, ded: 0, paid: 0 };
    (s.pays || []).forEach(p => { if (p.month === mo && STF_KIND_KEY[p.kind]) o[STF_KIND_KEY[p.kind]] += Number(p.amount) || 0; });
    return o;
  }
  function stfNetFor(s, mo, x) { return stfSalFor(s, mo) + (Number(s.allowance) || 0) + x.comm + x.bonus - x.adv - x.ded - x.late - x.leave; }
  function stfTimeMin(t) { const m = String(t || "").match(/^(\d{1,2}):(\d{2})/); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  function stfFind(id) { return (bizDB.staffMembers || []).find(s => s.id === id) || null; }

  let editingStaffId = null;
  function resetStaffForm() {
    editingStaffId = null;
    $("staffFormTitleEl").textContent = "New Staff Member";
    ["stfName", "stfFpId", "stfPosition", "stfBranch"].forEach(id => { $(id).value = ""; });
    $("stfSalary").value = 0; $("stfAllowance").value = 0; $("stfGrace").value = 0;
    $("stfStart").value = "09:30"; $("stfEnd").value = "18:00"; $("stfActive").value = "1";
    $("stfSalary").disabled = false;
  }
  function renderStaff() {
    if (!$("staffTbodyEl") || !bizDB) return;
    const moIn = $("staffMoInput");
    if (!moIn.value) moIn.value = todayStr(0).slice(0, 7);
    const mo = moIn.value || todayStr(0).slice(0, 7);
    const list = (bizDB.staffMembers || []).slice().sort((a, b) => String(a.name).localeCompare(String(b.name)));
    const tb = $("staffTbodyEl"); tb.innerHTML = "";
    $("staffEmptyEl").hidden = list.length > 0;
    $("staffTableCardEl").hidden = !list.length;
    let tSal = 0, tPaid = 0;
    list.forEach(s => {
      const x = stfSumsFor(s, mo);
      const salAl = stfSalFor(s, mo) + (Number(s.allowance) || 0);
      const net = stfNetFor(s, mo, x), bal = net - x.paid;
      if (s.active) { tSal += salAl; tPaid += x.paid; }
      const tr = el("tr");
      if (!s.active) tr.style.opacity = "0.55";
      const cName = el("td"); const b = el("b", "", s.name || ""); cName.appendChild(b);
      if (s.fpId) cName.appendChild(el("div", "cellSub", "Finger ID " + s.fpId));
      if (s.position) cName.appendChild(el("div", "cellSub", s.position));
      tr.appendChild(cName);
      tr.appendChild(el("td", "", fmtMoney(salAl)));
      tr.appendChild(el("td", "", x.adv ? fmtMoney(x.adv) : "—"));
      tr.appendChild(el("td", "", x.paid ? fmtMoney(x.paid) : "—"));
      const cBal = el("td"); const sp = el("span", bal > 0.004 ? "docTypeBadge" : "", fmtMoney(bal)); sp.style.fontWeight = "700"; sp.style.whiteSpace = "nowrap"; cBal.appendChild(sp); tr.appendChild(cBal);
      tr.appendChild(el("td", "", (s.startTime || "09:30") + " - " + (s.endTime || "18:00")));
      const cAct = el("td", "rowActions");
      cAct.appendChild(miniBtn("Pay", "", () => openStaffPay(s.id, false)));
      cAct.appendChild(miniBtn("Slip", "", () => printStaffSlip(s.id, mo)));
      cAct.appendChild(miniBtn("Details", "", () => openStaffDetail(s.id)));
      cAct.appendChild(miniBtn("Edit", "", () => editStaff(s.id)));
      cAct.appendChild(miniBtn("Delete", "dangerBtn", () => {
        if (!window.confirm("Delete " + (s.name || "this staff member") + " with ALL attendance and salary records?")) return;
        bizDB.staffMembers = bizDB.staffMembers.filter(m => m.id !== s.id);
        bizDB.staffAttendance = (bizDB.staffAttendance || []).filter(a => a.staffId !== s.id);
        saveBizDB(); renderAllBusiness(); showToast("Staff member deleted.");
      }));
      tr.appendChild(cAct);
      tb.appendChild(tr);
    });
    $("staffSummaryEl").innerHTML = "Total monthly salary (active staff): <b>" + fmtMoney(tSal) + "</b> &nbsp;|&nbsp; Paid for " + jobEsc(mo) + ": <b>" + fmtMoney(tPaid) + "</b>";
  }
  function editStaff(id) {
    const s = stfFind(id); if (!s) return;
    editingStaffId = id;
    $("staffFormTitleEl").textContent = "Edit Staff Member";
    $("stfName").value = s.name || ""; $("stfFpId").value = s.fpId || "";
    $("stfSalary").value = s.salary != null ? s.salary : 0;
    $("stfAllowance").value = s.allowance || 0;
    $("stfPosition").value = s.position || ""; $("stfBranch").value = s.branch || "";
    $("stfStart").value = s.startTime || "09:30"; $("stfEnd").value = s.endTime || "18:00";
    $("stfGrace").value = s.graceMin || 0; $("stfActive").value = s.active ? "1" : "0";
    const hasInc = (s.hist || []).some(h => h.effDate !== "2000-01-01");
    $("stfSalary").disabled = hasInc;
    $("staffEditorWrap").hidden = false;
    $("staffEditorWrap").scrollIntoView({ behavior: "smooth", block: "start" });
    $("stfName").focus();
  }
  $("newStaffBtn").addEventListener("click", () => { resetStaffForm(); $("staffEditorWrap").hidden = false; $("stfName").focus(); });
  $("staffCancelBtn").addEventListener("click", () => { $("staffEditorWrap").hidden = true; resetStaffForm(); });
  $("staffMoInput").addEventListener("change", renderStaff);
  $("staffFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("staff", "manage staff")) return;
    const name = $("stfName").value.trim();
    if (!name) { showToast("Please enter the staff name."); $("stfName").focus(); return; }
    const vals = {
      name: name, fpId: $("stfFpId").value.trim(),
      salary: Number($("stfSalary").value) || 0, allowance: Number($("stfAllowance").value) || 0,
      position: $("stfPosition").value.trim(), branch: $("stfBranch").value.trim(),
      startTime: $("stfStart").value || "09:30", endTime: $("stfEnd").value || "18:00",
      graceMin: Number($("stfGrace").value) || 0, active: $("stfActive").value === "1"
    };
    if (editingStaffId) {
      const s = stfFind(editingStaffId); if (!s) return;
      const hasInc = (s.hist || []).some(h => h.effDate !== "2000-01-01");
      Object.assign(s, vals);
      if (!hasInc) { s.hist = [{ effDate: "2000-01-01", amount: vals.salary, note: "Starting salary" }]; }
      showToast("Staff member updated.");
    } else {
      bizDB.staffMembers.push(Object.assign({ id: stfId(), pays: [], hist: [{ effDate: "2000-01-01", amount: vals.salary, note: "Starting salary" }] }, vals));
      showToast("Staff member added.");
    }
    saveBizDB(); $("staffEditorWrap").hidden = true; resetStaffForm(); renderAllBusiness();
  });

  // ---- salary / advance payment modal ----
  function openStaffPay(id, backDetail, preset) {
    const s = stfFind(id); if (!s) return;
    const old = $("staffPayOverlayEl"); if (old) old.remove();
    const ov = el("div", "payModalOverlay"); ov.id = "staffPayOverlayEl";
    const mo = (preset && preset.month) || ($("staffMoInput") && $("staffMoInput").value) || todayStr(0).slice(0, 7);
    ov.innerHTML = '<div class="payModalCard" style="max-width:520px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><h3 style="margin:0;">' + jobEsc(s.name) + ' — salary / advance entry</h3><button type="button" class="miniBtn" id="stfPayCloseBtn">✕</button></div>' +
      '<div class="formGrid2"><div><label class="bizLabel">For salary month</label><input class="bizInput" id="spMo" type="month" value="' + jobEsc(mo) + '"></div>' +
      '<div><label class="bizLabel">Date</label><input class="bizInput" id="spDate" type="date" value="' + todayStr(0) + '"></div></div>' +
      '<div class="formGrid2" style="margin-top:10px;"><div><label class="bizLabel">Amount (Rs.)</label><input class="bizInput" id="spAmt" type="number" step="0.01" value="' + (preset && preset.amt !== "" && preset.amt != null ? preset.amt : (stfSalFor(s, mo) || "")) + '"></div>' +
      '<div><label class="bizLabel">Type</label><select class="bizInput" id="spKind">' + ["Salary", "Advance", "Bonus", "Commission", "Late Attendance", "Leave Deduction", "Deduction"].map(k => "<option" + (preset && preset.kind === k ? " selected" : "") + ">" + k + "</option>").join("") + "</select></div></div>" +
      '<p class="editorHint" style="margin:8px 0;">Salary = money paid out. Bonus / Commission add to the pay. Advance, Late Attendance, Leave Deduction and Deduction (other) reduce it.</p>' +
      '<label class="bizLabel">Note</label><input class="bizInput" id="spNote" type="text">' +
      '<div class="editorActions" style="margin-top:14px;"><button type="button" class="ghostBtn" id="stfPayCancelBtn">Cancel</button><button type="button" class="primaryBtn" id="stfPaySaveBtn">Save</button></div></div>';
    document.body.appendChild(ov);
    const close = () => ov.remove();
    ov.querySelector("#stfPayCloseBtn").addEventListener("click", close);
    ov.querySelector("#stfPayCancelBtn").addEventListener("click", close);
    ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
    ov.querySelector("#stfPaySaveBtn").addEventListener("click", () => {
      if (!requirePerm("staff", "record staff payments")) return;
      const amt = Number(ov.querySelector("#spAmt").value) || 0, mon = ov.querySelector("#spMo").value;
      if (!amt || !mon) { showToast("Enter the month and amount."); return; }
      s.pays = s.pays || [];
      s.pays.push({ id: "pay" + Date.now() + Math.floor(Math.random() * 1e6), month: mon, date: ov.querySelector("#spDate").value || todayStr(0), amount: amt, kind: ov.querySelector("#spKind").value, note: ov.querySelector("#spNote").value.trim() });
      saveBizDB(); close(); showToast("Payment saved.");
      if (backDetail) openStaffDetail(id); else renderAllBusiness();
    });
  }

  // ---- staff detail: attendance + payments + salary history ----
  let staffDetailMo = "";
  function openStaffDetail(id) {
    const s = stfFind(id); if (!s) return;
    const old = $("staffDetailOverlayEl"); if (old) old.remove();
    if (!staffDetailMo) staffDetailMo = todayStr(0).slice(0, 7);
    const ov = el("div", "payModalOverlay"); ov.id = "staffDetailOverlayEl";
    document.body.appendChild(ov);
    function draw() {
      const mo = staffDetailMo;
      const parts = mo.split("-").map(Number), y = parts[0], m = parts[1];
      const daysInMonth = new Date(y, m, 0).getDate();
      const attMap = {};
      (bizDB.staffAttendance || []).filter(a => a.staffId === id && String(a.date).slice(0, 7) === mo).forEach(a => { attMap[a.date] = a; });
      const startMin = stfTimeMin(s.startTime || "09:30"), grace = Number(s.graceMin) || 0;
      let pres = 0, abs = 0, lateDays = 0, lateMin = 0;
      const today = todayStr(0);
      let rows = "";
      for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(y, m - 1, d);
        const ds = y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
        const a = attMap[ds] || {};
        const isSun = dt.getDay() === 0;
        const counted = ds <= today;
        if (a.inT) { pres++; const im = stfTimeMin(a.inT); if (im !== null && startMin !== null && im > startMin + grace) { lateDays++; lateMin += im - startMin; } }
        else if (counted && !isSun) abs++;
        const dn = dt.toLocaleDateString("en-GB", { weekday: "short" });
        rows += '<tr><td>' + ds + '</td><td>' + dn + '</td>' +
          '<td><input class="bizInput attIn" type="time" data-date="' + ds + '" value="' + jobEsc(a.inT || "") + '"></td>' +
          '<td><input class="bizInput attOut" type="time" data-date="' + ds + '" value="' + jobEsc(a.outT || "") + '"></td></tr>';
      }
      const pays = (s.pays || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.month).localeCompare(String(a.month)));
      const hist = (s.hist || []).slice().sort((a, b) => String(b.effDate).localeCompare(String(a.effDate)));
      ov.innerHTML = '<div class="payModalCard" style="max-width:760px;max-height:92vh;overflow:auto;">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;"><h3 style="margin:0;">' + jobEsc(s.name) + '</h3><button type="button" class="miniBtn" id="sdCloseBtn">✕</button></div>' +
        '<p style="font-size:13px;color:#5b6478;margin:6px 0 12px;">Finger ID ' + jobEsc(s.fpId || "-") + ' | Salary Rs. ' + fmtMoneyPlain(stfSalFor(s, todayStr(0).slice(0, 7))) + ' | Shift ' + jobEsc(s.startTime || "") + ' - ' + jobEsc(s.endTime || "") + ' (grace ' + (Number(s.graceMin) || 0) + ' min)' + (s.position ? ' | ' + jobEsc(s.position) : "") + '</p>' +
        '<div class="formGrid2" style="align-items:end;"><div><label class="bizLabel">Attendance month</label><input class="bizInput" id="sdMo" type="month" value="' + jobEsc(mo) + '"></div>' +
        '<div style="font-size:14px;color:#5b6478;padding-bottom:8px;">Present <b>' + pres + '</b> · Absent <b>' + abs + '</b> · Late <b>' + lateDays + ' days (' + lateMin + ' min)</b></div></div>' +
        '<div class="tableWrap" style="margin-top:10px;max-height:300px;overflow:auto;"><table class="bizTable"><thead><tr><th>Date</th><th>Day</th><th>In</th><th>Out</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div style="margin-top:8px;"><button type="button" class="primaryBtn" id="sdSaveAttBtn">Save Attendance</button></div>' +
        '<h3 style="margin:18px 0 8px;">Salary payments</h3>' +
        '<div class="tableWrap"><table class="bizTable"><thead><tr><th>Paid date</th><th>For month</th><th>Type</th><th>Amount</th><th>Note</th><th></th></tr></thead><tbody>' +
        (pays.map(p => '<tr><td>' + jobEsc(p.date || "") + '</td><td>' + jobEsc(p.month || "") + '</td><td>' + jobEsc(p.kind || "") + '</td><td>' + fmtMoney(p.amount) + '</td><td>' + jobEsc(p.note || "") + '</td><td><button type="button" class="miniBtn dangerBtn" data-paydel="' + jobEsc(p.id) + '">×</button></td></tr>').join("") || '<tr><td colspan="6">No payments yet.</td></tr>') +
        '</tbody></table></div>' +
        '<div style="margin-top:8px;"><button type="button" class="primaryBtn" id="sdAddPayBtn">+ Add Payment</button> <button type="button" class="ghostBtn" id="sdSlipBtn">Print Salary Slip (' + jobEsc(mo) + ')</button></div>' +
        '<h3 style="margin:18px 0 8px;">Salary history</h3>' +
        '<div class="formGrid3"><div><label class="bizLabel">New salary (Rs.)</label><input class="bizInput" id="sdIncAmt" type="number" step="0.01"></div>' +
        '<div><label class="bizLabel">Effective from</label><input class="bizInput" id="sdIncDate" type="date" value="' + todayStr(0) + '"></div>' +
        '<div><label class="bizLabel">Note</label><input class="bizInput" id="sdIncNote" type="text" placeholder="e.g. Annual increment"></div></div>' +
        '<div style="margin-top:8px;"><button type="button" class="ghostBtn" id="sdIncBtn">+ Save Increase</button></div>' +
        '<div class="tableWrap" style="margin-top:10px;"><table class="bizTable"><thead><tr><th>Effective from</th><th>Salary</th><th>Note</th><th></th></tr></thead><tbody>' +
        (hist.map(h => '<tr><td>' + (h.effDate === "2000-01-01" ? "Start" : jobEsc(h.effDate || "")) + '</td><td>' + fmtMoney(h.amount) + '</td><td>' + jobEsc(h.note || "") + '</td><td>' + (h.effDate === "2000-01-01" ? "" : '<button type="button" class="miniBtn dangerBtn" data-histdel="' + jobEsc(h.effDate) + '">×</button>') + '</td></tr>').join("") || '<tr><td colspan="4">No history.</td></tr>') +
        '</tbody></table></div></div>';
      ov.querySelector("#sdCloseBtn").addEventListener("click", () => ov.remove());
      ov.addEventListener("click", (e) => { if (e.target === ov) ov.remove(); });
      ov.querySelector("#sdMo").addEventListener("change", (e) => { staffDetailMo = e.target.value || todayStr(0).slice(0, 7); draw(); });
      ov.querySelector("#sdSaveAttBtn").addEventListener("click", () => {
        if (!requirePerm("staff", "mark attendance")) return;
        bizDB.staffAttendance = bizDB.staffAttendance || [];
        const byDate = {};
        bizDB.staffAttendance.filter(a => a.staffId === id && String(a.date).slice(0, 7) === mo).forEach(a => { byDate[a.date] = a; });
        ov.querySelectorAll(".attIn,.attOut").forEach(inp => {
          const d = inp.dataset.date;
          byDate[d] = byDate[d] || { staffId: id, date: d, inT: "", outT: "" };
          if (inp.classList.contains("attIn")) byDate[d].inT = inp.value || ""; else byDate[d].outT = inp.value || "";
        });
        bizDB.staffAttendance = bizDB.staffAttendance.filter(a => !(a.staffId === id && String(a.date).slice(0, 7) === mo));
        Object.values(byDate).forEach(a => { if (a.inT || a.outT) bizDB.staffAttendance.push(a); });
        saveBizDB(); showToast("Attendance saved."); draw();
      });
      ov.querySelector("#sdAddPayBtn").addEventListener("click", () => { ov.remove(); openStaffPay(id, true); });
      ov.querySelector("#sdSlipBtn").addEventListener("click", () => printStaffSlip(id, staffDetailMo));
      ov.querySelector("#sdIncBtn").addEventListener("click", () => {
        if (!requirePerm("staff", "change salaries")) return;
        const amt = Number(ov.querySelector("#sdIncAmt").value) || 0, dt = ov.querySelector("#sdIncDate").value;
        if (!amt || !dt) { showToast("Enter the new salary and the date."); return; }
        s.hist = s.hist || [];
        if (!s.hist.some(h => h.effDate === "2000-01-01")) s.hist.push({ effDate: "2000-01-01", amount: Number(s.salary) || 0, note: "Starting salary" });
        s.hist.push({ effDate: dt, amount: amt, note: ov.querySelector("#sdIncNote").value.trim() });
        saveBizDB(); showToast("Salary increase saved."); draw();
      });
      ov.querySelectorAll("[data-paydel]").forEach(btn => btn.addEventListener("click", () => {
        if (!window.confirm("Delete this payment record?")) return;
        s.pays = (s.pays || []).filter(p => p.id !== btn.dataset.paydel);
        saveBizDB(); draw();
      }));
      ov.querySelectorAll("[data-histdel]").forEach(btn => btn.addEventListener("click", () => {
        if (!window.confirm("Delete this salary change?")) return;
        s.hist = (s.hist || []).filter(h => h.effDate !== btn.dataset.histdel);
        saveBizDB(); draw();
      }));
    }
    draw();
  }

  // ---- salary slip print (adapted from attached slipDoc; A5 layout on the A4 print sheet) ----
  function buildSlipHtml(s, mo) {
    const fmt = Object.assign(slipFormatDefaults(), bizDB.slipFormat || {});
    const co = bizDB.company || {};
    const parts = mo.split("-").map(Number), y = parts[0], m = parts[1];
    const x = stfSumsFor(s, mo);
    const sal = stfSalFor(s, mo);
    const prevMo = stfSalFor(s, y + "-" + String(m - 1 === 0 ? 12 : m - 1).padStart(2, "0")) ;
    const prevY = m - 1 === 0 ? y - 1 : y;
    const prev = stfSalFor(s, prevY + "-" + String(m - 1 === 0 ? 12 : m - 1).padStart(2, "0"));
    const al = Number(s.allowance) || 0;
    const earn = sal + al + x.comm + x.bonus, dedT = x.late + x.leave + x.adv + x.ded, tot = earn - dedT, bal = tot - x.paid;
    const notes = [];
    const hr = (s.hist || []).filter(z => String(z.effDate) <= mo + "-31").slice().sort((a, b) => String(a.effDate).localeCompare(String(b.effDate))).pop();
    if (sal !== prev && hr) notes.push("Salary increased from Rs. " + fmtMoneyPlain(prev) + " to Rs. " + fmtMoneyPlain(sal) + " (effective " + hr.effDate + ").");
    const advs = (s.pays || []).filter(p => p.month === mo && p.kind === "Advance");
    if (advs.length) notes.push("Advance: " + advs.map(p => (p.date || "") + " Rs. " + fmtMoneyPlain(p.amount)).join(", ") + ".");
    if (x.paid) notes.push("Paid Rs. " + fmtMoneyPlain(x.paid) + ". Balance Rs. " + fmtMoneyPlain(bal) + ".");
    const fs = Number(fmt.fontSize) || 11, bdr = fmt.border || "#000000", acc = fmt.accent || "#000000", headBg = fmt.headBg || "#dddddd";
    const title = (fmt.title || "").trim() || (String(co.name || "").replace(/\(?\s*pvt\s*\)?\s*ltd\.?/i, "").trim().toUpperCase() + " STAFF SALARY");
    const td = 'border:1px solid ' + bdr + ';padding:2px 7px;font-size:' + fs + 'px;';
    const I = (l, val) => '<tr><td style="' + td + 'font-weight:700;width:45%;">' + jobEsc(l) + '</td><td style="' + td + '">' + jobEsc(val) + '</td></tr>';
    const R = (l, n, bold, big) => '<tr><td style="' + td + (bold ? 'font-weight:700;background:' + (big ? headBg : "#f0f0f0") + ";" : "") + '">' + jobEsc(l) + '</td><td style="' + td + 'text-align:right;' + (bold ? 'font-weight:700;background:' + (big ? headBg : "#f0f0f0") + ";" : "") + (big ? 'font-size:' + Math.round(fs * 1.2) + 'px;' : "") + '">' + (n ? fmtMoneyPlain(n) : "----") + '</td></tr>';
    const SH = (t) => '<tr><td colspan="2" style="' + td + 'background:' + headBg + ';font-weight:700;text-align:center;">' + jobEsc(t) + '</td></tr><tr><td style="' + td + 'font-weight:700;">Description</td><td style="' + td + 'font-weight:700;text-align:right;">Amount (LKR)</td></tr>';
    let h = '<div style="width:148mm;margin:0 auto;color:#000;font-size:' + fs + 'px;line-height:1.25;">';
    if (fmt.showLH !== false) {
      const addr = String(co.address || "").split("\n").filter(Boolean).join(", ");
      const contact = [co.phone ? "Mob : " + co.phone : "", co.email ? "Email : " + co.email : "", co.website ? "Website : " + co.website : ""].filter(Boolean).join("   ");
      h += '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:2px solid ' + acc + ';padding-bottom:4px;margin-bottom:5px;font-size:' + Math.round(fs * 0.82) + 'px;"><div><div style="font-size:' + Math.round(fs * 1.55) + 'px;font-weight:700;">' + jobEsc(co.name || "") + '</div>' + (addr ? '<div>' + jobEsc(addr) + '</div>' : "") + (contact ? '<div>' + jobEsc(contact) + '</div>' : "") + '</div>' + (co.logo ? '<img src="' + jobEsc(co.logo) + '" style="height:50px;">' : "") + '</div>';
    }
    h += '<table style="width:100%;border-collapse:collapse;border:1.5px solid ' + bdr + ';">';
    h += '<tr><td colspan="2" style="' + td + 'font-size:' + Math.round(fs * 1.4) + 'px;font-weight:700;text-align:center;padding:4px;">' + jobEsc(title) + '</td></tr>';
    h += I("Company Name", String(co.name || "").toUpperCase());
    if (fmt.showBranch !== false) h += I("Branch", String(s.branch || "-").toUpperCase());
    h += I("Employee Name", String(s.name || "").toUpperCase());
    if (fmt.showEmp !== false) h += I("Employee ID", s.fpId || "-------------");
    if (fmt.showPos !== false) h += I("Position", String(s.position || "-").toUpperCase());
    if (fmt.showMonth !== false) h += I("Month & Year", "01/" + String(m).padStart(2, "0") + "/" + y);
    h += SH("SALARY DETAILS");
    h += R("Basic Salary", sal) + R("Allowances", al);
    if (fmt.showComm !== false) h += R("Commissions", x.comm);
    if (fmt.showBonus !== false) h += R("Bonus", x.bonus);
    h += R("Total Earnings", earn, true);
    h += SH("DEDUCTIONS");
    h += R("Late Attendance", x.late) + R("Leave Deduction", x.leave) + R("Advance Salary", x.adv) + R("Other Deductions", x.ded);
    h += R("Total Deductions", dedT, true);
    h += R("Total Salary", tot, true, true);
    h += '</table>';
    if (fmt.showNotes !== false && notes.length) h += '<div style="margin-top:4px;font-size:' + Math.round(fs * 0.82) + 'px;">' + notes.map(n => jobEsc(n)).join("<br>") + '</div>';
    if (fmt.showSig) h += '<div style="display:flex;justify-content:space-between;gap:20mm;margin-top:14mm;font-size:' + Math.round(fs * 0.82) + 'px;"><div style="flex:1;border-top:1px solid ' + bdr + ';text-align:center;padding-top:1mm;">Prepared by</div><div style="flex:1;border-top:1px solid ' + bdr + ';text-align:center;padding-top:1mm;">Employee signature</div></div>';
    if ((fmt.footer || "").trim()) h += '<div style="margin-top:6px;font-size:' + Math.round(fs * 0.82) + 'px;text-align:center;">' + jobEsc(fmt.footer) + '</div>';
    h += '</div>';
    return h;
  }
  function printStaffSlip(id, mo) {
    const s = stfFind(id); if (!s) return;
    if (typeof showSheetPrint !== "function") { showToast("Print sheet not ready yet — try again."); return; }
    showSheetPrint(buildSlipHtml(s, mo || todayStr(0).slice(0, 7)));
  }
  function fillSlipFormats() {
    if (!bizDB) return;
    const f = Object.assign(slipFormatDefaults(), bizDB.slipFormat || {});
    const set = (id, v) => { const n = $(id); if (n) n.value = v == null ? "" : v; };
    set("mSlipTitle", f.title); set("mSlipFooter", f.footer); set("mSlipFontSize", f.fontSize);
    if ($("mSlipAccent")) $("mSlipAccent").value = f.accent || "#000000";
    if ($("mSlipShowLH")) $("mSlipShowLH").checked = f.showLH !== false;
    if ($("mSlipShowSig")) $("mSlipShowSig").checked = !!f.showSig;
    if ($("mSlipShowNotes")) $("mSlipShowNotes").checked = f.showNotes !== false;
  }
  function saveSlipFormats() {
    if (!bizDB) return;
    const get = (id) => { const n = $(id); return n ? n.value.trim() : ""; };
    bizDB.slipFormat = Object.assign(slipFormatDefaults(), bizDB.slipFormat || {}, {
      title: get("mSlipTitle"), footer: get("mSlipFooter"), fontSize: Number(get("mSlipFontSize")) || 11,
      accent: $("mSlipAccent") ? $("mSlipAccent").value : "#000000",
      showLH: $("mSlipShowLH") ? $("mSlipShowLH").checked : true,
      showSig: $("mSlipShowSig") ? $("mSlipShowSig").checked : false,
      showNotes: $("mSlipShowNotes") ? $("mSlipShowNotes").checked : true
    });
    saveBizDB();
  }
  if ($("otherFmtSaveBtn")) $("otherFmtSaveBtn").addEventListener("click", () => { if (requirePerm("settings", "change the document formats")) saveSlipFormats(); });

  // ---- supplier set-off ----
  let soSel = { sup: "", cust: "", g: null, i: null, all: false };
  function soUsedBy(key, id) { return (bizDB.setoffs || []).filter(h => h[key] === id).reduce((t, h) => t + (Number(h.amount) || 0), 0); }
  function soNameList() {
    const names = new Set();
    (bizDB.suppliers || []).forEach(s => { if (s.name) names.add(s.name); });
    (bizDB.grns || []).forEach(g => { if (g.supplier) names.add(g.supplier); });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }
  function soCustList() {
    const names = new Set();
    (bizDB.customers || []).forEach(c => { if (c.name) names.add(c.name); });
    (bizDB.invoices || []).forEach(i => { if (i.customer && i.customer.name) names.add(i.customer.name); });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }
  function renderSetoff() {
    if (!$("soBodyEl") || !bizDB) return;
    const supSel = $("soSupSel"), custSel = $("soCustSel");
    if (!supSel.options || supSel.options.length <= 1) {
      soNameList().forEach(n => { const o = el("option", "", n); o.value = n; supSel.appendChild(o); });
      soCustList().forEach(n => { const o = el("option", "", n); o.value = n; custSel.appendChild(o); });
    }
    supSel.value = soSel.sup || ""; custSel.value = soSel.cust || "";
    $("soShowAllInput").checked = !!soSel.all;
    const body = $("soBodyEl");
    if (!soSel.sup) { body.innerHTML = '<div class="emptyDocs">Choose a supplier to start.</div>'; $("soLinkMsgEl").textContent = ""; return; }
    const supLow = soSel.sup.trim().toLowerCase(), custLow = (soSel.cust || "").trim().toLowerCase();
    const G = (bizDB.grns || []).filter(g => String(g.supplier || "").trim().toLowerCase() === supLow)
      .map(g => { const used = soUsedBy("grnId", g.id); return Object.assign({}, g, { used: used, bal: (Number(g.total) || 0) - used }); })
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const I = custLow ? (bizDB.invoices || []).filter(i => String((i.customer && i.customer.name) || "").trim().toLowerCase() === custLow)
      .map(i => { const paid = (typeof invPaidTotal === "function") ? invPaidTotal(i) : 0; const used = soUsedBy("invId", i.id); return Object.assign({}, i, { paid: paid, used: used, bal: (Number(i.total) || 0) - paid - used }); })
      .sort((a, b) => String(a.date).localeCompare(String(b.date))) : [];
    const tg = G.reduce((a, x) => a + Math.max(x.bal, 0), 0), ti = I.reduce((a, x) => a + Math.max(x.bal, 0), 0), net = tg - ti;
    const gSel = G.find(x => x.id === soSel.g) || null, iSel = I.find(x => x.id === soSel.i) || null;
    const maxAmt = gSel && iSel ? Math.min(Math.max(gSel.bal, 0), Math.max(iSel.bal, 0)) : 0;
    let linkMsg = "";
    if (!soSel.cust) {
      const byName = soCustList().find(n => n.trim().toLowerCase() === supLow);
      linkMsg = byName ? "A customer with the same name exists — pick it above (or it was matched by name automatically in your old system)." : "No customer with the same name. Choose the customer if this supplier also buys from you.";
    }
    if (linkMsg) $("soLinkMsgEl").textContent = linkMsg; else $("soLinkMsgEl").textContent = "";
    const gRows = G.filter(x => soSel.all || x.bal > 0.004).map(x =>
      '<tr data-so-side="g" data-so-id="' + jobEsc(x.id) + '" style="cursor:pointer;' + (x.id === soSel.g ? 'background:#ede9fe;font-weight:700;' : "") + '"><td><b>' + jobEsc(x.number || "") + '</b></td><td>' + jobEsc(x.date || "") + '</td><td>' + fmtMoney(x.total) + '</td><td>' + (x.used ? fmtMoney(x.used) : "—") + '</td><td>' + fmtMoney(x.bal) + '</td></tr>').join("") ||
      '<tr><td colspan="5">Nothing to set off on this side.</td></tr>';
    const iRows = I.filter(x => soSel.all || x.bal > 0.004).map(x =>
      '<tr data-so-side="i" data-so-id="' + jobEsc(x.id) + '" style="cursor:pointer;' + (x.id === soSel.i ? 'background:#ede9fe;font-weight:700;' : "") + '"><td><b>' + jobEsc(x.number || "") + '</b> <span class="docTypeBadge">Credit</span></td><td>' + jobEsc(x.date || "") + '</td><td>' + fmtMoney(x.total) + '</td><td>' + ((x.paid + x.used) ? fmtMoney(x.paid + x.used) : "—") + '</td><td>' + fmtMoney(x.bal) + '</td></tr>').join("") ||
      '<tr><td colspan="5">' + (soSel.cust ? "No credit (unpaid) invoices for this customer." : "Choose the customer above.") + '</td></tr>';
    const hist = (bizDB.setoffs || []).filter(h => h.supName === soSel.sup).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .map(h => '<tr><td>' + jobEsc(h.date || "") + '</td><td>' + jobEsc(h.grnNo || "") + '</td><td>' + jobEsc(h.invNo || "") + '</td><td>' + fmtMoney(h.amount) + '</td><td>' + jobEsc(h.note || "") + '</td><td><button type="button" class="miniBtn dangerBtn" data-so-undo="' + jobEsc(h.id) + '">Undo</button></td></tr>').join("") ||
      '<tr><td colspan="6">No set-offs yet.</td></tr>';
    const kpi = (label, val, sub, color) => '<div class="dashCard" style="flex:1;min-width:180px;"><div style="font-size:13px;color:#5b6478;">' + jobEsc(label) + '</div><div style="font-size:22px;font-weight:800;color:' + color + ';">' + fmtMoney(val) + '</div><div style="font-size:12px;color:#8a93a8;">' + jobEsc(sub) + '</div></div>';
    body.innerHTML =
      '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:14px;">' +
      kpi("We owe " + soSel.sup, tg, "from purchases (GRN)", "#b45309") +
      kpi((soSel.cust || "Customer") + " owes us", ti, "from credit invoices", "#1d4ed8") +
      kpi("After full set-off", Math.abs(net), net > 0.004 ? "we still pay the supplier" : (net < -0.004 ? "they still pay us" : "fully settled"), net < -0.004 ? "#047857" : "#111827") +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;" class="soGridWrap">' +
      '<div class="dashCard" style="padding:0;overflow:hidden;"><div style="padding:12px 14px;border-bottom:1px solid #ececf3;"><b>We bought from them</b> <span style="color:#8a93a8;font-size:12px;">GRN · we owe — click one</span></div><div class="tableWrap"><table class="bizTable"><thead><tr><th>GRN</th><th>Date</th><th>Total</th><th>Set off</th><th>Balance</th></tr></thead><tbody>' + gRows + '</tbody></table></div></div>' +
      '<div class="dashCard" style="padding:0;overflow:hidden;"><div style="padding:12px 14px;border-bottom:1px solid #ececf3;"><b>They bought from us</b> <span style="color:#8a93a8;font-size:12px;">Invoices · they owe — click one</span></div><div class="tableWrap"><table class="bizTable"><thead><tr><th>Invoice</th><th>Date</th><th>Total</th><th>Paid / set off</th><th>Balance</th></tr></thead><tbody>' + iRows + '</tbody></table></div></div>' +
      '</div>' +
      '<div class="dashCard" style="margin-top:14px;">' +
      '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:end;">' +
      '<div style="flex:1;min-width:170px;"><label class="bizLabel">Left (GRN)</label><div style="font-weight:700;">' + (gSel ? jobEsc(gSel.number || "") + " · balance " + fmtMoney(gSel.bal) : "click a GRN") + '</div></div>' +
      '<div style="font-size:20px;color:#8a93a8;padding-bottom:4px;">⇄</div>' +
      '<div style="flex:1;min-width:170px;"><label class="bizLabel">Right (Invoice)</label><div style="font-weight:700;">' + (iSel ? jobEsc(iSel.number || "") + " · balance " + fmtMoney(iSel.bal) : "click an invoice") + '</div></div></div>' +
      '<div class="formGrid3" style="margin-top:12px;align-items:end;">' +
      '<div><label class="bizLabel">Amount to set off</label><input class="bizInput" id="soAmtInput" type="number" step="0.01" min="0" value="' + (maxAmt ? maxAmt.toFixed(2) : "") + '" ' + (maxAmt ? "" : "disabled") + '></div>' +
      '<div><label class="bizLabel">Date</label><input class="bizInput" id="soDateInput" type="date" value="' + todayStr(0) + '"></div>' +
      '<div><label class="bizLabel">Note (optional)</label><input class="bizInput" id="soNoteInput" type="text" placeholder="e.g. cheque / agreement"></div></div>' +
      '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;"><button type="button" class="primaryBtn" id="soDoBtn" ' + (maxAmt ? "" : "disabled") + '>Set Off</button>' +
      '<button type="button" class="ghostBtn" id="soAutoBtn" ' + (tg > 0.004 && ti > 0.004 ? "" : "disabled") + ' title="Settle oldest first, as much as possible">Auto Set-off</button></div>' +
      (maxAmt ? '<p class="editorHint" style="margin-top:8px;">Max for this pair: ' + fmtMoney(maxAmt) + '. After this: GRN balance ' + fmtMoney(gSel.bal - maxAmt) + ' · invoice balance ' + fmtMoney(iSel.bal - maxAmt) + ' (if you set off the full amount).</p>' : "") +
      '</div>' +
      '<div class="dashCard" style="margin-top:14px;padding:0;overflow:hidden;"><div style="padding:12px 14px;border-bottom:1px solid #ececf3;"><b>Set-off history</b></div><div class="tableWrap"><table class="bizTable"><thead><tr><th>Date</th><th>GRN</th><th>Invoice</th><th>Amount</th><th>Note</th><th></th></tr></thead><tbody>' + hist + '</tbody></table></div></div>';
    body.querySelectorAll("tr[data-so-side]").forEach(tr => tr.addEventListener("click", () => {
      const side = tr.dataset.soSide, id = tr.dataset.soId;
      if (side === "g") soSel.g = (soSel.g === id) ? null : id; else soSel.i = (soSel.i === id) ? null : id;
      renderSetoff();
    }));
    body.querySelectorAll("[data-so-undo]").forEach(btn => btn.addEventListener("click", () => {
      if (!window.confirm("Undo this set-off? The balances come back.")) return;
      bizDB.setoffs = (bizDB.setoffs || []).filter(h => h.id !== btn.dataset.soUndo);
      saveBizDB(); renderSetoff(); showToast("Set-off removed.");
    }));
    const doBtn = body.querySelector("#soDoBtn");
    if (doBtn) doBtn.addEventListener("click", () => {
      if (!requirePerm("setoff", "set off supplier balances")) return;
      const amt = Math.round((Number(body.querySelector("#soAmtInput").value) || 0) * 100) / 100;
      if (!gSel || !iSel) { showToast("Click one GRN (left) and one invoice (right)."); return; }
      if (!(amt > 0)) { showToast("Enter an amount."); return; }
      if (amt > Math.min(Math.max(gSel.bal, 0), Math.max(iSel.bal, 0)) + 0.004) { showToast("Amount is more than the balance."); return; }
      bizDB.setoffs.push({ id: "so" + Date.now() + Math.floor(Math.random() * 1e6), supName: soSel.sup, custName: soSel.cust || "", grnId: gSel.id, grnNo: gSel.number || "", invId: iSel.id, invNo: iSel.number || "", amount: amt, date: body.querySelector("#soDateInput").value || todayStr(0), note: body.querySelector("#soNoteInput").value.trim(), createdAt: Date.now() });
      const sup = (bizDB.suppliers || []).find(x => x.name === soSel.sup);
      if (sup && soSel.cust && !sup.customerName) {
        const c = (bizDB.customers || []).find(x => x.name === soSel.cust);
        if (c) { sup.customerName = c.name; sup.customerCode = c.code || ""; }
      }
      saveBizDB(); soSel.g = null; soSel.i = null;
      showToast("Set off " + fmtMoney(amt) + "."); renderSetoff();
    });
    const autoBtn = body.querySelector("#soAutoBtn");
    if (autoBtn) autoBtn.addEventListener("click", () => {
      if (!requirePerm("setoff", "set off supplier balances")) return;
      const G2 = G.filter(x => x.bal > 0.004).map(x => Object.assign({}, x));
      const I2 = I.filter(x => x.bal > 0.004).map(x => Object.assign({}, x));
      const plan = []; let a = 0, b = 0;
      while (a < G2.length && b < I2.length) {
        const mAmt = Math.round(Math.min(G2[a].bal, I2[b].bal) * 100) / 100;
        if (mAmt > 0) plan.push([G2[a], I2[b], mAmt]);
        G2[a].bal -= mAmt; I2[b].bal -= mAmt;
        if (G2[a].bal <= 0.004) a++;
        if (I2[b].bal <= 0.004) b++;
      }
      if (!plan.length) { showToast("Nothing to set off."); return; }
      const tot = plan.reduce((x, p) => x + p[2], 0);
      if (!window.confirm("Set off " + fmtMoney(tot) + " in " + plan.length + " step(s), oldest first?")) return;
      const dt = body.querySelector("#soDateInput") ? (body.querySelector("#soDateInput").value || todayStr(0)) : todayStr(0);
      plan.forEach((p, idx) => bizDB.setoffs.push({ id: "so" + Date.now() + idx + Math.floor(Math.random() * 1e6), supName: soSel.sup, custName: soSel.cust || "", grnId: p[0].id, grnNo: p[0].number || "", invId: p[1].id, invNo: p[1].number || "", amount: p[2], date: dt, note: "Auto set-off", createdAt: Date.now() }));
      saveBizDB(); soSel.g = null; soSel.i = null;
      showToast("Auto set-off done."); renderSetoff();
    });
  }
  $("soSupSel").addEventListener("change", (e) => {
    soSel.sup = e.target.value || ""; soSel.g = null; soSel.i = null;
    if (soSel.sup && !soSel.cust) {
      const byName = soCustList().find(n => n.trim().toLowerCase() === soSel.sup.trim().toLowerCase());
      const supObj = (bizDB.suppliers || []).find(x => x.name === soSel.sup);
      if (supObj && supObj.customerName) soSel.cust = supObj.customerName;
      else if (byName) soSel.cust = byName;
    }
    renderSetoff();
  });
  $("soCustSel").addEventListener("change", (e) => { soSel.cust = e.target.value || ""; soSel.g = null; soSel.i = null; renderSetoff(); });
  $("soShowAllInput").addEventListener("change", (e) => { soSel.all = e.target.checked; renderSetoff(); });

  // ---- purchases (GRN list) ----
  function renderPurchases() {
    if (!$("puTbodyEl") || !bizDB) return;
    const supSel = $("puSupSel");
    if (!supSel.options || supSel.options.length <= 1) {
      soNameList().forEach(n => { const o = el("option", "", n); o.value = n; supSel.appendChild(o); });
    }
    if (!$("puFromInput").value) { const d = new Date(); $("puFromInput").value = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-01"; }
    if (!$("puToInput").value) $("puToInput").value = todayStr(0);
    const sup = supSel.value || "", from = $("puFromInput").value || "2000-01-01", to = $("puToInput").value || "2999-12-31";
    const rows = (bizDB.grns || []).filter(g => (!sup || g.supplier === sup) && String(g.date || "") >= from && String(g.date || "") <= to)
      .slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const T = rows.reduce((a, r) => a + (Number(r.total) || 0), 0);
    const U = rows.reduce((a, r) => a + soUsedBy("grnId", r.id), 0);
    const kpi = (label, val, sub, color) => '<div class="dashCard" style="flex:1;min-width:170px;"><div style="font-size:13px;color:#5b6478;">' + jobEsc(label) + '</div><div style="font-size:22px;font-weight:800;color:' + color + ';">' + fmtMoney(val) + '</div><div style="font-size:12px;color:#8a93a8;">' + jobEsc(sub) + '</div></div>';
    $("puKpisEl").innerHTML = '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:14px;">' +
      kpi("Total purchases", T, rows.length + " GRN(s)", "#b45309") +
      kpi("Set off so far", U, "against sales to the same company", "#047857") +
      kpi("Balance (not set off)", T - U, "still payable", "#1d4ed8") + '</div>';
    const tb = $("puTbodyEl"); tb.innerHTML = "";
    $("puEmptyEl").hidden = rows.length > 0;
    rows.forEach(r => {
      const used = soUsedBy("grnId", r.id);
      const tr = el("tr");
      tr.appendChild(el("td", "", r.number || ""));
      tr.appendChild(el("td", "", r.date || ""));
      tr.appendChild(el("td", "", r.supplier || ""));
      tr.appendChild(el("td", "", r.ref || ""));
      tr.appendChild(el("td", "", fmtMoney(r.total)));
      tr.appendChild(el("td", "", used ? fmtMoney(used) : "—"));
      const c = el("td"); c.appendChild(el("b", "", fmtMoney((Number(r.total) || 0) - used))); tr.appendChild(c);
      tb.appendChild(tr);
    });
  }
  ["puSupSel", "puFromInput", "puToInput"].forEach(id => $(id).addEventListener("change", renderPurchases));


  // ================= STAFF TABS / ADVANCES / SALARY SHEET / FINGERPRINT IMPORT (Batch F) =================
  let staffSubTab = "main";
  function setStaffSubTab(tab) {
    staffSubTab = tab;
    const panels = { main: "staffPanelMain", adv: "staffPanelAdv", sheet: "staffPanelSheet" };
    Object.keys(panels).forEach(k => { const p = $(panels[k]); if (p) p.hidden = k !== tab; });
    document.querySelectorAll("[data-staff-tab]").forEach(b => {
      const on = b.dataset.staffTab === tab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    if (tab === "adv") renderStaffAdv();
    if (tab === "sheet") renderSalarySheet();
  }
  document.querySelectorAll("[data-staff-tab]").forEach(b => b.addEventListener("click", () => setStaffSubTab(b.dataset.staffTab)));

  function stfAttSummary(s, mo) {
    const parts = mo.split("-").map(Number), y = parts[0], m = parts[1];
    const f = mo + "-01", tEnd = mo + "-" + String(new Date(y, m, 0).getDate()).padStart(2, "0");
    const recs = (bizDB.staffAttendance || []).filter(a => a.staffId === s.id && String(a.date) >= f && String(a.date) <= tEnd);
    if (!recs.length) return null;
    const byDate = {}; recs.forEach(a => { byDate[a.date] = a; });
    const last = recs.map(a => a.date).sort().slice(-1)[0];
    const startMin = stfTimeMin(s.startTime || "09:30"), grace = Number(s.graceMin) || 0;
    let pres = 0, abs = 0, late = 0, lm = 0;
    for (let d = new Date(y, m - 1, 1); ; d.setDate(d.getDate() + 1)) {
      const ds = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      if (ds > last || ds > tEnd) break;
      const a = byDate[ds];
      if (!a || !a.inT) { if (d.getDay() !== 0) abs++; continue; }
      pres++;
      const im = stfTimeMin(a.inT);
      if (im !== null && startMin !== null && im > startMin + grace) { late++; lm += im - startMin; }
    }
    return { pres: pres, abs: abs, late: late, lm: lm };
  }
  function stfHm(n) { return n >= 60 ? Math.floor(n / 60) + "h " + (n % 60) + "m" : n + " min"; }

  // ---- Advances tab ----
  function fillStaffAdvSelect() {
    const sel = $("stfAdvStaffSel"); if (!sel) return;
    const cur = sel.value;
    sel.innerHTML = '<option value="">Select staff…</option>';
    (bizDB.staffMembers || []).filter(s => s.active).slice().sort((a, b) => String(a.name).localeCompare(String(b.name))).forEach(s => {
      const o = el("option", "", s.name); o.value = s.id; sel.appendChild(o);
    });
    sel.value = cur || "";
  }
  function renderStaffAdv() {
    if (!$("stfAdvTbodyEl") || !bizDB) return;
    fillStaffAdvSelect();
    if (!$("stfAdvMoInput").value) $("stfAdvMoInput").value = ($("staffMoInput") && $("staffMoInput").value) || todayStr(0).slice(0, 7);
    if (!$("stfAdvDate").value) $("stfAdvDate").value = todayStr(0);
    if (!$("stfAdvMonth").value) $("stfAdvMonth").value = $("stfAdvMoInput").value;
    const mo = $("stfAdvMoInput").value || todayStr(0).slice(0, 7);
    const rows = [];
    (bizDB.staffMembers || []).forEach(s => (s.pays || []).forEach(p => { if (p.kind === "Advance" && p.month === mo) rows.push({ s: s, p: p }); }));
    rows.sort((a, b) => String(b.p.date).localeCompare(String(a.p.date)));
    const tot = rows.reduce((a, r) => a + (Number(r.p.amount) || 0), 0);
    $("stfAdvTotalEl").innerHTML = "Total advances: <b>" + fmtMoney(tot) + "</b>";
    $("stfAdvEmptyEl").hidden = rows.length > 0;
    $("stfAdvTableCardEl").hidden = !rows.length;
    const tb = $("stfAdvTbodyEl"); tb.innerHTML = "";
    rows.forEach(r => {
      const tr = el("tr");
      tr.appendChild(el("td", "", r.p.date || ""));
      tr.appendChild(el("td", "", r.s.name || ""));
      tr.appendChild(el("td", "", fmtMoney(r.p.amount)));
      tr.appendChild(el("td", "", r.p.month || ""));
      tr.appendChild(el("td", "", r.p.note || ""));
      const c = el("td", "rowActions");
      c.appendChild(miniBtn("Delete", "dangerBtn", () => {
        if (!window.confirm("Delete this advance?")) return;
        r.s.pays = (r.s.pays || []).filter(x => x.id !== r.p.id);
        saveBizDB(); renderAllBusiness();
      }));
      tr.appendChild(c);
      tb.appendChild(tr);
    });
  }
  $("stfAdvSaveBtn").addEventListener("click", () => {
    if (!requirePerm("staff", "give staff advances")) return;
    const s = stfFind($("stfAdvStaffSel").value);
    const amt = Number($("stfAdvAmt").value) || 0;
    if (!s) { showToast("Select the staff member."); return; }
    if (!amt) { showToast("Enter the amount."); $("stfAdvAmt").focus(); return; }
    s.pays = s.pays || [];
    s.pays.push({ id: "pay" + Date.now() + Math.floor(Math.random() * 1e6), month: $("stfAdvMonth").value || todayStr(0).slice(0, 7), date: $("stfAdvDate").value || todayStr(0), amount: amt, kind: "Advance", note: $("stfAdvNote").value.trim() });
    if ($("stfAdvMonth").value) $("stfAdvMoInput").value = $("stfAdvMonth").value;
    $("stfAdvAmt").value = ""; $("stfAdvNote").value = "";
    saveBizDB(); showToast("Advance saved."); renderAllBusiness();
  });
  $("stfAdvMoInput").addEventListener("change", renderStaffAdv);
  $("stfAdvDate").addEventListener("change", (e) => { if (e.target.value) $("stfAdvMonth").value = e.target.value.slice(0, 7); });

  // ---- Salary sheet tab ----
  let salarySheetRows = [];
  function salarySheetData(mo) {
    return (bizDB.staffMembers || []).filter(s => s.active).slice().sort((a, b) => String(a.name).localeCompare(String(b.name))).map(s => {
      const x = stfSumsFor(s, mo);
      const net = stfNetFor(s, mo, x);
      const c = stfAttSummary(s, mo);
      return { s: s, salary: stfSalFor(s, mo), allow: Number(s.allowance) || 0, bonus: x.bonus + x.comm, adv: x.adv, ded: x.ded + x.late + x.leave, net: net, paid: x.paid, bal: net - x.paid,
        at: c ? (c.pres + " present, " + c.abs + " absent, " + c.late + " late" + (c.lm ? " (" + stfHm(c.lm) + ")" : "")) : "-" };
    });
  }
  function renderSalarySheet() {
    if (!$("sheetTbodyEl") || !bizDB) return;
    if (!$("sheetMoInput").value) $("sheetMoInput").value = ($("staffMoInput") && $("staffMoInput").value) || todayStr(0).slice(0, 7);
    if (!$("sheetPaidDateInput").value) $("sheetPaidDateInput").value = todayStr(0);
    const mo = $("sheetMoInput").value || todayStr(0).slice(0, 7);
    salarySheetRows = salarySheetData(mo);
    $("sheetEmptyEl").hidden = salarySheetRows.length > 0;
    $("sheetTableCardEl").hidden = !salarySheetRows.length;
    const tb = $("sheetTbodyEl"); tb.innerHTML = "";
    const T = { salary: 0, allow: 0, bonus: 0, adv: 0, ded: 0, net: 0, paid: 0, bal: 0 };
    salarySheetRows.forEach(r => {
      ["salary", "allow", "bonus", "adv", "ded", "net", "paid", "bal"].forEach(k => { T[k] += Number(r[k]) || 0; });
      const tr = el("tr");
      tr.appendChild(el("td", "", r.s.name || ""));
      tr.appendChild(el("td", "", fmtMoney(r.salary)));
      tr.appendChild(el("td", "", fmtMoney(r.allow)));
      tr.appendChild(el("td", "", r.at));
      tr.appendChild(el("td", "", fmtMoney(r.bonus)));
      tr.appendChild(el("td", "", fmtMoney(r.adv)));
      tr.appendChild(el("td", "", fmtMoney(r.ded)));
      const cNet = el("td"); cNet.appendChild(el("b", "", fmtMoney(r.net))); tr.appendChild(cNet);
      tr.appendChild(el("td", "", fmtMoney(r.paid)));
      const cBal = el("td"); const sp = el("span", r.bal > 0.005 ? "docTypeBadge" : "", fmtMoney(r.bal)); sp.style.fontWeight = "700"; sp.style.whiteSpace = "nowrap"; cBal.appendChild(sp); tr.appendChild(cBal);
      const cAct = el("td", "rowActions");
      if (r.bal > 0.005) cAct.appendChild(miniBtn("Pay", "", () => openStaffPay(r.s.id, false, { kind: "Salary", amt: Math.round(r.bal * 100) / 100, month: mo })));
      cAct.appendChild(miniBtn("Deduct", "", () => openStaffPay(r.s.id, false, { kind: "Deduction", amt: "", month: mo })));
      cAct.appendChild(miniBtn("Slip", "", () => printStaffSlip(r.s.id, mo)));
      cAct.appendChild(miniBtn("Details", "", () => openStaffDetail(r.s.id)));
      tr.appendChild(cAct);
      tb.appendChild(tr);
    });
    $("sheetTfootEl").innerHTML = salarySheetRows.length ? "<tr><th>Total</th><th>" + fmtMoney(T.salary) + "</th><th>" + fmtMoney(T.allow) + "</th><th></th><th>" + fmtMoney(T.bonus) + "</th><th>" + fmtMoney(T.adv) + "</th><th>" + fmtMoney(T.ded) + "</th><th>" + fmtMoney(T.net) + "</th><th>" + fmtMoney(T.paid) + "</th><th>" + fmtMoney(T.bal) + "</th><th></th></tr>" : "";
  }
  $("sheetMoInput").addEventListener("change", renderSalarySheet);
  $("sheetPayAllBtn").addEventListener("click", () => {
    if (!requirePerm("staff", "pay salaries")) return;
    const d = $("sheetPaidDateInput").value || todayStr(0);
    const mo = $("sheetMoInput").value || todayStr(0).slice(0, 7);
    const rows = salarySheetData(mo).filter(r => r.bal > 0.005);
    if (!rows.length) { showToast("Nothing to pay."); return; }
    const tot = rows.reduce((a, r) => a + r.bal, 0);
    if (!window.confirm("Pay " + rows.length + " staff, total " + fmtMoney(tot) + " for " + mo + "?")) return;
    rows.forEach(r => {
      r.s.pays = r.s.pays || [];
      r.s.pays.push({ id: "pay" + Date.now() + Math.floor(Math.random() * 1e6), month: mo, date: d, amount: Math.round(r.bal * 100) / 100, kind: "Salary", note: "Monthly salary" });
    });
    saveBizDB(); showToast("Salaries paid."); renderAllBusiness();
  });
  function buildSalarySheetHtml(rows, mo) {
    const co = bizDB.company || {};
    const T = { salary: 0, allow: 0, bonus: 0, adv: 0, ded: 0, net: 0, paid: 0, bal: 0 };
    rows.forEach(r => ["salary", "allow", "bonus", "adv", "ded", "net", "paid", "bal"].forEach(k => { T[k] += Number(r[k]) || 0; }));
    const td = "border:1px solid #999;padding:3px 6px;font-size:11px;";
    const rTd = td + "text-align:right;", bTd = td + "font-weight:700;background:#f0f0f0;", brTd = rTd + "font-weight:700;background:#f0f0f0;";
    let h = '<div style="color:#000;"><h2 style="margin:0 0 2px;font-size:18px;">Salary sheet ' + jobEsc(mo) + '</h2><div style="margin-bottom:10px;">' + jobEsc(co.name || "") + '</div>';
    h += '<table style="width:100%;border-collapse:collapse;border:1.5px solid #000;"><thead><tr>' +
      ["Staff", "Basic", "Allowance", "Attendance", "Bonus + Comm.", "Advance", "Deductions", "Net pay", "Paid", "Balance"].map(c => '<th style="' + td + 'text-align:left;background:#ddd;">' + c + "</th>").join("") + "</tr></thead><tbody>";
    rows.forEach(r => {
      h += '<tr><td style="' + td + '"><b>' + jobEsc(r.s.name || "") + '</b></td><td style="' + rTd + '">' + fmtMoneyPlain(r.salary) + '</td><td style="' + rTd + '">' + fmtMoneyPlain(r.allow) + '</td><td style="' + td + '">' + jobEsc(r.at) + '</td><td style="' + rTd + '">' + fmtMoneyPlain(r.bonus) + '</td><td style="' + rTd + '">' + fmtMoneyPlain(r.adv) + '</td><td style="' + rTd + '">' + fmtMoneyPlain(r.ded) + '</td><td style="' + rTd + 'font-weight:700;">' + fmtMoneyPlain(r.net) + '</td><td style="' + rTd + '">' + fmtMoneyPlain(r.paid) + '</td><td style="' + rTd + '">' + fmtMoneyPlain(r.bal) + "</td></tr>";
    });
    h += '<tr><td style="' + bTd + '">Total</td><td style="' + brTd + '">' + fmtMoneyPlain(T.salary) + '</td><td style="' + brTd + '">' + fmtMoneyPlain(T.allow) + '</td><td style="' + bTd + '"></td><td style="' + brTd + '">' + fmtMoneyPlain(T.bonus) + '</td><td style="' + brTd + '">' + fmtMoneyPlain(T.adv) + '</td><td style="' + brTd + '">' + fmtMoneyPlain(T.ded) + '</td><td style="' + brTd + '">' + fmtMoneyPlain(T.net) + '</td><td style="' + brTd + '">' + fmtMoneyPlain(T.paid) + '</td><td style="' + brTd + '">' + fmtMoneyPlain(T.bal) + "</td></tr>";
    h += "</tbody></table></div>";
    return h;
  }
  $("sheetPrintBtn").addEventListener("click", () => {
    const mo = $("sheetMoInput").value || todayStr(0).slice(0, 7);
    if (typeof showSheetPrint !== "function") { showToast("Print sheet not ready yet — try again."); return; }
    showSheetPrint(buildSalarySheetHtml(salarySheetData(mo), mo));
  });

  // ---- fingerprint Excel/CSV import ----
  function stfXlsxLoad() {
    return window.XLSX ? Promise.resolve() : new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
      s.onload = ok;
      s.onerror = () => no(new Error("Could not load the Excel reader. Check the internet connection."));
      document.head.appendChild(s);
    });
  }
  function stfImportRows(rows) {
    let hr = -1; const cols = [];
    for (let r = 0; r < rows.length && hr < 0; r++) {
      const c = [];
      (rows[r] || []).forEach((v, i) => {
        const m = /^(\d{4})[\/-](\d{2})[\/-](\d{2})$/.exec(String(v).trim());
        if (m) c.push([i, m[1] + "-" + m[2] + "-" + m[3]]);
      });
      if (c.length) { hr = r; cols.push.apply(cols, c); }
    }
    if (hr < 0) throw new Error("Could not find the date columns in this file (header row must contain dates like 2026/12/01).");
    const recs = [], people = {};
    for (let r = hr + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      const id = String(row[0] == null ? "" : row[0]).trim();
      if (!/^\d+$/.test(id)) continue;
      people[id] = String(row[2] == null ? "" : row[2]).trim() || ("Staff " + id);
      cols.forEach(pair => {
        const t = String(row[pair[0]] || "").match(/\d{1,2}:\d{2}/g) || [];
        if (t.length) recs.push({ fp: id, date: pair[1], i: t[0], o: t.length > 1 ? t[t.length - 1] : "" });
      });
    }
    return { recs: recs, people: people };
  }
  async function stfImportFile(file) {
    if (!requirePerm("staff", "import fingerprint attendance")) return;
    const isCsv = /\.csv$/i.test(file.name || "");
    let rows;
    if (isCsv) {
      const text = await file.text();
      rows = text.split(/\r?\n/).map(line => line.split(/[\t;,]/).map(c => c.replace(/^"|"$/g, "").trim()));
    } else {
      await stfXlsxLoad();
      const wb = window.XLSX.read(await file.arrayBuffer(), { type: "array" });
      rows = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "" });
    }
    const parsed = stfImportRows(rows);
    bizDB.staffMembers = bizDB.staffMembers || [];
    bizDB.staffAttendance = bizDB.staffAttendance || [];
    const byFp = {};
    bizDB.staffMembers.forEach(s => { if (s.fpId) byFp[s.fpId] = s; });
    let added = 0;
    Object.keys(parsed.people).forEach(fp => {
      if (!byFp[fp]) {
        const m = { id: stfId(), name: parsed.people[fp], fpId: fp, salary: 0, allowance: 0, position: "", branch: "", startTime: "09:30", endTime: "18:00", graceMin: 0, active: true, pays: [], hist: [{ effDate: "2000-01-01", amount: 0, note: "Starting salary" }] };
        bizDB.staffMembers.push(m); byFp[fp] = m; added++;
      }
    });
    const attByKey = {};
    bizDB.staffAttendance.forEach(a => { attByKey[a.staffId + "|" + a.date] = a; });
    parsed.recs.forEach(x => {
      const m = byFp[x.fp]; if (!m) return;
      const key = m.id + "|" + x.date;
      if (attByKey[key]) { attByKey[key].inT = x.i; attByKey[key].outT = x.o; }
      else { const rec = { staffId: m.id, date: x.date, inT: x.i, outT: x.o }; bizDB.staffAttendance.push(rec); attByKey[key] = rec; }
    });
    saveBizDB();
    showToast("Imported " + parsed.recs.length + " attendance day(s) for " + Object.keys(parsed.people).length + " staff" + (added ? " (" + added + " new staff added — set their salary)" : "") + ".");
    renderAllBusiness();
  }
  $("stfImportInput").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try { await stfImportFile(file); }
    catch (err) { console.error(err); showToast("Import failed: " + (err && err.message ? err.message : String(err))); }
  });


  function renderQuotations() {
    const tbody = $("quoTbodyEl");
    tbody.innerHTML = "";
    const q = searchQueryFor("quotations");
    const docs = bizDB.quotations
      .slice()
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .filter(d => quoKindFilter === "acc" ? d.qkind === "acc" : d.qkind !== "acc")
      .filter(d => !q || d.number.toLowerCase().includes(q) || (d.customer.name || "").toLowerCase().includes(q));
    if ($("docTabQuoCountEl")) $("docTabQuoCountEl").textContent = bizDB.quotations.filter(d => d.qkind !== "acc").length;
    if ($("docTabAccCountEl")) $("docTabAccCountEl").textContent = bizDB.quotations.filter(d => d.qkind === "acc").length;
    docs.forEach(doc => {
      const tr = el("tr");
      const cNum = el("td"); cNum.appendChild(el("span", "cellMain", doc.number));
      if (doc.qkind === "acc") cNum.appendChild(el("div", "cellSub", "Accessories"));
      const cDate = el("td");
      cDate.appendChild(el("div", "", fmtDate(doc.date)));
      if (doc.dueDate) cDate.appendChild(el("div", "cellSub", "Valid until " + fmtDate(doc.dueDate)));
      const cCust = el("td");
      cCust.appendChild(el("div", "cellMain", doc.customer.name));
      if (doc.customer.phone) cCust.appendChild(el("div", "cellSub", doc.customer.phone));
      const cTot = el("td"); cTot.appendChild(el("span", "cellMain", fmtMoney(doc.total)));
      const cStatus = el("td");
      cStatus.appendChild(statusSelect(doc.status, ["Draft", "Sent", "Accepted", "Converted"], (val) => {
        doc.status = val;
        saveBizDB();
        renderAllBusiness();
        showToast(doc.number + " → " + val + ".");
      }));
      const cAct = el("td");
      const actions = el("div", "rowActions");
      actions.appendChild(miniBtn("View", "", () => openPrint(doc, "QUOTATION")));
      actions.appendChild(miniBtn("Email", "", () => {
        const qf = Object.assign(docFormatDefaults(), bizDB.quoteFormat || {});
        const co = bizDB.company || {};
        const fillT = (s) => String(s || "").replace(/\{no\}/gi, doc.number || "").replace(/\{customer\}/gi, (doc.customer && doc.customer.name) || "").replace(/\{subject\}/gi, doc.subject || "").replace(/\{company\}/gi, co.name || "").replace(/\{phone\}/gi, ((qf.phoneText || "").trim() || co.phone || "")).replace(/\{email\}/gi, co.email || "");
        const subj = encodeURIComponent(fillT(qf.emailSubText || "Quotation \u007bno\u007d - \u007bcompany\u007d"));
        const body = encodeURIComponent(fillT(qf.emailBodyText || ""));
        window.open("mailto:" + encodeURIComponent((doc.customer && doc.customer.email) || "") + "?subject=" + subj + "&body=" + body, "_blank");
      }));
      if (doc.status !== "Converted") {
        actions.appendChild(miniBtn("Convert to Invoice", "miniBtnPrimary", () => {
          const stockErr = stockErrorFor(doc.items);
          if (stockErr) { showToast(stockErr); return; }
          const inv = {
            id: "inv" + Date.now(), number: nextNumber("invoice"), status: "Unpaid",
            customer: doc.customer, date: todayStr(0), dueDate: todayStr(14),
            items: doc.items, notes: doc.notes, warrantyMonths: doc.warrantyMonths || 0,
            subtotal: doc.subtotal, discount: doc.discount, taxRate: doc.taxRate,
            taxAmount: doc.taxAmount, total: doc.total, createdAt: Date.now()
          };
          bizDB.invoices.push(inv);
          applyStock(inv.items, -1);
          registerWarranties(inv);
          doc.status = "Converted";
          saveBizDB();
          renderAllBusiness();
          showDocuments("invoices");
          showToast(doc.number + " converted to " + inv.number + ".");
        }));
      }
      if (hasPerm("delete")) actions.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        bizDB.quotations = bizDB.quotations.filter(x => x.id !== doc.id);
        saveBizDB();
        renderAllBusiness();
        showToast(doc.number + " deleted.");
      }));
      cAct.appendChild(actions);
      tr.appendChild(cNum); tr.appendChild(cDate); tr.appendChild(cCust); tr.appendChild(cTot); tr.appendChild(cStatus); tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("quoEmptyEl").hidden = docs.length > 0;
    $("quoEmptyEl").textContent = quoKindFilter === "acc" ? "No accessories quotations yet — click “New Accessories Quotation”." : "No laptop quotations yet — click “New Quotation” to prepare one.";
    $("quoTableCardEl").hidden = docs.length === 0;
  }

  // ---- quotations export / import (quotations_export JSON format) ----
  function quotationExportRow(doc) {
    const isAcc = doc.qkind === "acc";
    const cust = doc.customer || {};
    const items = (doc.items || []).map(it => {
      const specs = (it.specs || []).filter(sp => sp && (String(sp.k || "").trim() || String(sp.v || "").trim())).map(sp => [sp.k || "", sp.v || ""]);
      let row;
      if (isAcc) row = { qty: Number(it.qty) || 0, desc: it.name || "", model: it.name || "", price: String(it.rate != null ? it.rate : "") };
      else row = { qty: it.qty != null ? it.qty : 1, url: it.url || "", desc: it.desc || "", model: it.name || "", price: String(it.rate != null ? it.rate : "") };
      if (specs.length) row.specs = specs;
      return row;
    });
    const data = {};
    if (isAcc) {
      data.kind = "acc";
      data.note = doc.extraNote || "";
      data.items = items;
      data.terms = doc.notes || "";
      data.valid = doc.validText || "";
      data.discount = doc.discount ? String(doc.discount) : "";
      data.customer_email = cust.email || "";
    } else {
      data.note = doc.extraNote || "";
      data.items = items;
      data.customer_email = cust.email || "";
      if (doc.validText) data.valid = doc.validText;
      if (doc.prep) data.prep = doc.prep;
    }
    const numM = /(\d+)\s*$/.exec(String(doc.number || ""));
    const row = {
      id: numM ? parseInt(numM[1], 10) : 0,
      quote_no: doc.number || "",
      q_date: doc.date || "",
      customer_name: cust.name || "",
      customer_address: cust.address || "",
      subject: doc.subject || (isAcc ? "Accessories supply" : "LAPTOP SUPPLY PROPOSAL"),
      data: data,
      total: doc.total != null ? doc.total : 0
    };
    if (doc.createdAt) row.created_at = new Date(doc.createdAt).toISOString();
    return row;
  }
  function exportQuotations(kind) {
    if (!requirePerm("quotations", kind === "acc" ? "export accessories quotations" : "export quotations")) return;
    const docs = bizDB.quotations.filter(d => kind === "acc" ? d.qkind === "acc" : d.qkind !== "acc").slice().sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0));
    const payload = { app: "laptopcare-export", version: 1, table: "quotations", job_type: null, exported_at: new Date().toISOString(), count: docs.length, rows: docs.map(quotationExportRow) };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const aEl = document.createElement("a");
    aEl.href = URL.createObjectURL(blob);
    aEl.download = (kind === "acc" ? "accessories_quotations_export_" : "quotations_export_") + todayStr(0) + ".json";
    document.body.appendChild(aEl); aEl.click(); aEl.remove();
    setTimeout(() => URL.revokeObjectURL(aEl.href), 800);
    showToast("Exported " + docs.length + (kind === "acc" ? " accessories quotation(s)." : " quotation(s)."));
  }
  function mapImportedQuotation(raw) {
    const s = v => (v === undefined || v === null ? "" : String(v).trim());
    const num = v => { const n = parseFloat(String(v == null ? "" : v).replace(/,/g, "")); return isNaN(n) ? 0 : n; };
    if (!raw || typeof raw !== "object") return null;
    const data = (raw.data && typeof raw.data === "object") ? raw.data : {};
    const custIn = (raw.customer && typeof raw.customer === "object") ? raw.customer : {};
    const number = s(raw.quote_no || raw.number || raw.quoteNo || "").toUpperCase();
    const subject = s(raw.subject);
    let qkind = s(data.kind || raw.qkind || "").toLowerCase();
    if (qkind !== "acc" && qkind !== "lap") qkind = (/^QTN-/i.test(number) || /accessor/i.test(subject)) ? "acc" : "lap";
    const itemsIn = Array.isArray(data.items) ? data.items : (Array.isArray(raw.items) ? raw.items : []);
    const items = [];
    itemsIn.forEach(it => {
      if (!it || typeof it !== "object") return;
      const name = s(it.model || it.name || it.desc || "");
      if (!name) return;
      const specs = [];
      (Array.isArray(it.specs) ? it.specs : []).forEach(sp => {
        if (Array.isArray(sp)) { if (s(sp[0]) || s(sp[1])) specs.push({ k: String(sp[0] || ""), v: String(sp[1] || "") }); }
        else if (sp && typeof sp === "object") { const k = sp.k || sp.label || sp.key || ""; const v = sp.v || sp.value || ""; if (s(k) || s(v)) specs.push({ k: String(k), v: String(v) }); }
      });
      items.push({ name: name, desc: s(it.desc || ""), qty: num(it.qty), rate: num(it.price != null ? it.price : it.rate), specs: specs, serials: Array.isArray(it.serials) ? it.serials : [] });
    });
    const discount = num(data.discount != null ? data.discount : raw.discount);
    const totals = calcTotals(items, discount, num(data.taxRate != null ? data.taxRate : raw.taxRate));
    const dateRaw = s(raw.q_date || raw.date || "").slice(0, 10);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : todayStr(0);
    const dp = dateParts(date);
    const createdAt = Date.parse(raw.created_at || raw.created_at || "") || Date.parse(date) || Date.now();
    return {
      number: number,
      qkind: qkind,
      customer: {
        name: s(raw.customer_name || custIn.name || raw.customerName || ""),
        phone: s(custIn.phone || raw.customer_phone || raw.phone || ""),
        email: s(data.customer_email || custIn.email || raw.customer_email || raw.email || ""),
        address: s(raw.customer_address || custIn.address || raw.address || "")
      },
      date: date,
      dueDate: toISODate(new Date(dp.y, dp.m, dp.d + 14)),
      items: items,
      notes: qkind === "acc" ? s(data.terms || raw.notes || "") : s(raw.notes || data.terms || ""),
      extraNote: s(data.note || raw.extraNote || ""),
      validText: s(data.valid || raw.validText || raw.valid || ""),
      prep: s(data.prep || raw.prep || ""),
      subject: subject,
      subtotal: totals.subtotal, discount: totals.discount, taxRate: totals.taxRate, taxAmount: totals.taxAmount, total: totals.total,
      status: "Draft",
      createdAt: createdAt
    };
  }
  function importQuotations(rows, accOnly) {
    let added = 0, updated = 0, skipped = 0, skippedLap = 0;
    rows.forEach(raw => {
      const doc = mapImportedQuotation(raw);
      if (!doc || !doc.customer.name || !doc.items.length) { skipped++; return; }
      if (accOnly && doc.qkind !== "acc") { skippedLap++; return; }
      if (!doc.number) doc.number = nextNumber("quotation");
      const existing = bizDB.quotations.find(x => (x.number || "").toUpperCase() === doc.number);
      if (existing) { Object.assign(existing, doc, { id: existing.id, status: existing.status || doc.status }); updated++; }
      else { bizDB.quotations.push(Object.assign({ id: "quo" + Date.now() + Math.floor(Math.random() * 1000000) }, doc)); added++; }
      const m = /^QUO-(\d+)$/.exec(doc.number);
      if (m) bizDB.seq.quotation = Math.max(Number(bizDB.seq.quotation) || 0, parseInt(m[1], 10) + 1);
      const cn = doc.customer.name.toLowerCase();
      if (!(bizDB.customers || []).some(c => (c.name || "").toLowerCase() === cn)) {
        bizDB.customers.unshift({ id: "cus" + Date.now() + Math.floor(Math.random() * 1000000), code: (typeof nextCustomerCode === "function" ? nextCustomerCode() : ""), name: doc.customer.name, phone: doc.customer.phone, email: doc.customer.email, address: doc.customer.address });
      }
    });
    return { added: added, updated: updated, skipped: skipped, skippedLap: skippedLap };
  }
  if ($("quoExportBtn")) $("quoExportBtn").addEventListener("click", () => exportQuotations(quoKindFilter === "acc" ? "acc" : "lap"));
  if ($("quoImportInput")) $("quoImportInput").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!requirePerm("quotations", "import quotations")) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        let rows = null;
        if (Array.isArray(parsed)) rows = parsed;
        else if (parsed && Array.isArray(parsed.rows)) rows = parsed.rows;
        else if (parsed && Array.isArray(parsed.quotations)) rows = parsed.quotations;
        else if (parsed && parsed.bizDB && Array.isArray(parsed.bizDB.quotations)) rows = parsed.bizDB.quotations;
        if (!rows) { showToast("That file is not a quotations export."); return; }
        const res = importQuotations(rows, quoKindFilter === "acc");
        saveBizDB();
        renderAllBusiness();
        let msg = "Imported " + res.added + " new, " + res.updated + " updated quotation(s)";
        if (res.skipped) msg += ", " + res.skipped + " skipped";
        if (res.skippedLap) msg += " (" + res.skippedLap + " laptop quotation(s) in the file were left out here \u2014 import them from the Quotations tab)";
        showToast(msg + ".");
      } catch (err) { console.error(err); showToast("Could not read that file \u2014 please use a quotations_export JSON file."); }
    };
    reader.readAsText(file);
  });

  // ---- stock ----
  let editingStockId = null;
  function resetStockForm() {
    editingStockId = null;
    $("stkFormTitleEl").textContent = "Add stock item";
    $("stkSubmitBtn").textContent = "Add Item";
    $("stkCancelEditBtn").hidden = true;
    $("stkName").value = ""; $("stkSku").value = ""; $("stkPrice").value = "";
    $("stkQty").value = ""; $("stkReorder").value = 5;
    if ($("stkCategory")) $("stkCategory").value = "";
    if ($("stkCost")) $("stkCost").value = "";
    if ($("stkWarranty")) $("stkWarranty").value = 0;
    if ($("stkSerials")) $("stkSerials").value = "";
  }
  $("stkCancelEditBtn").addEventListener("click", resetStockForm);
  $("stkFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("stock", "manage stock")) return;
    const name = $("stkName").value.trim();
    const price = parseFloat($("stkPrice").value);
    const qty = parseInt($("stkQty").value, 10);
    if (!name) { showToast("Please enter the product name."); $("stkName").focus(); return; }
    if (!(price >= 0) || $("stkPrice").value === "") { showToast("Please enter a valid selling price."); $("stkPrice").focus(); return; }
    if (!(qty >= 0) || $("stkQty").value === "") { showToast("Please enter the quantity in stock."); $("stkQty").focus(); return; }
    const reorder = parseInt($("stkReorder").value, 10) || 0;
    const category = $("stkCategory") ? $("stkCategory").value.trim() : "";
    const cost = parseFloat($("stkCost") ? $("stkCost").value : "") || 0;
    const warrantyMonths = parseInt($("stkWarranty") ? $("stkWarranty").value : "0", 10) || 0;
    let sku = $("stkSku").value.trim();
    if (!sku && category) {
      const cat = (bizDB.categories || []).find(c => (c.name || "").toLowerCase() === category.toLowerCase());
      if (cat) { sku = cat.prefix + "-" + String(Number(cat.nextNo) || 1).padStart(4, "0"); cat.nextNo = (Number(cat.nextNo) || 1) + 1; }
    }
    if (editingStockId) {
      const st = bizDB.stock.find(s => s.id === editingStockId);
      if (st) Object.assign(st, { name: name, sku: sku || "—", price: price, qty: qty, reorder: reorder, category: category, cost: cost, warrantyMonths: warrantyMonths, serials: serialsFromTextarea($("stkSerials") ? $("stkSerials").value : "", st.serials) });
      showToast("Stock item updated.");
    } else {
      bizDB.stock.unshift({
        id: "stk" + Date.now(), name: name, sku: sku || "—",
        price: price, qty: qty, reorder: reorder, category: category, cost: cost, warrantyMonths: warrantyMonths,
        serials: serialsFromTextarea($("stkSerials") ? $("stkSerials").value : "", [])
      });
      showToast("Stock item added.");
    }
    saveBizDB();
    resetStockForm();
    renderAllBusiness();
  });

  function renderStock() {
    const tbody = $("stkTbodyEl");
    tbody.innerHTML = "";
    const q = searchQueryFor("stock");
    const items = bizDB.stock
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .filter(s => !q || s.name.toLowerCase().includes(q) || (s.sku || "").toLowerCase().includes(q));
    items.forEach(st => {
      const qty = Number(st.qty) || 0;
      const reorder = Number(st.reorder) || 0;
      const tr = el("tr");
      const cName = el("td");
      cName.appendChild(el("div", "cellMain", st.name));
      cName.appendChild(el("div", "cellSub", "SKU: " + (st.sku || "—") + " · alert at " + reorder + (st.category ? " · " + st.category : "") + (serialEntriesOf(st).length ? " · " + serialEntriesOf(st).filter(e => e.status !== "sold").length + " serial(s)" : "")));
      const cQty = el("td");
      const qcls = qty <= reorder ? "qtyPill low" : (qty <= reorder * 2 ? "qtyPill mid" : "qtyPill");
      cQty.appendChild(el("span", qcls, String(qty)));
      const cPrice = el("td", "cellMain", fmtMoney(st.price));
      const cVal = el("td", "", fmtMoney(qty * (Number(st.price) || 0)));
      const cAct = el("td");
      const actions = el("div", "rowActions");
      actions.appendChild(miniBtn("Edit", "", () => {
        editingStockId = st.id;
        $("stkFormTitleEl").textContent = "Edit stock item";
        $("stkSubmitBtn").textContent = "Save Changes";
        $("stkCancelEditBtn").hidden = false;
        $("stkName").value = st.name; $("stkSku").value = st.sku || "";
        $("stkPrice").value = st.price; $("stkQty").value = st.qty; $("stkReorder").value = st.reorder;
        if ($("stkCategory")) $("stkCategory").value = st.category || "";
        if ($("stkCost")) $("stkCost").value = st.cost != null ? st.cost : "";
        if ($("stkWarranty")) $("stkWarranty").value = st.warrantyMonths || 0;
        if ($("stkSerials")) $("stkSerials").value = serialEntriesOf(st).filter(e => e.status !== "sold").map(e => e.no).join("\n");
        $("stkName").focus();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }));
      if (hasPerm("delete")) actions.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        bizDB.stock = bizDB.stock.filter(s => s.id !== st.id);
        if (editingStockId === st.id) resetStockForm();
        saveBizDB();
        renderAllBusiness();
        showToast("Removed from stock.");
      }));
      cAct.appendChild(actions);
      tr.appendChild(cName); tr.appendChild(cQty); tr.appendChild(cPrice); tr.appendChild(cVal); tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("stkEmptyEl").hidden = items.length > 0;
    $("stkTableCardEl").hidden = items.length === 0;
  }

  // ---- serial numbers (stock + sold) ----
  function serialEntriesOf(st) { return (st && Array.isArray(st.serials)) ? st.serials : []; }
  function serialsFromTextarea(text, existing) {
    const out = [], have = {};
    (Array.isArray(existing) ? existing : []).forEach(e => { out.push(e); have[String(e.no).toLowerCase()] = e; });
    String(text || "").split(/\r?\n/).map(x => x.trim()).filter(Boolean).forEach(no => {
      if (!have[no.toLowerCase()]) { const e = { no: no, status: "in_stock" }; out.push(e); have[no.toLowerCase()] = e; }
    });
    return out;
  }
  function addMonthsStr(dstr, months) {
    const m = String(dstr || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return dstr || "";
    const d = new Date(+m[1], (+m[2]) - 1 + (Number(months) || 0), +m[3]);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function markSerialsSold(doc) {
    (doc.items || []).forEach(it => {
      const list = (it.serials || []).map(s => String(s).trim()).filter(Boolean);
      if (!list.length) return;
      const st = bizDB.stock.find(s => (s.name || "").toLowerCase() === (it.name || "").toLowerCase());
      if (!st) return;
      if (!Array.isArray(st.serials)) st.serials = [];
      list.forEach(no => {
        let e = st.serials.find(x => String(x.no).toLowerCase() === no.toLowerCase());
        if (!e) { e = { no: no, status: "in_stock" }; st.serials.push(e); }
        e.status = "sold"; e.invNo = doc.number || ""; e.customer = (doc.customer && doc.customer.name) || ""; e.soldDate = doc.date || ""; e.warrantyMonths = Number(st.warrantyMonths) || 0;
      });
    });
  }
  function doSerialSearch() {
    const q = ($("serialSearchInput").value || "").trim().toLowerCase();
    const out = $("serialResultEl");
    if (!q) { out.innerHTML = ""; return; }
    const rows = [];
    bizDB.stock.forEach(st => {
      serialEntriesOf(st).forEach(e => {
        if (String(e.no).toLowerCase().includes(q)) {
          rows.push({
            serial: e.no, item: st.name, status: e.status === "sold" ? "Sold" : "In stock",
            soldTo: e.status === "sold" ? [e.invNo, e.customer, e.soldDate].filter(Boolean).join(" · ") : "-",
            wtyUntil: (e.status === "sold" && e.soldDate && e.warrantyMonths) ? fmtDate(addMonthsStr(e.soldDate, e.warrantyMonths)) : "-"
          });
        }
      });
    });
    bizDB.invoices.forEach(inv => {
      (inv.items || []).forEach(it => {
        (it.serials || []).forEach(no => {
          const sNo = String(no);
          if (sNo.toLowerCase().includes(q) && !rows.some(r => r.serial.toLowerCase() === sNo.toLowerCase() && r.item === it.name)) {
            const st = bizDB.stock.find(s => (s.name || "").toLowerCase() === (it.name || "").toLowerCase());
            const wm = st ? (Number(st.warrantyMonths) || 0) : 0;
            rows.push({
              serial: sNo, item: it.name, status: "Sold",
              soldTo: [inv.number, inv.customer && inv.customer.name, inv.date].filter(Boolean).join(" · "),
              wtyUntil: (wm && inv.date) ? fmtDate(addMonthsStr(inv.date, wm)) : "-"
            });
          }
        });
      });
    });
    if (!rows.length) { out.innerHTML = '<span class="cellSub">No serial found.</span>'; return; }
    const tbl = el("table", "bizTable");
    tbl.innerHTML = "<thead><tr><th>Serial</th><th>Item</th><th>Status</th><th>Sold to</th><th>Warranty until</th></tr></thead>";
    const tb = el("tbody");
    rows.slice(0, 50).forEach(r => {
      const tr = el("tr");
      tr.appendChild(el("td", "cellMain", r.serial));
      tr.appendChild(el("td", "", r.item));
      tr.appendChild(el("td", "", r.status));
      tr.appendChild(el("td", "", r.soldTo));
      tr.appendChild(el("td", "", r.wtyUntil));
      tb.appendChild(tr);
    });
    tbl.appendChild(tb);
    out.innerHTML = "";
    out.appendChild(tbl);
  }
  $("serialSearchBtn").addEventListener("click", doSerialSearch);
  $("serialSearchInput").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); doSerialSearch(); } });

  // ---- customers ----
  let editingCustomerId = null;
  function nextCustomerCode() {
    let mx = 0;
    (bizDB.customers || []).forEach(c => { const m = String(c.code || "").match(/(\d+)\s*$/); if (m) mx = Math.max(mx, parseInt(m[1], 10) || 0); });
    return "CUS-" + String(mx + 1).padStart(4, "0");
  }
  function resetCustomerForm() {
    editingCustomerId = null;
    $("custFormTitleEl").textContent = "Add customer";
    $("custSubmitBtn").textContent = "Add Customer";
    $("custCancelBtn").hidden = true;
    $("custCodeInput").value = nextCustomerCode();
    $("custNameInput").value = ""; $("custPhoneInput").value = ""; $("custEmailInput").value = ""; $("custAddressInput").value = "";
  }
  $("custCancelBtn").addEventListener("click", resetCustomerForm);
  $("custFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("customers", "manage customers")) return;
    const name = $("custNameInput").value.trim();
    if (!name) { showToast("Please enter the customer name."); $("custNameInput").focus(); return; }
    const data = {
      code: $("custCodeInput").value.trim() || nextCustomerCode(),
      name: name, phone: $("custPhoneInput").value.trim(), email: $("custEmailInput").value.trim(), address: $("custAddressInput").value.trim()
    };
    if (editingCustomerId) {
      const c = bizDB.customers.find(x => x.id === editingCustomerId);
      if (c) Object.assign(c, data);
      showToast("Customer updated.");
    } else {
      if (bizDB.customers.some(x => (x.code || "").toLowerCase() === data.code.toLowerCase())) data.code = nextCustomerCode();
      bizDB.customers.unshift(Object.assign({ id: "cus" + Date.now() }, data));
      showToast("Customer added: " + data.code);
    }
    saveBizDB();
    resetCustomerForm();
    renderAllBusiness();
  });
  function renderCustomers() {
    if (!$("custCodeInput")) return;
    if (!$("custCodeInput").value) $("custCodeInput").value = nextCustomerCode();
    const tbody = $("custTbodyEl");
    tbody.innerHTML = "";
    const q = searchQueryFor("customers");
    const docs = (bizDB.customers || [])
      .slice()
      .sort((a, b) => (a.code || "").localeCompare(b.code || "") || (a.name || "").localeCompare(b.name || ""))
      .filter(c => !q || (c.name || "").toLowerCase().includes(q) || (c.code || "").toLowerCase().includes(q) || (c.phone || "").toLowerCase().includes(q));
    docs.forEach(c => {
      const tr = el("tr");
      tr.appendChild(el("td", "", c.code || ""));
      const cName = el("td"); cName.appendChild(el("div", "cellMain", c.name));
      if (c.email) cName.appendChild(el("div", "cellSub", c.email));
      tr.appendChild(cName);
      tr.appendChild(el("td", "", c.phone || ""));
      tr.appendChild(el("td", "", c.address || ""));
      const cAct = el("td");
      const actions = el("div", "rowActions");
      actions.appendChild(miniBtn("Edit", "", () => {
        editingCustomerId = c.id;
        $("custFormTitleEl").textContent = "Edit customer";
        $("custSubmitBtn").textContent = "Save Changes";
        $("custCancelBtn").hidden = false;
        $("custCodeInput").value = c.code || ""; $("custNameInput").value = c.name || "";
        $("custPhoneInput").value = c.phone || ""; $("custEmailInput").value = c.email || ""; $("custAddressInput").value = c.address || "";
        window.scrollTo({ top: 0, behavior: "smooth" });
      }));
      if (hasPerm("delete")) actions.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        if (!window.confirm("Delete this customer? (Old invoices keep the name.)")) return;
        bizDB.customers = bizDB.customers.filter(x => x.id !== c.id);
        if (editingCustomerId === c.id) resetCustomerForm();
        saveBizDB();
        renderAllBusiness();
        showToast("Customer deleted.");
      }));
      cAct.appendChild(actions);
      tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("custEmptyEl").hidden = docs.length > 0;
    $("custTableCardEl").hidden = docs.length === 0;
  }

  // ---- categories ----
  let editingCategoryId = null;
  function resetCategoryForm() {
    editingCategoryId = null;
    $("catFormTitleEl").textContent = "Add category";
    $("catSubmitBtn").textContent = "Add Category";
    $("catCancelBtn").hidden = true;
    $("catNameInput").value = ""; $("catPrefixInput").value = "";
  }
  $("catCancelBtn").addEventListener("click", resetCategoryForm);
  $("catFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("categories", "manage categories")) return;
    const name = $("catNameInput").value.trim();
    const prefix = $("catPrefixInput").value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
    if (!name || !prefix) { showToast("Please enter a category name and a code prefix."); return; }
    if (editingCategoryId) {
      const c = bizDB.categories.find(x => x.id === editingCategoryId);
      if (c) Object.assign(c, { name: name, prefix: prefix });
      showToast("Category updated.");
    } else {
      bizDB.categories.unshift({ id: "cat" + Date.now(), name: name, prefix: prefix, nextNo: 1 });
      showToast("Category added.");
    }
    saveBizDB();
    resetCategoryForm();
    renderAllBusiness();
  });
  function renderCategories() {
    const tbody = $("catTbodyEl");
    if (!tbody) return;
    tbody.innerHTML = "";
    const docs = (bizDB.categories || []).slice().sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    docs.forEach(c => {
      const tr = el("tr");
      tr.appendChild(el("td", "cellMain", c.name));
      tr.appendChild(el("td", "", c.prefix || ""));
      tr.appendChild(el("td", "", (c.prefix || "") + "-" + String(Number(c.nextNo) || 1).padStart(4, "0")));
      const cAct = el("td");
      const actions = el("div", "rowActions");
      actions.appendChild(miniBtn("Edit", "", () => {
        editingCategoryId = c.id;
        $("catFormTitleEl").textContent = "Edit category";
        $("catSubmitBtn").textContent = "Save Changes";
        $("catCancelBtn").hidden = false;
        $("catNameInput").value = c.name || ""; $("catPrefixInput").value = c.prefix || "";
        window.scrollTo({ top: 0, behavior: "smooth" });
      }));
      if (hasPerm("delete")) actions.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        if (!window.confirm("Delete this category?")) return;
        bizDB.categories = bizDB.categories.filter(x => x.id !== c.id);
        saveBizDB();
        renderAllBusiness();
        showToast("Category deleted.");
      }));
      cAct.appendChild(actions);
      tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("catEmptyEl").hidden = docs.length > 0;
    $("catTableCardEl").hidden = docs.length === 0;
  }

  // ---- sales reps ----
  let editingRepId = null;
  function resetRepForm() {
    editingRepId = null;
    $("repFormTitleEl").textContent = "Add sales rep";
    $("repSubmitBtn").textContent = "Add Sales Rep";
    $("repCancelBtn").hidden = true;
    $("repNameInput").value = ""; $("repPhoneInput").value = ""; $("repEmailInput").value = ""; $("repActiveInput").checked = true;
  }
  $("repCancelBtn").addEventListener("click", resetRepForm);
  $("repFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("reps", "manage sales reps")) return;
    const name = $("repNameInput").value.trim();
    if (!name) { showToast("Please enter the sales rep name."); $("repNameInput").focus(); return; }
    const data = { name: name, phone: $("repPhoneInput").value.trim(), email: $("repEmailInput").value.trim(), active: $("repActiveInput").checked };
    if (editingRepId) {
      const r = bizDB.salesReps.find(x => x.id === editingRepId);
      if (r) Object.assign(r, data);
      showToast("Sales rep updated.");
    } else {
      bizDB.salesReps.unshift(Object.assign({ id: "rep" + Date.now() }, data));
      showToast("Sales rep added.");
    }
    saveBizDB();
    resetRepForm();
    renderAllBusiness();
  });
  function renderReps() {
    const tbody = $("repTbodyEl");
    if (!tbody) return;
    tbody.innerHTML = "";
    const docs = (bizDB.salesReps || []).slice().sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    docs.forEach(r => {
      const tr = el("tr");
      tr.appendChild(el("td", "cellMain", r.name));
      tr.appendChild(el("td", "", r.phone || ""));
      tr.appendChild(el("td", "", r.email || ""));
      tr.appendChild(el("td", "", r.active === false ? "Inactive" : "Active"));
      const cAct = el("td");
      const actions = el("div", "rowActions");
      actions.appendChild(miniBtn("Edit", "", () => {
        editingRepId = r.id;
        $("repFormTitleEl").textContent = "Edit sales rep";
        $("repSubmitBtn").textContent = "Save Changes";
        $("repCancelBtn").hidden = false;
        $("repNameInput").value = r.name || ""; $("repPhoneInput").value = r.phone || ""; $("repEmailInput").value = r.email || ""; $("repActiveInput").checked = r.active !== false;
        window.scrollTo({ top: 0, behavior: "smooth" });
      }));
      if (hasPerm("delete")) actions.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        if (!window.confirm("Delete this sales rep?")) return;
        bizDB.salesReps = bizDB.salesReps.filter(x => x.id !== r.id);
        saveBizDB();
        renderAllBusiness();
        showToast("Sales rep deleted.");
      }));
      cAct.appendChild(actions);
      tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("repEmptyEl").hidden = docs.length > 0;
    $("repTableCardEl").hidden = docs.length === 0;
  }
  function fillRepSelect() {
    const sel = $("invRep");
    if (!sel) return;
    const cur = sel.value;
    sel.innerHTML = '<option value="">— None —</option>';
    (bizDB.salesReps || []).filter(r => r.active !== false).forEach(r => {
      const o = el("option");
      o.value = r.name; o.textContent = r.name;
      sel.appendChild(o);
    });
    sel.value = cur;
  }

  // ---- suppliers page ----
  let editingSupplierPageId = null;
  function resetSupplierPageForm() {
    editingSupplierPageId = null;
    $("supmFormTitleEl").textContent = "Add supplier";
    $("supmSubmitBtn").textContent = "Add Supplier";
    $("supmCancelBtn").hidden = true;
    $("supmNameInput").value = ""; $("supmPhoneInput").value = ""; $("supmEmailInput").value = ""; $("supmAddressInput").value = "";
  }
  $("supmCancelBtn").addEventListener("click", resetSupplierPageForm);
  $("supmFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("suppliers", "manage suppliers")) return;
    const name = $("supmNameInput").value.trim();
    if (!name) { showToast("Please enter the supplier name."); $("supmNameInput").focus(); return; }
    const data = { name: name, phone: $("supmPhoneInput").value.trim(), email: $("supmEmailInput").value.trim(), address: $("supmAddressInput").value.trim() };
    if (editingSupplierPageId) {
      const s = bizDB.suppliers.find(x => x.id === editingSupplierPageId);
      if (s) Object.assign(s, data);
      showToast("Supplier updated.");
    } else {
      bizDB.suppliers.unshift(Object.assign({ id: "sup" + Date.now() }, data));
      showToast("Supplier added.");
    }
    saveBizDB();
    resetSupplierPageForm();
    renderAllBusiness();
  });
  function renderSuppliersPage() {
    const tbody = $("supmTbodyEl");
    if (!tbody) return;
    tbody.innerHTML = "";
    const q = searchQueryFor("suppliers");
    const docs = (bizDB.suppliers || []).slice().sort((a, b) => (a.name || "").localeCompare(b.name || ""))
      .filter(s => !q || (s.name || "").toLowerCase().includes(q) || (s.phone || "").toLowerCase().includes(q));
    docs.forEach(s => {
      const tr = el("tr");
      tr.appendChild(el("td", "cellMain", s.name));
      tr.appendChild(el("td", "", s.phone || ""));
      tr.appendChild(el("td", "", s.email || ""));
      tr.appendChild(el("td", "", s.address || ""));
      const cAct = el("td");
      const actions = el("div", "rowActions");
      actions.appendChild(miniBtn("Edit", "", () => {
        editingSupplierPageId = s.id;
        $("supmFormTitleEl").textContent = "Edit supplier";
        $("supmSubmitBtn").textContent = "Save Changes";
        $("supmCancelBtn").hidden = false;
        $("supmNameInput").value = s.name || ""; $("supmPhoneInput").value = s.phone || ""; $("supmEmailInput").value = s.email || ""; $("supmAddressInput").value = s.address || "";
        window.scrollTo({ top: 0, behavior: "smooth" });
      }));
      if (hasPerm("delete")) actions.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        if (!window.confirm("Delete this supplier?")) return;
        bizDB.suppliers = bizDB.suppliers.filter(x => x.id !== s.id);
        saveBizDB();
        renderAllBusiness();
        showToast("Supplier deleted.");
      }));
      cAct.appendChild(actions);
      tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("supmEmptyEl").hidden = docs.length > 0;
    $("supmTableCardEl").hidden = docs.length === 0;
  }

  // ---- GRN list ----
  function renderGRNs() {
    const tbody = $("grnTbodyEl");
    tbody.innerHTML = "";
    const q = searchQueryFor("grn");
    const docs = bizDB.grns
      .slice()
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .filter(d => !q || d.number.toLowerCase().includes(q) || (d.supplier || "").toLowerCase().includes(q));
    docs.forEach(doc => {
      const tr = el("tr");
      const cNum = el("td"); cNum.appendChild(el("span", "cellMain", doc.number));
      const cDate = el("td", "", fmtDate(doc.date));
      const cSup = el("td");
      cSup.appendChild(el("div", "cellMain", doc.supplier));
      if (doc.ref) cSup.appendChild(el("div", "cellSub", "Ref: " + doc.ref));
      const cItems = el("td");
      (doc.items || []).forEach((it, idx) => {
        cItems.appendChild(el("div", idx === 0 ? "cellMain" : "cellSub", it.name + " × " + it.qty));
      });
      const cTot = el("td"); cTot.appendChild(el("span", "cellMain", fmtMoney(doc.total)));
      const cStatus = el("td"); cStatus.appendChild(pillFor(doc.status || "Received"));
      const cAct = el("td");
      const actions = el("div", "rowActions");
      if (hasPerm("delete")) actions.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        applyStock(doc.items, -1);
        bizDB.grns = bizDB.grns.filter(g => g.id !== doc.id);
        saveBizDB();
        renderAllBusiness();
        showToast(doc.number + " deleted — stock reversed.");
      }));
      cAct.appendChild(actions);
      tr.appendChild(cNum); tr.appendChild(cDate); tr.appendChild(cSup); tr.appendChild(cItems); tr.appendChild(cTot); tr.appendChild(cStatus); tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("grnEmptyEl").hidden = docs.length > 0;
    $("grnTableCardEl").hidden = docs.length === 0;
  }

  // ---- cheques update (dashboard / new / recent / stop letter / suppliers + JSON import) ----
  const CHQ_STATUSES = ["Pending", "Cleared", "Bounced", "Hold", "Stopped"];
  let currentChqTab = "dashboard";
  let editingChqId = null;
  let editingSupplierId = null;
  let chqSupplierFilter = "";
  const chqFilters = { month: "", from: "", to: "", supplier: "", no: "" };
  let chqStatusTab = "Pending";
  const chqStopSelected = new Set();
  const chqDetailSelected = new Set();
  let chqDetailsShown = [];
  function chqSupplierName(c) { return ((c && (c.supplier || c.payer)) || "").trim(); }
  function chqPaid(c) { const amt = Number(c.amount) || 0; return Math.min(amt, Math.max(0, Number(c.paidAmount) || 0)); }
  function chqBalance(c) { return Math.max(0, (Number(c.amount) || 0) - chqPaid(c)); }
  function chqIsUnpaid(c) { return c.status === "Pending" || c.status === "Hold"; }
  function touchChq(c) { c.updatedAt = Date.now(); }
  function allSupplierNames() {
    const set = new Set();
    (bizDB.suppliers || []).forEach(sp => { if (sp && sp.name) set.add(sp.name); });
    bizDB.cheques.forEach(c => { const n = chqSupplierName(c); if (n) set.add(n); });
    return Array.from(set).sort((x, y) => x.localeCompare(y));
  }
  function ensureSupplier(name) {
    name = (name || "").trim();
    if (!name) return;
    if (!bizDB.suppliers.some(sp => sp.name.toLowerCase() === name.toLowerCase())) {
      bizDB.suppliers.push({ id: "sup" + Date.now() + Math.floor(Math.random() * 999), name: name, createdAt: Date.now() });
    }
  }
  function setChqTab(tab) {
    const valid = ["dashboard", "new", "recent", "stop", "suppliers"];
    if (valid.indexOf(tab) < 0) return;
    currentChqTab = tab;
    const panelIds = { dashboard: "chqPanelDashboard", new: "chqPanelNew", recent: "chqPanelRecent", stop: "chqPanelStop", suppliers: "chqPanelSuppliers" };
    valid.forEach(t => { const p = $(panelIds[t]); if (p) p.hidden = t !== tab; });
    document.querySelectorAll("[data-chq-tab]").forEach(btn => {
      const on = btn.dataset.chqTab === tab;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
  }
  document.querySelectorAll("[data-chq-tab]").forEach(btn => btn.addEventListener("click", () => setChqTab(btn.dataset.chqTab)));
  function setChqStatusTab(st) {
    if (CHQ_STATUSES.indexOf(st) < 0) return;
    chqStatusTab = st;
    document.querySelectorAll("[data-chq-status-tab]").forEach(btn => {
      const on = btn.dataset.chqStatusTab === st;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    renderChqDetails();
    renderChqNewList();
  }
  document.querySelectorAll("[data-chq-status-tab]").forEach(btn => btn.addEventListener("click", () => setChqStatusTab(btn.dataset.chqStatusTab)));
  function resetChqForm() {
    editingChqId = null;
    $("chqFormEl").reset();
    setFormDateDefaults();
    $("chqFormTitleEl").textContent = "Add cheque";
    $("chqSubmitBtn").textContent = "Add cheque";
    $("chqCancelEditBtn").hidden = true;
    $("chqStatus").value = "Pending";
    $("chqPayType").value = "Cheque";
  }
  $("chqCancelEditBtn").addEventListener("click", resetChqForm);
  $("chqGoSuppliersBtn").addEventListener("click", () => setChqTab("suppliers"));
  $("chqFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("cheques", "record cheques")) return;
    const number = $("chqNumber").value.trim();
    const bank = $("chqBank").value.trim();
    const supplier = $("chqPayer").value.trim();
    const amount = parseFloat($("chqAmount").value);
    if (!number || !supplier) { showToast("Please fill cheque number and supplier."); return; }
    if (!(amount > 0)) { showToast("Please enter a valid amount."); $("chqAmount").focus(); return; }
    const paidAmount = Math.max(0, parseFloat($("chqPaidAmount").value) || 0);
    const data = {
      number: number, bank: bank, payer: supplier, supplier: supplier, amount: amount,
      paidAmount: paidAmount,
      payType: $("chqPayType").value || "Cheque",
      date: $("chqDate").value || todayStr(0),
      dueDate: $("chqDueDate").value || $("chqDate").value || todayStr(0),
      invoiceNo: $("chqInvoiceNo").value.trim(),
      replacedBy: $("chqReplacedBy").value.trim(),
      status: $("chqStatus").value
    };
    if (editingChqId) {
      const rec = bizDB.cheques.find(x => x.id === editingChqId);
      if (rec) { Object.assign(rec, data); touchChq(rec); }
      showToast("Cheque #" + number + " updated.");
    } else {
      bizDB.cheques.unshift(Object.assign({ id: "chq" + Date.now(), createdAt: Date.now(), updatedAt: Date.now() }, data));
      showToast("Cheque added.");
    }
    ensureSupplier(supplier);
    saveBizDB();
    resetChqForm();
    renderAllBusiness();
  });
  function editCheque(id) {
    const c = bizDB.cheques.find(x => x.id === id);
    if (!c) return;
    editingChqId = id;
    $("chqNumber").value = c.number || "";
    $("chqBank").value = c.bank || "";
    $("chqPayer").value = chqSupplierName(c);
    $("chqAmount").value = c.amount != null ? c.amount : "";
    $("chqPaidAmount").value = c.paidAmount != null ? c.paidAmount : "";
    $("chqPayType").value = c.payType || "Cheque";
    $("chqDate").value = c.date || "";
    $("chqDueDate").value = c.dueDate || "";
    $("chqInvoiceNo").value = c.invoiceNo || "";
    $("chqReplacedBy").value = c.replacedBy || "";
    $("chqStatus").value = c.status || "Pending";
    $("chqFormTitleEl").textContent = "Edit cheque #" + c.number;
    $("chqSubmitBtn").textContent = "Update cheque";
    $("chqCancelEditBtn").hidden = false;
    setChqTab("new");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function chqApplyFilters(list) {
    return list.filter(c => {
      if (chqFilters.supplier && chqSupplierName(c).toLowerCase() !== chqFilters.supplier.toLowerCase()) return false;
      if (chqFilters.status && c.status !== chqFilters.status) return false;
      if (chqFilters.month && !(c.dueDate || "").startsWith(chqFilters.month)) return false;
      if (chqFilters.from && (c.dueDate || "") < chqFilters.from) return false;
      if (chqFilters.to && (c.dueDate || "") > chqFilters.to) return false;
      if (chqFilters.no && !(c.number || "").toLowerCase().includes(chqFilters.no.toLowerCase())) return false;
      return true;
    });
  }
  function renderChqSupplierOptions() {
    const sel = $("chqFilterSupplier");
    if (!sel) return;
    const cur = sel.value || chqFilters.supplier || "";
    sel.innerHTML = "";
    const all = document.createElement("option");
    all.value = "";
    all.textContent = "All suppliers";
    sel.appendChild(all);
    allSupplierNames().forEach(n => {
      const o = document.createElement("option");
      o.value = n;
      o.textContent = n;
      sel.appendChild(o);
    });
    sel.value = cur;
  }
  function renderChequeDashboard() {
    const list = chqApplyFilters(bizDB.cheques);
    const sum = (arr, fn) => arr.reduce((acc, c) => acc + fn(c), 0);
    const unpaid = list.filter(chqIsUnpaid);
    const pending = list.filter(c => c.status === "Pending");
    const hold = list.filter(c => c.status === "Hold");
    const stopped = list.filter(c => c.status === "Stopped");
    $("chqBalToPayEl").textContent = fmtMoney2(sum(unpaid, chqBalance));
    $("chqBalToPaySubEl").textContent = unpaid.length + " unpaid cheque(s)";
    $("chqPendingBalEl").textContent = fmtMoney2(sum(pending, chqBalance));
    $("chqPendingBalSubEl").textContent = pending.length + " cheque(s)";
    $("chqHoldBalEl").textContent = fmtMoney2(sum(hold, chqBalance));
    $("chqHoldBalSubEl").textContent = hold.length + " cheque(s)";
    $("chqStoppedBalEl").textContent = fmtMoney2(sum(stopped, c => Number(c.amount) || 0));
    $("chqStoppedBalSubEl").textContent = stopped.length + " cheque(s)";
    $("chqTotalAmtEl").textContent = fmtMoney2(sum(list, c => Number(c.amount) || 0));
    $("chqTotalSubEl").textContent = list.length + " cheque(s) shown";
    $("chqPaidCashEl").textContent = fmtMoney2(sum(list.filter(c => c.payType === "Cash"), chqPaid));
    $("chqPaidChequeEl").textContent = fmtMoney2(sum(list.filter(c => c.payType !== "Cash"), chqPaid));
    const wrap = $("chqDueAlertEl");
    wrap.innerHTML = "";
    const tmr = todayStr(1);
    const dueTmr = list.filter(c => chqIsUnpaid(c) && c.dueDate === tmr);
    const overdue = list.filter(c => c.status === "Pending" && c.dueDate && c.dueDate < todayStr(0));
    const box = el("div", "chqDueAlert");
    let rows = [];
    if (dueTmr.length) {
      rows = dueTmr;
      box.appendChild(el("div", "chqDueTitle", "Tomorrow: " + dueTmr.length + " cheque(s) to pay \u2014 " + fmtMoney2(sum(dueTmr, c => Number(c.amount) || 0))));
      box.appendChild(el("div", "chqDueSub", fmtDate(tmr) + " (Tomorrow)" + (overdue.length ? " \u00b7 Plus " + overdue.length + " overdue" : "")));
    } else if (overdue.length) {
      rows = overdue;
      box.appendChild(el("div", "chqDueTitle", "Overdue: " + overdue.length + " cheque(s) \u2014 " + fmtMoney2(sum(overdue, c => Number(c.amount) || 0))));
      box.appendChild(el("div", "chqDueSub", "These pending cheques are past their due date."));
    } else {
      box.classList.add("ok");
      box.appendChild(el("div", "chqDueTitle", "No cheques due tomorrow \u2014 you are all clear."));
      box.appendChild(el("div", "chqDueSub", fmtDate(tmr) + " (Tomorrow)"));
    }
    rows.slice(0, 20).forEach(c => {
      const row = el("div", "chqDueRow");
      row.appendChild(el("span", "", (c.number || "") + "  " + chqSupplierName(c)));
      row.appendChild(el("span", "", fmtMoney2(c.amount)));
      box.appendChild(row);
    });
    if (rows.length > 20) box.appendChild(el("div", "chqDueSub", "\u2026 and " + (rows.length - 20) + " more"));
    wrap.appendChild(box);
  }
  function renderChqNewList() {
    const tbody = $("chqTbodyEl");
    tbody.innerHTML = "";
    let docs = bizDB.cheques.slice().sort((a, b) => String(b.dueDate || a.date || "").localeCompare(String(a.dueDate || a.date || "")) || (b.createdAt || 0) - (a.createdAt || 0));
    const panelQ = (($("chqSearchInput") && $("chqSearchInput").value) || "").trim().toLowerCase();
    const q = panelQ || searchQueryFor("cheques");
    if (chqSupplierFilter) docs = docs.filter(c => chqSupplierName(c).toLowerCase() === chqSupplierFilter.toLowerCase());
    docs = docs.filter(c => (c.status || "Pending") === chqStatusTab);
    if (q) docs = docs.filter(c => (c.number || "").toLowerCase().includes(q) || chqSupplierName(c).toLowerCase().includes(q) || (c.bank || "").toLowerCase().includes(q));
    const total = docs.length;
    docs = docs.slice(0, 200);
    const bar = $("chqSupplierFilterBarEl");
    if (bar) {
      bar.hidden = !chqSupplierFilter;
      if (chqSupplierFilter) bar.innerHTML = "Showing cheques for <b></b> \u2014 <button type=\"button\" id=\"chqClearSupplierFilterBtn\">clear filter</button>";
      if (chqSupplierFilter) {
        const bEl = bar.querySelector("b");
        if (bEl) bEl.textContent = chqSupplierFilter;
        const clr = $("chqClearSupplierFilterBtn");
        if (clr) clr.addEventListener("click", () => { chqSupplierFilter = ""; renderAllBusiness(); });
      }
    }
    docs.forEach(doc => {
      const overdue = doc.status === "Pending" && doc.dueDate && doc.dueDate < todayStr(0);
      const tr = el("tr", overdue ? "overdueRow" : "");
      const cDate = el("td");
      cDate.appendChild(el("div", "cellMain", fmtDate(doc.dueDate || doc.date)));
      if (overdue) cDate.appendChild(el("div", "cellSub", "Overdue"));
      const cNum = el("td");
      cNum.appendChild(el("span", "cellMain", doc.number));
      if (doc.replacedBy) cNum.appendChild(el("div", "cellSub", "Replaced by " + doc.replacedBy));
      const cSup = el("td");
      cSup.appendChild(el("div", "cellMain", chqSupplierName(doc) || "\u2014"));
      if (doc.invoiceNo) cSup.appendChild(el("div", "cellSub", doc.invoiceNo));
      const cBank = el("td", "", doc.bank || "\u2014");
      const cAmt = el("td");
      cAmt.appendChild(el("span", "cellMain", fmtMoney2(doc.amount)));
      const cBal = el("td");
      cBal.appendChild(el("span", "cellMain", fmtMoney2(chqBalance(doc))));
      const cStatus = el("td");
      const holder = el("div", "rowActions");
      holder.appendChild(statusSelect(doc.status, CHQ_STATUSES, (val) => {
        doc.status = val;
        touchChq(doc);
        saveBizDB();
        renderAllBusiness();
        showToast("Cheque #" + doc.number + " \u2192 " + val + (val !== chqStatusTab ? " \u2014 moved to the " + val + " tab." : "."));
      }));
      holder.appendChild(miniBtn("Edit", "", () => editCheque(doc.id)));
      if (hasPerm("delete")) holder.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        bizDB.cheques = bizDB.cheques.filter(x => x.id !== doc.id);
        chqStopSelected.delete(doc.id);
        saveBizDB();
        renderAllBusiness();
        showToast("Cheque removed.");
      }));
      cStatus.appendChild(holder);
      tr.appendChild(cDate); tr.appendChild(cNum); tr.appendChild(cSup); tr.appendChild(cBank); tr.appendChild(cAmt); tr.appendChild(cBal); tr.appendChild(cStatus);
      tbody.appendChild(tr);
    });
    $("chqEmptyEl").textContent = "No " + chqStatusTab.toLowerCase() + " cheques here \u2014 pick another status tab above, or add a new cheque (it starts as Pending).";
    $("chqEmptyEl").hidden = total > 0;
    $("chqTableWrapEl").hidden = total === 0;
    $("chqShowingNoteEl").textContent = total ? (chqStatusTab + " cheques \u00b7 showing latest " + docs.length + " of " + total + "." + (chqSupplierFilter ? " Filtered by supplier: " + chqSupplierFilter + "." : "") + " Use search to find older ones.") : "";
  }
  function fmtDateTime(ts) {
    if (!ts) return "\u2014";
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return fmtDate(toISODate(d)) + ", " + hh + ":" + mm;
  }
  function chqRelDay(ts) {
    if (!ts) return "";
    const now = new Date();
    const then = new Date(ts);
    const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const day1 = new Date(then.getFullYear(), then.getMonth(), then.getDate()).getTime();
    const diff = Math.round((day0 - day1) / 86400000);
    if (diff <= 0) return "Today";
    if (diff === 1) return "Yesterday";
    return diff + " day(s) ago";
  }
  function renderChqRecent() {
    const tbody = $("chqRecentTbodyEl");
    tbody.innerHTML = "";
    const range = $("chqRecentRange") ? $("chqRecentRange").value : "all";
    let cutoff = 0;
    if (range === "today") { const n = new Date(); cutoff = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime(); }
    else if (range === "7") cutoff = Date.now() - 7 * 86400000;
    else if (range === "30") cutoff = Date.now() - 30 * 86400000;
    const panelQ = (($("chqRecentSearch") && $("chqRecentSearch").value) || "").trim().toLowerCase();
    const q = panelQ || searchQueryFor("cheques");
    let docs = bizDB.cheques.slice().sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
    if (cutoff) docs = docs.filter(c => (c.updatedAt || c.createdAt || 0) >= cutoff);
    if (q) docs = docs.filter(c => (c.number || "").toLowerCase().includes(q) || chqSupplierName(c).toLowerCase().includes(q));
    const total = docs.length;
    docs = docs.slice(0, 200);
    docs.forEach(doc => {
      const ts = doc.updatedAt || doc.createdAt || 0;
      const tr = el("tr");
      const cUpd = el("td");
      cUpd.appendChild(el("div", "cellMain", fmtDateTime(ts)));
      const rel = chqRelDay(ts);
      if (rel) cUpd.appendChild(el("div", "cellSub", rel));
      tr.appendChild(cUpd);
      tr.appendChild(el("td", "cellMain", doc.number));
      tr.appendChild(el("td", "", fmtDate(doc.dueDate || doc.date)));
      tr.appendChild(el("td", "", chqSupplierName(doc) || "\u2014"));
      const cAmt = el("td");
      cAmt.appendChild(el("span", "cellMain", fmtMoney2(doc.amount)));
      tr.appendChild(cAmt);
      tr.appendChild(el("td", "", fmtMoney2(chqPaid(doc))));
      const cSt = el("td");
      cSt.appendChild(pillFor(doc.status));
      tr.appendChild(cSt);
      const cAct = el("td");
      cAct.appendChild(miniBtn("Edit", "", () => editCheque(doc.id)));
      tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("chqRecentEmptyEl").hidden = total > 0;
    $("chqRecentTableWrapEl").hidden = total === 0;
    $("chqRecentNoteEl").textContent = total ? ("Showing latest " + docs.length + " of " + total + " cheque(s).") : "Cheques that were added or changed lately, newest first.";
  }
  function renderChqStopList() {
    const wrap = $("chqStopListEl");
    wrap.innerHTML = "";
    const stopped = bizDB.cheques.filter(c => c.status === "Stopped").sort((a, b) => String(a.dueDate || "").localeCompare(String(b.dueDate || "")));
    const validIds = new Set(stopped.map(c => c.id));
    Array.from(chqStopSelected).forEach(id => { if (!validIds.has(id)) chqStopSelected.delete(id); });
    if (!stopped.length) {
      const empty = el("div", "emptyDocs", "No stopped cheques. Mark a cheque status as Stopped (in New Cheques) to include it here.");
      wrap.appendChild(empty);
    } else {
      stopped.forEach(c => {
        const label = el("label", "chqStopRow");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "chqStopCheck";
        cb.value = c.id;
        cb.checked = chqStopSelected.has(c.id);
        label.appendChild(cb);
        label.appendChild(el("span", "", "#" + c.number + "  \u00b7  " + fmtDate(c.dueDate || c.date) + "  \u00b7  " + fmtMoney2(c.amount) + "  \u00b7  " + (chqSupplierName(c) || "\u2014")));
        wrap.appendChild(label);
      });
    }
    const co = bizDB.company || {};
    [["stopBankName", "bankName"], ["stopAccountNumber", "accountNumber"], ["stopAccountName", "accountName"], ["stopWebsite", "website"]].forEach(pair => {
      const inp = $(pair[0]);
      if (inp && document.activeElement !== inp) inp.value = co[pair[1]] || "";
    });
  }
  $("chqStopListEl").addEventListener("change", (e) => {
    const t = e.target;
    if (t && t.classList && t.classList.contains("chqStopCheck")) {
      if (t.checked) chqStopSelected.add(t.value); else chqStopSelected.delete(t.value);
    }
  });
  $("stopSaveBankBtn").addEventListener("click", () => {
    if (!requirePerm("cheques", "save bank details")) return;
    bizDB.company.bankName = $("stopBankName").value.trim();
    bizDB.company.accountNumber = $("stopAccountNumber").value.trim();
    bizDB.company.accountName = $("stopAccountName").value.trim();
    bizDB.company.website = $("stopWebsite").value.trim();
    saveBizDB();
    showToast("Bank details saved \u2014 they print on the stop letter.");
  });
  $("stopGenerateBtn").addEventListener("click", () => {
    if (!requirePerm("cheques", "generate stop letters")) return;
    const docs = bizDB.cheques.filter(c => chqStopSelected.has(c.id));
    if (!docs.length) { showToast("Select at least one stopped cheque to include in the letter."); return; }
    const co = bizDB.company || {};
    co.bankName = $("stopBankName").value.trim();
    co.accountNumber = $("stopAccountNumber").value.trim();
    co.accountName = $("stopAccountName").value.trim();
    co.website = $("stopWebsite").value.trim();
    bizDB.company = co;
    saveBizDB();
    const dateStr = todayStr(0).split("-").reverse().join("/");
    const dmy = (iso) => (iso || "").split("-").reverse().join("/");
    $("letterCompanyEl").textContent = co.name || "Your Company";
    const letterLogoEl = $("letterLogoEl");
    if (letterLogoEl) {
      if (co.logo) { letterLogoEl.src = co.logo; letterLogoEl.hidden = false; }
      else { letterLogoEl.removeAttribute("src"); letterLogoEl.hidden = true; }
    }
    const metaBits = [co.address, [co.phone ? "Tel: " + co.phone : "", co.email ? "E-mail: " + co.email : "", co.website ? "Web: " + co.website : ""].filter(Boolean).join("  \u00b7  ")].filter(Boolean);
    $("letterMetaEl").textContent = metaBits.join("\n");
    $("letterDateEl").textContent = "Date: " + dateStr;
    $("letterBankEl").textContent = "Manager\n" + (co.bankName || "\u2014");
    $("letterFromEl").textContent = "From,\n" + (co.name || "Your Company") + "\n" + (co.address || "");
    $("letterAcctEl").textContent = "Account Number: " + (co.accountNumber || "\u2014");
    $("letterAcctNameEl").textContent = "Account Name: " + (co.accountName || "\u2014");
    const reason = ($("stopReasonInput").value || "").trim() || "the Goods Return Process";
    $("letterReasonEl").textContent = "due to " + reason + ":";
    const ul = $("letterListEl");
    ul.innerHTML = "";
    docs.forEach(c => {
      const li = el("li");
      li.appendChild(el("b", "", "Cheque No: " + c.number));
      li.appendChild(document.createTextNode("  \u00b7  Date: " + dmy(c.dueDate || c.date) + "  \u00b7  Amount: " + fmtMoney2(c.amount) + "/-"));
      ul.appendChild(li);
      const li2 = el("li", "payee", "Payee Name: " + (chqSupplierName(c) || "\u2014"));
      ul.appendChild(li2);
    });
    $("letterSignCoEl").textContent = co.name || "Your Company";
    $("printModalEl").classList.remove("jobMode");
    $("printModalEl").classList.add("letterMode");
    $("printModalEl").hidden = false;
    window.scrollTo({ top: 0 });
  });
  function resetSupForm() {
    editingSupplierId = null;
    $("supFormEl").reset();
    $("supFormTitleEl").textContent = "Add supplier";
    $("supSubmitBtn").textContent = "Add supplier";
    $("supCancelBtn").hidden = true;
  }
  $("supCancelBtn").addEventListener("click", resetSupForm);
  $("supFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("cheques", "manage suppliers")) return;
    const name = $("supName").value.trim();
    if (!name) { showToast("Please enter the supplier name."); return; }
    const dup = bizDB.suppliers.find(sp => sp.name.toLowerCase() === name.toLowerCase() && sp.id !== editingSupplierId);
    if (dup) { showToast("That supplier already exists."); return; }
    if (editingSupplierId) {
      const sp = bizDB.suppliers.find(x => x.id === editingSupplierId);
      if (sp) {
        const oldName = sp.name;
        sp.name = name;
        bizDB.cheques.forEach(c => { if (chqSupplierName(c) === oldName) { c.supplier = name; c.payer = name; } });
      }
      showToast("Supplier updated.");
    } else {
      ensureSupplier(name);
      showToast("Supplier added.");
    }
    saveBizDB();
    resetSupForm();
    renderAllBusiness();
  });
  function renderSuppliers() {
    const tbody = $("supTbodyEl");
    tbody.innerHTML = "";
    const dl = $("supplierNameList");
    if (dl) {
      dl.innerHTML = "";
      allSupplierNames().forEach(n => { const o = document.createElement("option"); o.value = n; dl.appendChild(o); });
    }
    const q = (($("supSearchInput") && $("supSearchInput").value) || "").trim().toLowerCase();
    const stats = new Map();
    bizDB.cheques.forEach(c => {
      const n = chqSupplierName(c);
      if (!n) return;
      if (!stats.has(n)) stats.set(n, { count: 0, total: 0, balance: 0 });
      const st = stats.get(n);
      st.count++;
      st.total += Number(c.amount) || 0;
      if (chqIsUnpaid(c)) st.balance += chqBalance(c);
    });
    const names = allSupplierNames().filter(n => !q || n.toLowerCase().includes(q));
    names.forEach(name => {
      const st = stats.get(name) || { count: 0, total: 0, balance: 0 };
      const sp = bizDB.suppliers.find(x => x.name === name);
      const tr = el("tr");
      tr.appendChild(el("td", "cellMain", name));
      tr.appendChild(el("td", "", String(st.count)));
      const cTot = el("td");
      cTot.appendChild(el("span", "", fmtMoney2(st.total)));
      tr.appendChild(cTot);
      const cBal = el("td");
      cBal.appendChild(el("span", "cellMain", fmtMoney2(st.balance)));
      tr.appendChild(cBal);
      const cAct = el("td");
      const holder = el("div", "rowActions");
      holder.appendChild(miniBtn("View cheques", "", () => { chqSupplierFilter = name; setChqTab("new"); renderAllBusiness(); }));
      holder.appendChild(miniBtn("Edit", "", () => {
        let target = sp;
        if (!target) { ensureSupplier(name); target = bizDB.suppliers.find(x => x.name === name); saveBizDB(); }
        if (!target) return;
        editingSupplierId = target.id;
        $("supName").value = target.name;
        $("supFormTitleEl").textContent = "Edit supplier";
        $("supSubmitBtn").textContent = "Update supplier";
        $("supCancelBtn").hidden = false;
        $("supName").focus();
      }));
      if (hasPerm("delete") && sp) holder.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        bizDB.suppliers = bizDB.suppliers.filter(x => x.id !== sp.id);
        if (editingSupplierId === sp.id) resetSupForm();
        saveBizDB();
        renderAllBusiness();
        showToast("Supplier removed (its cheques stay in the list).");
      }));
      cAct.appendChild(holder);
      tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("supEmptyEl").hidden = names.length > 0;
    $("supTableWrapEl").hidden = names.length === 0;
    $("supCountNoteEl").textContent = allSupplierNames().length + " supplier(s)";
  }
  function chqGroupDate(c) { return c.dueDate || c.date || ""; }
  function chqDetailTier(c) { return chqIsUnpaid(c) ? 0 : (c.status === "Cleared" ? 2 : 1); }
  function markChqPaid(c) {
    c.status = "Cleared";
    c.paidAmount = Number(c.amount) || 0;
    touchChq(c);
    saveBizDB();
    renderAllBusiness();
    showToast("Cheque #" + c.number + " marked as Paid" + (chqStatusTab !== "Cleared" ? " \u2014 moved to the Cleared tab." : "."));
  }
  function renderChqDetails() {
    const tbody = $("chqDetailsTbodyEl");
    if (!tbody) return;
    tbody.innerHTML = "";
    let docs = chqApplyFilters(bizDB.cheques);
    docs = docs.filter(c => (c.status || "Pending") === chqStatusTab);
    const topQ = searchQueryFor("cheques");
    if (topQ) docs = docs.filter(c => (c.number || "").toLowerCase().includes(topQ) || chqSupplierName(c).toLowerCase().includes(topQ) || (c.bank || "").toLowerCase().includes(topQ));
    // Pending/unpaid first (nearest date at top, later dates below), then Stopped/Bounced, cleared cheques at the very bottom.
    docs = docs.slice().sort((a, b) => (chqDetailTier(a) - chqDetailTier(b)) || chqGroupDate(a).localeCompare(chqGroupDate(b)) || String(a.number || "").localeCompare(String(b.number || ""), undefined, { numeric: true }));
    chqDetailsShown = docs.map(c => c.id);
    const valid = new Set(chqDetailsShown);
    Array.from(chqDetailSelected).forEach(id => { if (!valid.has(id)) chqDetailSelected.delete(id); });
    const groups = new Map();
    docs.forEach(c => {
      const k = chqDetailTier(c) + "|" + (chqGroupDate(c) || "No date");
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(c);
    });
    groups.forEach((list, key) => {
      const day = key.slice(2);
      const gtr = el("tr", "chqGroupRow");
      const gCheckTd = el("td");
      const gcb = document.createElement("input");
      gcb.type = "checkbox";
      gcb.className = "chqGroupCheck";
      gcb.dataset.day = day;
      gcb.dataset.tier = key.slice(0, 1);
      const isTier0 = key.slice(0, 1) === "0";
      const dueTag = isTier0 && day === todayStr(0) ? "Today" : (isTier0 && day === todayStr(1) ? "Tomorrow" : "");
      if (dueTag === "Today") gtr.classList.add("chqGroupTodayRow");
      if (dueTag === "Tomorrow") gtr.classList.add("chqGroupTomorrowRow");
      const selCount = list.filter(c => chqDetailSelected.has(c.id)).length;
      gcb.checked = list.length > 0 && selCount === list.length;
      gcb.indeterminate = selCount > 0 && selCount < list.length;
      gCheckTd.appendChild(gcb);
      const dObj = new Date(day + "T12:00:00");
      const dayLabel = (isNaN(dObj.getTime()) ? day : (day + " " + dObj.toLocaleDateString("en-US", { weekday: "long" }))) + (dueTag ? " \u00b7 " + dueTag : "");
      const dateTd = el("td", "", dayLabel);
      dateTd.colSpan = 2;
      const balSum = list.reduce((acc, c) => acc + (chqIsUnpaid(c) ? chqBalance(c) : 0), 0);
      const subTd = el("td", "", list.length + " cheque(s) \u00b7 Balance " + fmtMoney2(balSum));
      subTd.colSpan = 6;
      subTd.style.textAlign = "right";
      subTd.style.fontWeight = "600";
      subTd.style.color = "#5b6478";
      subTd.style.fontSize = "12.5px";
      gtr.appendChild(gCheckTd); gtr.appendChild(dateTd); gtr.appendChild(subTd);
      tbody.appendChild(gtr);
      list.forEach(c => {
        const dueCls = chqIsUnpaid(c) ? (chqGroupDate(c) === todayStr(0) ? "chqDueTodayRow" : (chqGroupDate(c) === todayStr(1) ? "chqDueTomorrowRow" : "")) : "";
        const tr = el("tr", ((c.status === "Hold" ? "chqHoldRow" : (c.status === "Stopped" ? "chqStoppedRowItem" : "")) + (dueCls ? " " + dueCls : "")).trim());
        const cbTd = el("td");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "chqDetailCheck";
        cb.value = c.id;
        cb.checked = chqDetailSelected.has(c.id);
        cbTd.appendChild(cb);
        tr.appendChild(cbTd);
        const cNum = el("td");
        cNum.appendChild(el("span", "cellMain", c.number));
        if (c.replacedBy) cNum.appendChild(el("div", "cellSub", "Replaced by " + c.replacedBy));
        tr.appendChild(cNum);
        const cSup = el("td", "", chqSupplierName(c) || "\u2014");
        cSup.title = chqSupplierName(c) || "";
        tr.appendChild(cSup);
        const cBank = el("td", "", c.bank || "\u2014");
        cBank.title = c.bank || "";
        tr.appendChild(cBank);
        const cAmt = el("td", "chqDetailsNum");
        cAmt.appendChild(el("span", "cellMain", fmtMoney2(c.amount).replace(/^Rs\. /, "")));
        tr.appendChild(cAmt);
        const paidVal = chqPaid(c);
        const cPaid = el("td", "chqDetailsNum", paidVal > 0 ? fmtMoney2(paidVal).replace(/^Rs\. /, "") : "\u2013");
        tr.appendChild(cPaid);
        const cBal = el("td", "chqDetailsNum");
        cBal.appendChild(el("span", "cellMain", fmtMoney2(chqBalance(c)).replace(/^Rs\. /, "")));
        tr.appendChild(cBal);
        const cStatus = el("td");
        cStatus.appendChild(statusSelect(c.status, CHQ_STATUSES, (val) => {
          c.status = val;
          touchChq(c);
          saveBizDB();
          renderAllBusiness();
          showToast("Cheque #" + c.number + " \u2192 " + val + (val !== chqStatusTab ? " \u2014 moved to the " + val + " tab." : "."));
        }));
        tr.appendChild(cStatus);
        const cAct = el("td");
        const holder = el("div", "rowActions");
        if (c.status === "Stopped") {
          holder.appendChild(miniBtn("Letter", "", () => {
            chqStopSelected.add(c.id);
            setChqTab("stop");
            renderAllBusiness();
            showToast("Cheque #" + c.number + " added to the stop letter list.");
          }));
        } else if (c.status !== "Cleared") {
          holder.appendChild(miniBtn("Pay", "miniBtnPrimary", () => markChqPaid(c)));
        }
        holder.appendChild(miniBtn("Edit", "", () => editCheque(c.id)));
        if (hasPerm("delete")) holder.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
          bizDB.cheques = bizDB.cheques.filter(x => x.id !== c.id);
          chqDetailSelected.delete(c.id);
          chqStopSelected.delete(c.id);
          saveBizDB();
          renderAllBusiness();
          showToast("Cheque removed.");
        }));
        cAct.appendChild(holder);
        tr.appendChild(cAct);
        tbody.appendChild(tr);
      });
    });
    $("chqDetailsEmptyEl").hidden = docs.length > 0;
    $("chqDetailsWrapEl").hidden = docs.length === 0;
    $("chqDetailsEmptyEl").textContent = "No " + chqStatusTab.toLowerCase() + " cheques match the current filter.";
    $("chqDetailsNoteEl").textContent = docs.length ? ((chqStatusTab === "Pending" ? "Pending cheques, nearest date first" : chqStatusTab + " cheques, grouped by date") + " \u2014 showing " + docs.length + " cheque(s). Change a status dropdown and the cheque moves to that status tab automatically.") : ("No " + chqStatusTab.toLowerCase() + " cheques" + (chqStatusTab === "Pending" ? " \u2014 new pending cheques appear here." : " yet."));
    const all = $("chqSelectAllInput");
    if (all) {
      const sel = docs.filter(c => chqDetailSelected.has(c.id)).length;
      all.checked = docs.length > 0 && sel === docs.length;
      all.indeterminate = sel > 0 && sel < docs.length;
    }
  }
  $("chqDetailsTbodyEl").addEventListener("change", (e) => {
    const t = e.target;
    if (!t || !t.classList) return;
    if (t.classList.contains("chqDetailCheck")) {
      if (t.checked) chqDetailSelected.add(t.value); else chqDetailSelected.delete(t.value);
      renderChqDetails();
    }
    if (t.classList.contains("chqGroupCheck")) {
      const day = t.dataset.day;
      bizDB.cheques.filter(c => chqDetailsShown.indexOf(c.id) >= 0 && (chqGroupDate(c) || "No date") === day && String(chqDetailTier(c)) === t.dataset.tier).forEach(c => {
        if (t.checked) chqDetailSelected.add(c.id); else chqDetailSelected.delete(c.id);
      });
      renderChqDetails();
    }
  });
  $("chqSelectAllInput").addEventListener("change", (e) => {
    const t = e.target;
    chqDetailsShown.forEach(id => { if (t.checked) chqDetailSelected.add(id); else chqDetailSelected.delete(id); });
    renderChqDetails();
  });
  $("chqMarkPaidBtn").addEventListener("click", () => {
    if (!requirePerm("cheques", "mark cheques as paid")) return;
    const targets = bizDB.cheques.filter(c => chqDetailSelected.has(c.id) && chqIsUnpaid(c));
    if (!targets.length) { showToast("Select at least one pending cheque to mark as Paid."); return; }
    targets.forEach(c => { c.status = "Cleared"; c.paidAmount = Number(c.amount) || 0; touchChq(c); });
    targets.forEach(c => chqDetailSelected.delete(c.id));
    saveBizDB();
    renderAllBusiness();
    showToast("Marked " + targets.length + " cheque(s) as Paid" + (chqStatusTab !== "Cleared" ? " \u2014 they moved to the Cleared tab." : "."));
  });
  $("chqFilterMonth").addEventListener("change", (e) => {
    if (e.target.value) { $("chqFilterFrom").value = ""; $("chqFilterTo").value = ""; }
  });
  ["chqFilterFrom", "chqFilterTo"].forEach(id => {
    $(id).addEventListener("change", (e) => { if (e.target.value) $("chqFilterMonth").value = ""; });
  });
  function renderCheques() {
    renderChqSupplierOptions();
    renderChequeDashboard();
    renderChqDetails();
    renderChqNewList();
    renderChqRecent();
    renderChqStopList();
    renderSuppliers();
    const stoppedCount = bizDB.cheques.filter(c => c.status === "Stopped").length;
    const recentCount = bizDB.cheques.filter(c => (c.updatedAt || c.createdAt || 0) >= Date.now() - 7 * 86400000).length;
    $("chqStopCountEl").textContent = stoppedCount;
    $("chqStopCountEl").hidden = stoppedCount === 0;
    $("chqRecentCountEl").textContent = recentCount;
    $("chqRecentCountEl").hidden = recentCount === 0;
    $("chqSupplierCountEl").textContent = bizDB.suppliers.length;
    $("chqSupplierCountEl").hidden = !bizDB.suppliers.length;
    CHQ_STATUSES.forEach(st => { const cntEl = $("chqStatusCount" + st + "El"); if (cntEl) cntEl.textContent = bizDB.cheques.filter(c => (c.status || "Pending") === st).length; });
    document.querySelectorAll("[data-chq-status-tab]").forEach(btn => { const on = btn.dataset.chqStatusTab === chqStatusTab; btn.classList.toggle("active", on); btn.setAttribute("aria-selected", on ? "true" : "false"); });
    setChqTab(currentChqTab);
  }
  $("chqSearchInput").addEventListener("input", () => renderChqNewList());
  $("chqRecentSearch").addEventListener("input", () => renderChqRecent());
  $("chqRecentRange").addEventListener("change", () => renderChqRecent());
  $("supSearchInput").addEventListener("input", () => renderSuppliers());
  $("chqFilterApplyBtn").addEventListener("click", () => {
    chqFilters.month = $("chqFilterMonth").value || "";
    chqFilters.from = $("chqFilterFrom").value || "";
    chqFilters.to = $("chqFilterTo").value || "";
    chqFilters.supplier = $("chqFilterSupplier").value || "";
    chqFilters.no = $("chqFilterNo").value.trim() || "";
    renderAllBusiness();
    showToast("Filter applied.");
  });
  $("chqFilterClearBtn").addEventListener("click", () => {
    $("chqFilterMonth").value = ""; $("chqFilterFrom").value = ""; $("chqFilterTo").value = "";
    $("chqFilterSupplier").value = ""; $("chqFilterNo").value = "";
    chqFilters.month = ""; chqFilters.from = ""; chqFilters.to = ""; chqFilters.supplier = ""; chqFilters.no = "";
    renderAllBusiness();
    showToast("Filter cleared.");
  });
  $("chqExportBtn").addEventListener("click", () => {
    const rows = [["Cheque no", "Cheque date", "Due date", "Supplier", "Bank", "Amount", "Paid", "Balance", "Status", "Paid by", "Invoice", "Replaced by"]];
    chqApplyFilters(bizDB.cheques).slice().sort((a, b) => String(a.dueDate || "").localeCompare(String(b.dueDate || ""))).forEach(c => {
      rows.push([c.number || "", c.date || "", c.dueDate || "", chqSupplierName(c), c.bank || "", Number(c.amount) || 0, chqPaid(c), chqBalance(c), c.status || "", c.payType || "Cheque", c.invoiceNo || "", c.replacedBy || ""]);
    });
    const csv = rows.map(r => r.map(v => "\"" + String(v).replace(/"/g, "\"\"") + "\"").join(",")).join("\n");
    const aEl = document.createElement("a");
    aEl.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    aEl.download = "cheques.csv";
    aEl.click();
    setTimeout(() => URL.revokeObjectURL(aEl.href), 2000);
    showToast("Exported " + (rows.length - 1) + " cheque(s) to CSV.");
  });
  function chqPick(obj, keys) {
    for (let i = 0; i < keys.length; i++) {
      const v = obj[keys[i]];
      if (v !== undefined && v !== null && v !== "") return v;
    }
    return undefined;
  }
  function chqParseAmount(v) {
    if (typeof v === "number") return v;
    if (v == null) return 0;
    const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ""));
    return isNaN(n) ? 0 : n;
  }
  function chqParseDate(v) {
    if (!v) return "";
    const str = String(v).trim();
    let m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + "-" + m[2] + "-" + m[3];
    m = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (m) {
      const pad = (x) => String(x).padStart(2, "0");
      return m[3] + "-" + pad(m[2]) + "-" + pad(m[1]);
    }
    const d = new Date(str);
    if (!isNaN(d.getTime())) return toISODate(d);
    return "";
  }
  function chqNormStatus(raw) {
    const t = String(raw || "").toLowerCase();
    if (t.includes("stop")) return "Stopped";
    if (t.includes("hold")) return "Hold";
    if (t.includes("bounce") || t.includes("dishon") || t.includes("return")) return "Bounced";
    if (t.includes("clear") || t.includes("paid") || t.includes("realis") || t.includes("realiz") || t.includes("deposit")) return "Cleared";
    return "Pending";
  }
  function findChequeArray(data) {
    if (Array.isArray(data)) return data;
    if (data && typeof data === "object") {
      const keys = ["cheques", "cheque", "data", "records", "items"];
      for (let i = 0; i < keys.length; i++) { if (Array.isArray(data[keys[i]])) return data[keys[i]]; }
      if (data.bizDB) { const inner = findChequeArray(data.bizDB); if (inner) return inner; }
      const vals = Object.values(data);
      for (let i = 0; i < vals.length; i++) {
        if (Array.isArray(vals[i]) && vals[i].length && vals[i][0] && typeof vals[i][0] === "object") return vals[i];
      }
    }
    return null;
  }
  function findSupplierArray(data) {
    if (Array.isArray(data)) return data;
    if (data && typeof data === "object") {
      const keys = ["suppliers", "supplier"];
      for (let i = 0; i < keys.length; i++) { if (Array.isArray(data[keys[i]])) return data[keys[i]]; }
      if (data.bizDB) { const inner = findSupplierArray(data.bizDB); if (inner) return inner; }
    }
    return null;
  }
  $("chqImportInput").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!requirePerm("cheques", "import cheques")) return;
    let parsed = null;
    try { parsed = JSON.parse(await file.text()); } catch (err) { showToast("That file is not valid JSON."); return; }
    const arr = findChequeArray(parsed);
    const resultEl = $("chqImportResultEl");
    if (!arr) { resultEl.textContent = "No cheque list found in that file. Expected a JSON array, or an object with a cheques list."; return; }
    const existing = new Set(bizDB.cheques.map(c => String(c.number || "").toLowerCase() + "|" + chqSupplierName(c).toLowerCase()));
    let added = 0, skipped = 0;
    arr.forEach((r, idx) => {
      if (!r || typeof r !== "object") { skipped++; return; }
      const number = String(chqPick(r, ["number", "chequeNo", "cheque_no", "chequeNumber", "cheque_number", "chequeno", "chqNo", "chq_no", "no", "cheque"]) || "").trim();
      const amount = chqParseAmount(chqPick(r, ["amount", "Amount", "total", "value", "chequeAmount"]));
      if (!number || !(amount > 0)) { skipped++; return; }
      const supplier = String(chqPick(r, ["supplier", "Supplier", "payee", "payer", "name", "party", "company"]) || "").trim();
      const key = number.toLowerCase() + "|" + supplier.toLowerCase();
      if (existing.has(key)) { skipped++; return; }
      existing.add(key);
      const typeRaw = String(chqPick(r, ["paymentType", "payType", "paymentMethod", "type", "method", "paidVia"]) || "");
      const payType = typeRaw.toLowerCase().includes("cash") ? "Cash" : "Cheque";
      let paid = chqParseAmount(chqPick(r, ["paid", "paidAmount", "paid_amount", "amountPaid"]));
      const balRaw = chqPick(r, ["balance", "balanceAmount", "outstanding"]);
      if (!paid && balRaw !== undefined) paid = Math.max(0, amount - chqParseAmount(balRaw));
      const status = chqNormStatus(chqPick(r, ["status", "state", "chequeStatus"]));
      const date = chqParseDate(chqPick(r, ["chequeDate", "cheque_date", "date", "Date", "payDate", "issueDate"])) || todayStr(0);
      const dueDate = chqParseDate(chqPick(r, ["dueDate", "due_date", "maturityDate", "clearDate", "valueDate"])) || date;
      const updRaw = chqPick(r, ["updatedAt", "lastUpdated", "modifiedAt", "updated_at"]);
      let upd = updRaw != null ? (isNaN(Number(updRaw)) ? new Date(updRaw).getTime() : Number(updRaw)) : NaN;
      if (isNaN(upd)) upd = Date.now();
      bizDB.cheques.push({
        id: "chq" + Date.now() + idx, number: number,
        bank: String(chqPick(r, ["bank", "bankName"]) || "").trim(),
        payer: supplier, supplier: supplier, amount: amount, paidAmount: paid, payType: payType,
        date: date, dueDate: dueDate,
        invoiceNo: String(chqPick(r, ["invoiceNo", "invoice", "invoice_no", "ref", "reference"]) || "").trim(),
        replacedBy: String(chqPick(r, ["replacedBy", "replaced_by", "replacementCheque", "replacedByNo"]) || "").trim(),
        status: status, createdAt: upd, updatedAt: upd
      });
      if (supplier) ensureSupplier(supplier);
      added++;
    });
    const supArr = findSupplierArray(parsed);
    if (supArr) supArr.forEach(sp => {
      const nm = typeof sp === "string" ? sp : String((sp && (sp.name || sp.supplier)) || "").trim();
      if (nm) ensureSupplier(nm);
    });
    saveBizDB();
    renderAllBusiness();
    setChqTab("dashboard");
    const msg = "Imported " + added + " cheque(s)" + (skipped ? (", skipped " + skipped + " duplicate/invalid") : "") + ".";
    resultEl.textContent = msg;
    showToast(msg);
  });
  // ---- job notes (warranty / repair / service) ----
  const JOB_TYPES = {
    warranty: { prefix: "WR", label: "Warranty" },
    repair: { prefix: "RP", label: "Repair" },
    service: { prefix: "SV", label: "Service" }
  };
  const JOB_STATUSES = ["Received", "In progress", "Completed", "Delivered"];
  const JOB_PRODUCT_OPTIONS = ["Laptop", "Ram", "SSD", "Charger", "Battery", "Other"];
  const JOB_SERVICE_OPTIONS = ["Chargeable", "Repair", "Service warranty", "Warranty"];
  const JOB_ACCESSORY_OPTIONS = ["Adapter", "Power cord", "Bag", "USB cable", "Laptop Box", "Other"];
  const JOB_WORK_OPTIONS = ["Diagnosis", "Repair", "Upgrade", "Other"];
  let currentJobTab = "warranty";
  let editingJobId = null;
  let jobSignatureData = "";
  let jobSigDrawing = false;

  function jobEsc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function jobTypeOf(w) { return (w && JOB_TYPES[w.type]) ? w.type : "warranty"; }
  function jobDatePart(w) { const s = String((w && w.dateTime) || ""); return s.length >= 10 ? s.slice(0, 10) : ""; }
  function migrateJobNotes(db) {
    if (!db || !Array.isArray(db.warranties)) return;
    db.jobSettings = Object.assign({ technicians: ["Sajadh", "Anoush", "Malik"], rules: "", supplierStatuses: ["Still at Laptopcare", "Handed over to supplier", "Still at supplier", "Received back from supplier", "Replaced by supplier", "Rejected by supplier"] }, db.jobSettings || {});
    if (!Array.isArray(db.jobSettings.technicians) || !db.jobSettings.technicians.length) db.jobSettings.technicians = ["Sajadh", "Anoush", "Malik"];
    db.seq = db.seq || {};
    ["WR", "RP", "SV"].forEach(p => { if (!(p in db.seq)) db.seq[p] = 0; });
    db.warranties.forEach(w => {
      if (!w || typeof w !== "object") return;
      if (!w.type) {
        w.type = "warranty";
        w.dateTime = w.dateTime || (w.purchaseDate ? String(w.purchaseDate).slice(0, 10) + "T09:00" : "2020-01-01T09:00");
        w.status = w.status || "Received";
        w.brandModel = w.brandModel || w.product || "";
        w.products = Array.isArray(w.products) && w.products.length ? w.products : ["Laptop"];
        w.serviceTypes = Array.isArray(w.serviceTypes) && w.serviceTypes.length ? w.serviceTypes : ["Warranty"];
        w.accessories = Array.isArray(w.accessories) ? w.accessories : [];
        w.workTypes = Array.isArray(w.workTypes) ? w.workTypes : [];
        w.technicians = Array.isArray(w.technicians) ? w.technicians : [];
      }
      const m = /^(WR|RP|SV)-(\d+)$/.exec(w.jobNo || "");
      if (m) db.seq[m[1]] = Math.max(Number(db.seq[m[1]]) || 0, parseInt(m[2], 10));
    });
  }
  function jobSuppliersList() {
    const set = new Set();
    (bizDB.suppliers || []).forEach(s => { if (s && s.name) set.add(s.name); });
    (bizDB.warranties || []).forEach(w => { if (w && w.supplier) set.add(w.supplier); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }
  const JOB_SUPPLIER_STATUS_DEFAULTS = ["Still at Laptopcare", "Handed over to supplier", "Still at supplier", "Received back from supplier", "Replaced by supplier", "Rejected by supplier"];
  function jobSupplierStatuses() {
    const js = (bizDB && bizDB.jobSettings) || {};
    const list = (Array.isArray(js.supplierStatuses) ? js.supplierStatuses : []).map(x => String(x).trim()).filter(Boolean);
    return list.length ? list : JOB_SUPPLIER_STATUS_DEFAULTS.slice();
  }
  function jobSupplierStatusOptions(current) {
    const list = jobSupplierStatuses();
    const cur = String(current || "").trim();
    if (cur && !list.includes(cur)) list.unshift(cur);
    return list;
  }
  function refreshJobSupplierFields(prefSupplier, prefStatus) {
    const supSel = $("jobSupplierSel");
    if (supSel) {
      const cur = prefSupplier !== undefined ? prefSupplier : supSel.value;
      supSel.innerHTML = "";
      const none = el("option", "", "— none —"); none.value = ""; supSel.appendChild(none);
      const names = jobSuppliersList();
      if (cur && !names.includes(cur)) names.unshift(cur);
      names.forEach(n => { const o = el("option", "", n); o.value = n; supSel.appendChild(o); });
      supSel.value = cur || "";
    }
    const stSel = $("jobSupplierStatusSel");
    if (stSel) {
      const cur = prefStatus !== undefined ? prefStatus : stSel.value;
      stSel.innerHTML = "";
      const none = el("option", "", "— none —"); none.value = ""; stSel.appendChild(none);
      jobSupplierStatusOptions(cur).forEach(n => { const o = el("option", "", n); o.value = n; stSel.appendChild(o); });
      stSel.value = cur || "";
    }
  }
  function buildJobChips(wrapId, options, selected) {
    const wrap = $(wrapId);
    if (!wrap) return;
    wrap.innerHTML = "";
    (options || []).forEach(opt => {
      const label = el("label", "permTickWrap");
      const cb = document.createElement("input");
      cb.type = "checkbox"; cb.value = opt; cb.className = "jobChip";
      cb.checked = (selected || []).includes(opt);
      label.appendChild(cb);
      label.appendChild(document.createTextNode(opt));
      wrap.appendChild(label);
    });
  }
  function jobCheckedValues(wrapId) {
    const wrap = $(wrapId);
    if (!wrap) return [];
    return Array.from(wrap.querySelectorAll("input.jobChip:checked")).map(cb => cb.value);
  }
  function setJobTab(type) {
    currentJobTab = JOB_TYPES[type] ? type : "warranty";
    document.querySelectorAll("[data-job-tab]").forEach(b => {
      const on = b.dataset.jobTab === currentJobTab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    $("jobTitleEl").textContent = JOB_TYPES[currentJobTab].label + " job notes";
    $("newJobBtn").textContent = "+ New " + JOB_TYPES[currentJobTab].label.toLowerCase() + " job note";
    $("supplierStatusCardEl").hidden = true;
    renderJobs();
  }
  document.querySelectorAll("[data-job-tab]").forEach(b => b.addEventListener("click", () => setJobTab(b.dataset.jobTab)));

  function renderJobs() {
    const tbody = $("jobTbodyEl");
    if (!tbody) return;
    migrateJobNotes(bizDB);
    const supSel = $("jobFilterSupplier");
    const prevSup = supSel.value;
    supSel.innerHTML = "";
    const allOpt = el("option", "", "All"); allOpt.value = ""; supSel.appendChild(allOpt);
    jobSuppliersList().forEach(name => { const o = el("option", "", name); o.value = name; supSel.appendChild(o); });
    supSel.value = prevSup || "";
    const fStatus = $("jobFilterStatus").value, fFrom = $("jobFilterFrom").value, fTo = $("jobFilterTo").value, fSup = supSel.value;
    const q = $("jobSearchInput").value.trim().toLowerCase();
    const docs = (bizDB.warranties || [])
      .filter(w => jobTypeOf(w) === currentJobTab)
      .filter(w => !fStatus || w.status === fStatus)
      .filter(w => !fFrom || jobDatePart(w) >= fFrom)
      .filter(w => !fTo || jobDatePart(w) <= fTo)
      .filter(w => !fSup || (w.supplier || "") === fSup)
      .filter(w => !q || [w.jobNo, w.customer, w.customerCode, w.mobile, w.whatsapp, w.serial, w.brandModel].join(" ").toLowerCase().includes(q))
      .sort((a, b) => String(b.dateTime || "").localeCompare(String(a.dateTime || "")) || ((b.createdAt || 0) - (a.createdAt || 0)));
    tbody.innerHTML = "";
    const suppliers = jobSuppliersList();
    docs.forEach(w => {
      const tr = el("tr");
      const cNo = el("td"); cNo.appendChild(el("span", "cellMain", w.jobNo || "—"));
      const dt = String(w.dateTime || "").replace("T", " ");
      const cDate = el("td");
      cDate.appendChild(el("div", "cellMain", dt.slice(0, 10) || "—"));
      if (dt.length > 10) cDate.appendChild(el("div", "cellSub", dt.slice(11, 16)));
      const cCust = el("td");
      cCust.appendChild(el("div", "cellMain", (w.customer || "—") + (w.customerCode ? " (" + w.customerCode + ")" : "")));
      if (w.mobile) cCust.appendChild(el("div", "cellSub", w.mobile));
      const cProd = el("td");
      cProd.appendChild(el("div", "cellMain", w.brandModel || w.product || "—"));
      if (w.serial) cProd.appendChild(el("div", "cellSub", w.serial));
      const cIssue = el("td", "", (w.issue || "—").slice(0, 120));
      const cSup = el("td");
      const supOptions = ["- supplier -"].concat((suppliers.includes(w.supplier || "") || !w.supplier) ? suppliers : [w.supplier].concat(suppliers));
      cSup.appendChild(statusSelect(w.supplier || "- supplier -", supOptions, (val) => {
        w.supplier = val === "- supplier -" ? "" : val;
        w.updatedAt = Date.now();
        saveBizDB();
        showToast("Hand-over updated for " + (w.jobNo || "job") + ".");
      }));
      const hoSel = statusSelect(w.supplierStatus || "- hand-over status -", ["- hand-over status -"].concat(jobSupplierStatusOptions(w.supplierStatus)), (val) => {
        w.supplierStatus = val === "- hand-over status -" ? "" : val;
        w.updatedAt = Date.now();
        saveBizDB();
        showToast("Supplier hand-over → " + (val === "- hand-over status -" ? "none" : val));
      });
      hoSel.style.marginTop = "6px";
      hoSel.title = "Supplier hand-over status";
      cSup.appendChild(hoSel);
      const cStat = el("td");
      cStat.appendChild(statusSelect(w.status || "Received", JOB_STATUSES, (val) => {
        w.status = val;
        w.updatedAt = Date.now();
        saveBizDB();
        showToast((w.jobNo || "Job") + " → " + val);
      }));
      const cAct = el("td");
      const actions = el("div", "rowActions");
      actions.appendChild(miniBtn("Print", "", () => openPrintJobNote(w)));
      actions.appendChild(miniBtn("Edit", "", () => openJobForm(w)));
      if (hasPerm("delete")) actions.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
        bizDB.warranties = bizDB.warranties.filter(x => x.id !== w.id);
        saveBizDB();
        renderJobs();
        showToast("Job note removed.");
      }));
      cAct.appendChild(actions);
      tr.appendChild(cNo); tr.appendChild(cDate); tr.appendChild(cCust); tr.appendChild(cProd); tr.appendChild(cIssue); tr.appendChild(cSup); tr.appendChild(cStat); tr.appendChild(cAct);
      tbody.appendChild(tr);
    });
    $("jobEmptyEl").hidden = docs.length > 0;
    $("jobTableCardEl").hidden = docs.length === 0;
    $("jobCountEl").textContent = docs.length ? ("Showing " + docs.length + " job note(s)") : "";
    refreshJobCustomerList();
  }
  ["jobFilterStatus", "jobFilterFrom", "jobFilterTo", "jobFilterSupplier"].forEach(id => $(id).addEventListener("change", renderJobs));
  $("jobSearchInput").addEventListener("input", renderJobs);

  function jobCustomerRecords() {
    const map = new Map();
    const add = (name, phone, email) => {
      const n = String(name || "").trim(); if (!n) return;
      const key = n.toLowerCase();
      if (!map.has(key)) map.set(key, { name: n, phone: phone || "", email: email || "" });
      else { const r = map.get(key); if (!r.phone && phone) r.phone = phone; if (!r.email && email) r.email = email; }
    };
    (bizDB.invoices || []).forEach(d => { if (d.customer) add(d.customer.name, d.customer.phone, ""); });
    (bizDB.warranties || []).forEach(w => add(w.customer, w.mobile, w.email));
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }
  function refreshJobCustomerList() {
    const dl = $("jobCustomerList");
    if (!dl) return;
    dl.innerHTML = "";
    jobCustomerRecords().forEach(c => {
      const o = el("option", "", c.phone || "");
      o.value = c.name;
      o.label = c.name + (c.phone ? " — " + c.phone : "");
      dl.appendChild(o);
    });
  }
  $("jobCustomerSearch").addEventListener("change", () => {
    const raw = $("jobCustomerSearch").value.trim();
    if (!raw) return;
    const records = jobCustomerRecords();
    const q = raw.toLowerCase();
    const rec = records.find(c => c.name.toLowerCase() === q) || records.find(c => c.name.toLowerCase().includes(q) || (c.phone || "").includes(raw));
    if (!rec) return;
    $("jobCustomerName").value = rec.name;
    if (rec.phone) { $("jobMobile").value = rec.phone; if (!$("jobWhatsApp").value) $("jobWhatsApp").value = rec.phone; }
    if (rec.email) $("jobEmail").value = rec.email;
  });
  $("jobNewCustomerBtn").addEventListener("click", () => {
    const n = jobCustomerRecords().length + 1;
    $("jobCustomerCode").value = "CUS-" + String(n).padStart(4, "0");
    $("jobCustomerName").value = ""; $("jobMobile").value = ""; $("jobWhatsApp").value = ""; $("jobEmail").value = "";
    $("jobCustomerName").focus();
  });
  $("jobClearCustomerBtn").addEventListener("click", () => {
    ["jobCustomerSearch", "jobCustomerCode", "jobCustomerName", "jobMobile", "jobWhatsApp", "jobEmail", "jobPurchaseDate", "jobInvoiceNo"].forEach(id => { $(id).value = ""; });
  });

  function jobSigClear() {
    jobSignatureData = "";
    const c = $("jobSignatureCanvas");
    if (!c) return;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
  }
  function jobSigLoad(dataUrl) {
    jobSigClear();
    if (!dataUrl) return;
    jobSignatureData = dataUrl;
    const c = $("jobSignatureCanvas");
    const ctx = c.getContext("2d");
    const img = new Image();
    img.onload = () => { ctx.drawImage(img, 0, 0, c.width, c.height); };
    img.src = dataUrl;
  }
  (function initJobSigPad() {
    const c = $("jobSignatureCanvas");
    if (!c) return;
    const ctx = c.getContext("2d");
    ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#26335c";
    const pos = (e) => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) }; };
    c.addEventListener("pointerdown", (e) => { jobSigDrawing = true; try { c.setPointerCapture(e.pointerId); } catch (err) {} const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 0.1, p.y + 0.1); ctx.stroke(); });
    c.addEventListener("pointermove", (e) => { if (!jobSigDrawing) return; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); });
    const end = () => { if (!jobSigDrawing) return; jobSigDrawing = false; try { jobSignatureData = c.toDataURL("image/png"); } catch (err) {} };
    c.addEventListener("pointerup", end);
    c.addEventListener("pointercancel", end);
  })();
  $("jobClearSignatureBtn").addEventListener("click", jobSigClear);

  function openJobForm(job) {
    editingJobId = job ? job.id : null;
    $("jobFormTitleEl").textContent = job ? ("Edit job note — " + (job.jobNo || "")) : ("New " + JOB_TYPES[currentJobTab].label.toLowerCase() + " job note");
    $("jobSubmitBtn").textContent = job ? "Save Changes" : "Save Job Note";
    $("jobTypeSel").value = job ? jobTypeOf(job) : currentJobTab;
    const now = new Date();
    const pad = n => String(n).padStart(2, "0");
    const localNow = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate()) + "T" + pad(now.getHours()) + ":" + pad(now.getMinutes());
    $("jobDateTime").value = job && job.dateTime ? String(job.dateTime).slice(0, 16) : localNow;
    $("jobNoInput").value = job ? (job.jobNo || "") : "";
    $("jobStatusSel").value = job && JOB_STATUSES.includes(job.status) ? job.status : "Received";
    $("jobCustomerSearch").value = "";
    $("jobCustomerCode").value = job ? (job.customerCode || "") : "";
    $("jobCustomerName").value = job ? (job.customer || "") : "";
    $("jobMobile").value = job ? (job.mobile || "") : "";
    $("jobWhatsApp").value = job ? (job.whatsapp || "") : "";
    $("jobEmail").value = job ? (job.email || "") : "";
    $("jobPurchaseDate").value = job ? (job.purchaseDate || "") : "";
    $("jobInvoiceNo").value = job ? (job.invoiceNo || "") : "";
    refreshJobSupplierFields(job ? (job.supplier || "") : "", job ? (job.supplierStatus || "") : "");
    buildJobChips("jobProductsWrap", JOB_PRODUCT_OPTIONS, job ? job.products : ["Laptop"]);
    $("jobOtherProduct").value = job ? (job.otherProduct || "") : "";
    $("jobBrandModel").value = job ? (job.brandModel || job.product || "") : "";
    $("jobItemRef").value = job ? (job.itemRef || "") : "";
    $("jobSerial").value = job ? (job.serial || "") : "";
    $("jobProductId").value = job ? (job.productId || "") : "";
    $("jobIssue").value = job ? (job.issue || "") : "";
    const defService = currentJobTab === "warranty" ? "Warranty" : currentJobTab === "repair" ? "Repair" : "Service warranty";
    buildJobChips("jobServiceTypesWrap", JOB_SERVICE_OPTIONS, job ? job.serviceTypes : [defService]);
    buildJobChips("jobAccessoriesWrap", JOB_ACCESSORY_OPTIONS, job ? job.accessories : []);
    $("jobOtherAccessories").value = job ? (job.otherAccessories || "") : "";
    buildJobChips("jobWorkTypesWrap", JOB_WORK_OPTIONS, job ? job.workTypes : []);
    $("jobOtherWorkType").value = job ? (job.otherWorkType || "") : "";
    const techs = (bizDB.jobSettings && bizDB.jobSettings.technicians && bizDB.jobSettings.technicians.length) ? bizDB.jobSettings.technicians : ["Sajadh", "Anoush", "Malik"];
    buildJobChips("jobTechniciansWrap", techs, job ? job.technicians : []);
    $("jobRemarks").value = job ? (job.remarks || "") : "";
    $("jobReceivedByName").value = job ? (job.receivedByName || "") : "";
    $("jobReceivedPerson").value = job ? (job.receivedPerson || "") : "";
    jobSigLoad(job ? (job.signature || "") : "");
    $("jobFormCardEl").hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => $("jobCustomerName").focus(), 120);
  }
  function closeJobForm() { $("jobFormCardEl").hidden = true; editingJobId = null; }
  $("newJobBtn").addEventListener("click", () => { if (!requirePerm("warranty", "add job notes")) return; openJobForm(null); });
  $("jobCancelBtn").addEventListener("click", closeJobForm);
  $("jobFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("warranty", "add job notes")) return;
    const customer = $("jobCustomerName").value.trim();
    if (!customer) { showToast("Please enter the customer name."); $("jobCustomerName").focus(); return; }
    const type = JOB_TYPES[$("jobTypeSel").value] ? $("jobTypeSel").value : currentJobTab;
    let jobNo = $("jobNoInput").value.trim().toUpperCase();
    const existing = editingJobId ? bizDB.warranties.find(x => x.id === editingJobId) : null;
    if (!jobNo) {
      if (existing && existing.jobNo) jobNo = existing.jobNo;
      else {
        bizDB.seq = bizDB.seq || {};
        const pfx = JOB_TYPES[type].prefix;
        bizDB.seq[pfx] = (Number(bizDB.seq[pfx]) || 0) + 1;
        jobNo = pfx + "-" + String(bizDB.seq[pfx]).padStart(5, "0");
      }
    } else {
      const m = /^(WR|RP|SV)-(\d+)$/.exec(jobNo);
      if (m) bizDB.seq[m[1]] = Math.max(Number(bizDB.seq[m[1]]) || 0, parseInt(m[2], 10));
    }
    const data = {
      type: type, jobNo: jobNo,
      dateTime: $("jobDateTime").value || new Date().toISOString().slice(0, 16),
      status: $("jobStatusSel").value || "Received",
      customerCode: $("jobCustomerCode").value.trim(),
      customer: customer,
      mobile: $("jobMobile").value.trim(),
      whatsapp: $("jobWhatsApp").value.trim(),
      email: $("jobEmail").value.trim(),
      purchaseDate: $("jobPurchaseDate").value || "",
      invoiceNo: $("jobInvoiceNo").value.trim(),
      supplier: $("jobSupplierSel") ? $("jobSupplierSel").value : "",
      supplierStatus: $("jobSupplierStatusSel") ? $("jobSupplierStatusSel").value : "",
      products: jobCheckedValues("jobProductsWrap"),
      otherProduct: $("jobOtherProduct").value.trim(),
      brandModel: $("jobBrandModel").value.trim(),
      itemRef: $("jobItemRef").value.trim(),
      serial: $("jobSerial").value.trim(),
      productId: $("jobProductId").value.trim(),
      issue: $("jobIssue").value.trim(),
      serviceTypes: jobCheckedValues("jobServiceTypesWrap"),
      accessories: jobCheckedValues("jobAccessoriesWrap"),
      otherAccessories: $("jobOtherAccessories").value.trim(),
      workTypes: jobCheckedValues("jobWorkTypesWrap"),
      otherWorkType: $("jobOtherWorkType").value.trim(),
      technicians: jobCheckedValues("jobTechniciansWrap"),
      remarks: $("jobRemarks").value.trim(),
      receivedByName: $("jobReceivedByName").value.trim(),
      signature: jobSignatureData || "",
      receivedPerson: $("jobReceivedPerson").value.trim(),
      updatedAt: Date.now()
    };
    if (existing) {
      Object.assign(existing, data);
      showToast("Job note " + jobNo + " updated.");
    } else {
      data.id = "war" + Date.now();
      data.createdAt = Date.now();
      bizDB.warranties.unshift(data);
      showToast("Job note " + jobNo + " created.");
    }
    saveBizDB();
    closeJobForm();
    if (currentJobTab !== type) setJobTab(type); else renderJobs();
  });

  $("supplierStatusesBtn").addEventListener("click", () => {
    const card = $("supplierStatusCardEl");
    const show = card.hidden;
    card.hidden = !show;
    if (!show) return;
    const map = new Map();
    const ensure = (name) => { if (!map.has(name)) map.set(name, { name: name, total: 0, Received: 0, "In progress": 0, Completed: 0, Delivered: 0 }); return map.get(name); };
    jobSuppliersList().forEach(ensure);
    (bizDB.warranties || []).filter(w => jobTypeOf(w) === currentJobTab).forEach(w => {
      const r = ensure(w.supplier || "— no supplier —");
      r.total++;
      if (r[w.status] !== undefined) r[w.status]++;
    });
    const tbody = $("supplierStatusTbodyEl");
    tbody.innerHTML = "";
    Array.from(map.values()).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)).forEach(r => {
      const tr = el("tr");
      tr.appendChild(el("td", "cellMain", r.name));
      tr.appendChild(el("td", "", String(r.total)));
      JOB_STATUSES.forEach(st => tr.appendChild(el("td", "", String(r[st] || 0))));
      tbody.appendChild(tr);
    });
    if (!map.size) { const tr = el("tr"); tr.appendChild(el("td", "", "No suppliers yet.")); tbody.appendChild(tr); }
    const hoEl = $("supplierHandOverCountsEl");
    if (hoEl) {
      const counts = new Map();
      jobSupplierStatuses().forEach(n => counts.set(n, 0));
      counts.set("— none —", 0);
      (bizDB.warranties || []).filter(w => jobTypeOf(w) === currentJobTab).forEach(w => {
        const key = (w.supplierStatus || "").trim() || "— none —";
        counts.set(key, (counts.get(key) || 0) + 1);
      });
      hoEl.innerHTML = "";
      const h = el("div", "cellMain", "Hand-over status counts (this tab)");
      h.style.marginBottom = "6px";
      hoEl.appendChild(h);
      const tbl = el("table", "bizTable");
      const thead = el("thead"); const hr = el("tr");
      hr.appendChild(el("th", "", "Hand-over status")); hr.appendChild(el("th", "", "Jobs"));
      thead.appendChild(hr); tbl.appendChild(thead);
      const tb2 = el("tbody");
      Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).forEach(pair => {
        const tr = el("tr");
        tr.appendChild(el("td", "", pair[0]));
        tr.appendChild(el("td", "", String(pair[1])));
        tb2.appendChild(tr);
      });
      tbl.appendChild(tb2);
      const wrap = el("div", "tableWrap"); wrap.appendChild(tbl); hoEl.appendChild(wrap);
    }
  });
  $("supplierStatusCloseBtn").addEventListener("click", () => { $("supplierStatusCardEl").hidden = true; });

  $("editSupplierStatusesBtn").addEventListener("click", () => {
    $("supplierStatusesEditInput").value = jobSupplierStatuses().join("\n");
    $("supplierStatusEditModalEl").hidden = false;
    setTimeout(() => $("supplierStatusesEditInput").focus(), 60);
  });
  function closeSupplierStatusEditor() { $("supplierStatusEditModalEl").hidden = true; }
  $("supplierStatusesCancelBtn").addEventListener("click", closeSupplierStatusEditor);
  $("supplierStatusEditModalEl").addEventListener("click", (e) => { if (e.target === $("supplierStatusEditModalEl")) closeSupplierStatusEditor(); });
  $("supplierStatusesSaveBtn").addEventListener("click", () => {
    if (!requirePerm("warranty", "edit supplier hand-over statuses")) return;
    const seen = new Set(); const list = [];
    $("supplierStatusesEditInput").value.split(/\r?\n/).map(x => x.trim()).filter(Boolean).forEach(x => { const k = x.toLowerCase(); if (!seen.has(k)) { seen.add(k); list.push(x); } });
    const finalList = list.length ? list : JOB_SUPPLIER_STATUS_DEFAULTS.slice();
    bizDB.jobSettings = Object.assign({ technicians: ["Sajadh", "Anoush", "Malik"], rules: "" }, bizDB.jobSettings || {});
    bizDB.jobSettings.supplierStatuses = finalList;
    saveBizDB();
    const setTa = $("jobSupplierStatusesInput"); if (setTa) setTa.value = finalList.join("\n");
    refreshJobSupplierFields();
    renderJobs();
    closeSupplierStatusEditor();
    showToast("Supplier hand-over statuses saved — they now appear on every job note.");
  });

  $("exportJobsBtn").addEventListener("click", () => {
    if (!requirePerm("warranty", "export job notes")) return;
    const rows = (bizDB.warranties || []).filter(w => jobTypeOf(w) === currentJobTab);
    const payload = { app: "business-job-notes", exportedAt: new Date().toISOString(), type: currentJobTab, jobNotes: rows };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = currentJobTab + "-job-notes.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 800);
    showToast("Exported " + rows.length + " " + currentJobTab + " job note(s).");
  });

  function mapImportedJob(raw, idx2) {
    const s = (v) => (v === undefined || v === null ? "" : String(v).trim());
    const arr = (v) => Array.isArray(v) ? v.map(x => String(x)) : (typeof v === "string" && v.trim() ? v.split(/[,\n]/).map(x => x.trim()).filter(Boolean) : []);
    let type = s(raw.type || raw.jobType || raw.kind).toLowerCase();
    if (!JOB_TYPES[type]) {
      const jn = s(raw.jobNo || raw.job_no || raw.number).toUpperCase();
      type = jn.startsWith("RP-") ? "repair" : jn.startsWith("SV-") ? "service" : (jn.startsWith("WR-") ? "warranty" : currentJobTab);
    }
    const statusRaw = s(raw.status).toLowerCase();
    const status = statusRaw.includes("progress") ? "In progress" : statusRaw.includes("complet") ? "Completed" : statusRaw.includes("deliv") ? "Delivered" : "Received";
    let dateTime = s(raw.dateTime || raw.date_time || raw.date);
    if (dateTime.length === 10) dateTime += "T09:00";
    const nowTs = Date.now();
    const brandModel = s(raw.brandModel || raw.productName || raw.model || (typeof raw.product === "string" ? raw.product : ""));
    return {
      id: s(raw.id) || ("war" + nowTs + "-" + idx2),
      type: type,
      jobNo: s(raw.jobNo || raw.job_no || raw.jobNumber || raw.number).toUpperCase(),
      dateTime: dateTime.slice(0, 16),
      status: status,
      customerCode: s(raw.customerCode || raw.code || raw.customer_code),
      customer: s(raw.customer || raw.customerName || raw.name),
      mobile: s(raw.mobile || raw.phone || raw.telephone),
      whatsapp: s(raw.whatsapp || raw.mobile || raw.phone),
      email: s(raw.email),
      purchaseDate: s(raw.purchaseDate || raw.purchasingDate).slice(0, 10),
      invoiceNo: s(raw.invoiceNo || raw.invoice || raw.invoiceNumber),
      products: arr(raw.products).length ? arr(raw.products) : (s(raw.productCategory) ? [s(raw.productCategory)] : []),
      otherProduct: s(raw.otherProduct),
      brandModel: brandModel,
      itemRef: s(raw.itemRef || raw.reference || raw.item),
      serial: s(raw.serial || raw.serialNo || raw.serialNumber),
      productId: s(raw.productId || raw.productID),
      issue: s(raw.issue || raw.issueReported || raw.problem),
      serviceTypes: arr(raw.serviceTypes || raw.serviceType),
      accessories: arr(raw.accessories || raw.accessoriesReceived),
      otherAccessories: s(raw.otherAccessories),
      workTypes: arr(raw.workTypes || raw.workType),
      otherWorkType: s(raw.otherWorkType),
      technicians: arr(raw.technicians || raw.technician || raw.handler),
      remarks: s(raw.remarks || raw.conditionNotes || raw.notes),
      receivedByName: s(raw.receivedByName || raw.receivedBy),
      signature: s(raw.signature),
      receivedPerson: s(raw.receivedPerson || raw.deliveredTo),
      supplier: s(raw.supplier || raw.supplierName),
      supplierStatus: s(raw.supplierStatus || raw.handOverStatus || raw.supplier_status || raw.hand_over_status || raw.supplierHandOver),
      product: s(raw.product),
      months: Number(raw.months) || 0,
      createdAt: Number(raw.createdAt) || nowTs,
      updatedAt: nowTs
    };
  }
  $("importJobsBtn").addEventListener("click", () => { if (!requirePerm("warranty", "import job notes")) return; $("importJobsInput").click(); });
  $("importJobsInput").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        let rows = null;
        if (Array.isArray(parsed)) rows = parsed;
        else if (parsed && Array.isArray(parsed.jobNotes)) rows = parsed.jobNotes;
        else if (parsed && Array.isArray(parsed.warranties)) rows = parsed.warranties;
        else if (parsed && parsed.bizDB && Array.isArray(parsed.bizDB.warranties)) rows = parsed.bizDB.warranties;
        if (!rows) { showToast("That file is not a job notes export."); return; }
        migrateJobNotes(bizDB);
        let added = 0, updated = 0;
        rows.forEach((raw, i2) => {
          if (!raw || typeof raw !== "object") return;
          const job = mapImportedJob(raw, i2);
          if (!job.customer && !job.brandModel && !job.jobNo) return;
          let existing = null;
          if (job.jobNo) existing = bizDB.warranties.find(x => x.jobNo === job.jobNo);
          if (!existing && job.id) existing = bizDB.warranties.find(x => x.id === job.id);
          if (existing) { Object.assign(existing, job, { id: existing.id }); updated++; }
          else { bizDB.warranties.unshift(job); added++; }
          const m = /^(WR|RP|SV)-(\d+)$/.exec(job.jobNo || "");
          if (m) bizDB.seq[m[1]] = Math.max(Number(bizDB.seq[m[1]]) || 0, parseInt(m[2], 10));
        });
        saveBizDB();
        renderJobs();
        showToast("Imported " + added + " new, updated " + updated + " job note(s).");
      } catch (err) { showToast("Could not read that file — please use a job notes JSON export."); }
    };
    reader.readAsText(file);
  });

  function jobCheckBoxes(options, selected, otherText, size) {
    const sel = selected || [];
    return options.map(o => {
      const on = sel.includes(o);
      const label = jobEsc(o) + (o === "Other" && otherText ? " — " + jobEsc(otherText) : "");
      return '<span style="display:inline-block;margin:2px 14px 2px 0;font-size:' + (size || 12.5) + 'px;">' + (on ? "☑" : "☐") + " " + label + "</span>";
    }).join("");
  }
  function jobFormatDefaults() {
    return { accent: "#f26522", font: "Inter", layout: "left", titleSize: 29, bodySize: 12.5, logoSize: 48, showLogo: false, showFooter: true, footerText: "", phoneText: "", sectionOrder: ["customer", "product", "remarks", "rules", "authorization", "delivery"], titleText: "", subtitleText: "", showTitle: true, showSubtitle: true, sectionTitles: { customer: "CUSTOMER PROFILE", product: "PRODUCT PROFILE", remarks: "REMARKS / CONDITION NOTES", rules: "RULES & REGULATIONS", authorization: "AUTHORIZATION", delivery: "DELIVERY ACKNOWLEDGEMENT" }, showSections: { customer: true, product: true, remarks: true, rules: true, authorization: true, delivery: true } };
  }
  function getJobFormat() {
    return Object.assign(jobFormatDefaults(), (bizDB && bizDB.jobFormat) || {});
  }
  function buildJobNoteHtml(job, fmtIn, opts) {
    const fmt = Object.assign(jobFormatDefaults(), fmtIn || {});
    const o = opts || {};
    const co = o.company || ((bizDB && bizDB.company) || {});
    const js2 = (bizDB && bizDB.jobSettings) || {};
    const j = job || {};
    const accent = fmt.accent || "#f26522";
    const phoneDisp = (fmt.phoneText || "").trim() || co.phone || "";
    const bodySize = Number(fmt.bodySize) || 12.5;
    const thSize = Math.max(9, bodySize - 2);
    const secSize = bodySize + 0.5;
    const smSize = Math.max(9.5, bodySize - 1);
    const metaSize = Math.max(10, bodySize - 0.5);
    const titleSize = Number(fmt.titleSize) || 29;
    const coName = co.name || "Your Company";
    const words = coName.trim().split(/\s+/);
    const coHtml = words.length > 1 ? jobEsc(words.slice(0, -1).join(" ")) + ' <span style="color:' + accent + ';">' + jobEsc(words[words.length - 1]) + "</span>" : jobEsc(coName);
    const custDisp = (j.customer || "") + (j.customerCode ? " (" + j.customerCode + ")" : "");
    const techs = (j.technicians || []).join(", ");
    const dtDisp = j.dateTime ? String(j.dateTime).replace("T", " ") : "";
    const rbName = (j.receivedByName || "").trim() || (j.technicians && j.technicians[0]) || "STAFF NAME";
    const rules = ((o.rules != null ? o.rules : js2.rules) || "").trim() || ("A hard disk or operating system failure may require formatting and cause data loss. Please back up important data and programs before handing over any device. " + coName.toUpperCase() + " WILL NOT BE RESPONSIBLE FOR LOSS OF DATA. Customers will be informed when repairs are complete and are being requested to collect items within 14 days. Items uncollected after 30 days may incur storage charges. The original collection and disposal conditions apply.");
    const th = 'style="border:1px solid #b9c2d6;background:#f2f5fa;font-weight:700;font-size:' + thSize + 'px;letter-spacing:.4px;padding:5px 8px;width:21%;text-transform:uppercase;"';
    const td = 'style="border:1px solid #b9c2d6;padding:5px 8px;font-size:' + bodySize + 'px;"';
    const sec = (keyName, defTitle) => {
      const rawTitles = fmt.sectionTitles || {};
      const raw = rawTitles[keyName];
      const t = (raw === undefined ? defTitle : String(raw)).trim();
      const head = t ? '<div style="background:#e9edf5;border-bottom:1.5px solid #8d99b4;padding:5px 10px;font-weight:900;font-size:' + secSize + 'px;letter-spacing:.5px;"><span style="display:inline-block;background:' + accent + ';color:#fff;padding:0 7px;margin-right:8px;">|</span>' + jobEsc(t) + "</div>" : "";
      return '<div style="border:1.5px solid #8d99b4;margin-top:14px;">' + head;
    };
    const sigImg = j.signature ? '<img src="' + j.signature + '" alt="" style="height:46px;max-width:280px;display:block;">' : (o.sampleSignature ? '<svg width="170" height="46" viewBox="0 0 170 46" style="display:block;"><path d="M6 36 C 24 8, 38 44, 54 20 S 88 6, 102 28 S 136 42, 152 16" fill="none" stroke="#2a3247" stroke-width="2.2" stroke-linecap="round"/></svg>' : '<div style="height:46px;"></div>');
    const isCenter = fmt.layout === "center";
    const logoHtml = (fmt.showLogo && co.logo) ? '<img src="' + co.logo + '" alt="" style="height:' + (Number(fmt.logoSize) || 48) + 'px;max-width:240px;object-fit:contain;display:block;margin-bottom:6px;' + (isCenter ? "margin-left:auto;margin-right:auto;" : "") + '">' : "";
    const headStyle = isCenter
      ? "display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;border-bottom:3px solid " + accent + ";padding-bottom:10px;"
      : "display:flex;justify-content:space-between;align-items:flex-start;gap:16px;border-bottom:3px solid " + accent + ";padding-bottom:10px;";
    const autoFooter = jobEsc(coName) + (co.address ? " | " + jobEsc(String(co.address).replace(/\n/g, ", ")) : "") + (phoneDisp ? " | " + jobEsc(phoneDisp) : "");
    const footerText = (fmt.footerText || "").trim() ? jobEsc(fmt.footerText.trim()) : autoFooter;
    const footerHtml = fmt.showFooter === false ? "" :
      '<div style="margin-top:auto;padding-top:18px;"><div style="background:' + accent + ';color:#fff;text-align:center;font-weight:800;font-size:12.5px;padding:9px 10px;">' + footerText + "</div></div>";
    const headHtml = '' +
      '<div style="' + headStyle + '">' +
        '<div>' + logoHtml + '<div style="font-size:' + titleSize + 'px;font-weight:900;letter-spacing:-.5px;line-height:1;">' + coHtml + "</div>" +
        '<div style="font-size:' + metaSize + 'px;line-height:1.55;color:#333;white-space:pre-line;margin-top:4px;">' + jobEsc(co.address || "") + (co.email ? "\nEmail: " + jobEsc(co.email) : "") + "</div></div>" +
        '<div style="text-align:' + (isCenter ? "center" : "right") + ';">' +
        (fmt.showTitle === false ? "" : '<div style="font-size:' + Math.max(16, titleSize - 4) + 'px;font-weight:900;letter-spacing:2px;">' + jobEsc((fmt.titleText || "").trim() || "JOB NOTE") + "</div>") +
        (fmt.showSubtitle === false ? "" : '<div style="font-size:9.5px;letter-spacing:2.5px;color:#555;">' + jobEsc((fmt.subtitleText || "").trim() || "SERVICE INTAKE / REPAIR RECORD") + "</div>") +
        (phoneDisp ? '<div style="color:' + accent + ';font-weight:800;font-size:14px;margin-top:5px;">Contact: ' + jobEsc(phoneDisp) + "</div>" : "") + "</div>" +
      "</div>";
    const parts = {};
    parts.customer =
      sec("customer", "CUSTOMER PROFILE") +
        '<table style="width:100%;border-collapse:collapse;"><tbody>' +
        "<tr><td " + th + ">Date / Time</td><td " + td + ">" + jobEsc(dtDisp) + "</td><td " + th + ">Job No</td><td " + td + ">" + jobEsc(j.jobNo || "") + "</td></tr>" +
        "<tr><td " + th + ">Customer</td><td " + td + ">" + jobEsc(custDisp) + "</td><td " + th + ">Mobile</td><td " + td + ">" + jobEsc(j.mobile || "") + "</td></tr>" +
        "<tr><td " + th + ">Email</td><td " + td + ">" + jobEsc(j.email || "") + "</td><td " + th + ">WhatsApp</td><td " + td + ">" + jobEsc(j.whatsapp || "") + "</td></tr>" +
        "<tr><td " + th + ">Purchasing Date</td><td " + td + ">" + jobEsc(j.purchaseDate || "") + "</td><td " + th + ">Invoice No</td><td " + td + ">" + jobEsc(j.invoiceNo || "") + "</td></tr>" +
        "<tr><td " + th + ">Technician / Handler</td><td " + td + ' colspan="3">' + jobEsc(techs) + "</td></tr>" +
        ((j.supplier || j.supplierStatus) ? ("<tr><td " + th + ">Supplier / Hand-over</td><td " + td + ' colspan="3">' + jobEsc([j.supplier || "", j.supplierStatus || ""].filter(Boolean).join(" — ")) + "</td></tr>") : "") +
        "</tbody></table></div>";
    parts.product =
      sec("product", "PRODUCT PROFILE") +
        '<div style="padding:8px 10px;border-bottom:1px solid #d4dae8;">' + jobCheckBoxes(JOB_PRODUCT_OPTIONS, j.products, j.otherProduct, bodySize) + "</div>" +
        '<table style="width:100%;border-collapse:collapse;"><tbody>' +
        "<tr><td " + th + ">Brand / Model</td><td " + td + ">" + jobEsc(j.brandModel || j.product || "") + "</td><td " + th + ">Item / Reference</td><td " + td + ">" + jobEsc(j.itemRef || "") + "</td></tr>" +
        "<tr><td " + th + ">Serial No.</td><td " + td + ">" + jobEsc(j.serial || "") + "</td><td " + th + ">Product ID</td><td " + td + ">" + jobEsc(j.productId || "") + "</td></tr>" +
        "</tbody></table>" +
        '<div style="border-top:1px solid #d4dae8;padding:8px 10px;"><div style="font-size:' + thSize + 'px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-bottom:4px;">Issue Reported</div><div style="color:#c81e1e;font-size:' + (bodySize + 0.5) + 'px;min-height:38px;white-space:pre-line;">' + jobEsc(j.issue || "") + "</div></div>" +
        '<div style="border-top:1px solid #d4dae8;padding:8px 10px;">' +
          '<div><span style="font-size:' + thSize + 'px;font-weight:700;letter-spacing:.4px;">SERVICE TYPE</span><div style="margin-top:2px;">' + jobCheckBoxes(JOB_SERVICE_OPTIONS, j.serviceTypes, "", bodySize) + "</div></div>" +
          '<div style="margin-top:6px;"><span style="font-size:' + thSize + 'px;font-weight:700;letter-spacing:.4px;">ACCESSORIES</span><div style="margin-top:2px;">' + jobCheckBoxes(JOB_ACCESSORY_OPTIONS, j.accessories, j.otherAccessories, bodySize) + "</div></div>" +
          '<div style="margin-top:6px;"><span style="font-size:' + thSize + 'px;font-weight:700;letter-spacing:.4px;">WORK TYPE</span><div style="margin-top:2px;">' + jobCheckBoxes(JOB_WORK_OPTIONS, j.workTypes, j.otherWorkType, bodySize) + "</div></div>" +
        "</div></div>";
    parts.remarks =
      sec("remarks", "REMARKS / CONDITION NOTES") +
        '<div style="padding:9px 10px;font-size:' + bodySize + 'px;min-height:44px;white-space:pre-line;">' + jobEsc(j.remarks || "") + "</div></div>";
    parts.rules =
      sec("rules", "RULES & REGULATIONS") +
        '<div style="padding:9px 10px;font-size:' + smSize + 'px;line-height:1.55;"><b>' + jobEsc(rules) + "</b></div></div>";
    parts.authorization =
      sec("authorization", "AUTHORIZATION") +
        '<div style="display:flex;gap:18px;padding:12px 10px 8px;align-items:flex-end;">' +
          '<div style="flex:1;font-size:' + smSize + 'px;color:#444;">I agree to the conditions stated above and authorize inspection / repair.</div>' +
          '<div style="width:250px;text-align:center;">' + sigImg + '<div style="border-top:1.5px solid #333;padding-top:4px;font-size:10px;letter-spacing:.6px;font-weight:700;">RECEIVED BY (' + jobEsc(rbName.toUpperCase()) + ")</div></div>" +
          '<div style="width:220px;text-align:center;"><div style="height:46px;"></div><div style="border-top:1.5px solid #333;padding-top:4px;font-size:10px;letter-spacing:.6px;font-weight:700;">CUSTOMER SIGNATURE</div></div>' +
        "</div></div>";
    parts.delivery =
      sec("delivery", "DELIVERY ACKNOWLEDGEMENT") +
        '<div style="padding:9px 10px;"><div style="font-size:' + smSize + 'px;color:#444;">I received the above item(s) in good condition.</div>' +
        '<div style="display:flex;gap:18px;margin-top:26px;align-items:flex-end;">' +
          '<div style="flex:1;"><div style="font-size:13px;font-weight:700;">RECEIVED BY: ' + jobEsc(j.receivedPerson || "") + '</div><div style="border-top:1.5px solid #333;margin-top:22px;padding-top:3px;font-size:9.5px;letter-spacing:.6px;font-weight:700;text-align:center;">RECEIVED PERSON SIGNATURE</div></div>' +
          '<div style="width:180px;"><div style="border-top:1.5px solid #333;padding-top:3px;font-size:9.5px;letter-spacing:.6px;font-weight:700;text-align:center;">DATE</div></div>' +
        "</div></div></div>";
    JOB_SECTION_DEFS.forEach(d => { if (fmt.showSections && fmt.showSections[d.key] === false) parts[d.key] = ""; });
    const jobSectionOrder = normalizeSectionOrder(fmt.sectionOrder, JOB_SECTION_DEFS);
    return headHtml + jobSectionOrder.map(k => parts[k] || "").join("") + footerHtml;
  }
  function sampleJobNote(techName) {
    return {
      dateTime: "2026-01-15 10:30", jobNo: "WR-00001",
      customer: "Sample Customer", customerCode: "CUS-00001",
      mobile: "077 123 4567", email: "customer@example.com", whatsapp: "077 123 4567",
      purchaseDate: "2025-06-10", invoiceNo: "INV-1001",
      technicians: [techName || "Sajadh"],
      products: ["Laptop"], otherProduct: "",
      brandModel: "Sample Brand · Model X", itemRef: "LAP-001", serial: "SN12345678", productId: "PRD-001",
      issue: "Device does not power on.\nPlease check the battery and motherboard.",
      serviceTypes: ["Repair"], accessories: ["Adapter", "Power cord"], otherAccessories: "",
      workTypes: ["Diagnosis"], otherWorkType: "",
      remarks: "Minor scratch on the lid. Charger handed over with the device.",
      receivedByName: "", receivedPerson: ""
    };
  }
  function openPrintJobNote(job) {
    if (!requirePerm("warranty", "print job notes")) return;
    migrateJobNotes(bizDB);
    const co = (bizDB && bizDB.company) || {};
    sysShowPreview(sysJobDoc(job || {}, getJobFormat(), co, true), sysJobDoc(job || {}, getJobFormat(), co, false));
  }
  $("printBlankJobBtn").addEventListener("click", () => openPrintJobNote(null));

  // ---- team users & permissions ----
  let editingUserId = null;

  function buildPermTicks() {
    const wrap = $("permTicksEl");
    if (!wrap || wrap.childNodes.length) return;
    PERMISSIONS.forEach(p => {
      const label = el("label", "permTickWrap");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "permTick";
      cb.value = p.id;
      label.appendChild(cb);
      label.appendChild(document.createTextNode(p.label));
      wrap.appendChild(label);
    });
  }
  function getTickedPerms() {
    return Array.from(document.querySelectorAll(".permTick:checked")).map(cb => cb.value);
  }
  function setTickedPerms(ids) {
    document.querySelectorAll(".permTick").forEach(cb => {
      cb.checked = (ids || []).includes(cb.value);
    });
  }
  function updatePermTicksState() {
    const isAdmin = $("teamUserRole").value === "admin";
    document.querySelectorAll(".permTickWrap").forEach(w => w.classList.toggle("disabledTicks", isAdmin));
    document.querySelectorAll(".permTick").forEach(cb => { cb.disabled = isAdmin; });
    if (isAdmin) setTickedPerms(ALL_PERM_IDS);
  }
  $("presetAllBtn").addEventListener("click", () => setTickedPerms(ALL_PERM_IDS));
  $("presetNoneBtn").addEventListener("click", () => setTickedPerms([]));
  $("presetSalesBtn").addEventListener("click", () => setTickedPerms(["invoices", "quotations", "cheques", "warranty"]));
  $("presetWarehouseBtn").addEventListener("click", () => setTickedPerms(["stock", "grn", "warranty"]));
  $("teamUserRole").addEventListener("change", updatePermTicksState);
  buildPermTicks();

  function resetUserForm() {
    editingUserId = null;
    $("userFormTitleEl").textContent = "Add team user";
    $("userSubmitBtn").textContent = "Create User";
    $("userCancelEditBtn").hidden = true;
    $("teamUserPasswordLabel").textContent = "Password *";
    $("teamUserPassword").value = "";
    $("teamUserName").value = "";
    $("teamUserEmail").value = "";
    $("teamUserUsername").value = "";
    $("teamUserRole").value = "user";
    $("teamUserRole").disabled = false;
    $("teamUserActive").checked = true;
    setTickedPerms(["invoices", "quotations"]);
    updatePermTicksState();
  }
  $("userCancelEditBtn").addEventListener("click", resetUserForm);

  $("userFormEl").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!requirePerm("users", "manage team users")) return;
    const name = $("teamUserName").value.trim();
    const email = $("teamUserEmail").value.trim().toLowerCase();
    const username = $("teamUserUsername").value.trim().toLowerCase();
    const password = $("teamUserPassword").value;
    const roleSel = $("teamUserRole").value;
    if (name.length < 2) { showToast("Please enter the user's full name."); $("teamUserName").focus(); return; }
    if (!emailOk(email)) { showToast("Please enter a valid email address. Email is required."); $("teamUserEmail").focus(); return; }
    if (!editingUserId && !USERNAME_RE.test(username)) { showToast("Username is required (3-30 characters: letters, numbers, . _ -). They will log in with this username."); $("teamUserUsername").focus(); return; }
    if (username && !USERNAME_RE.test(username)) { showToast("Username must be 3-30 characters: letters, numbers, . _ - ."); $("teamUserUsername").focus(); return; }
    if (serverMode) {
      if (!currentUser || currentUser.role !== "owner") { showToast("Only the Master (Owner) can manage accounts."); return; }
      const cache = serverUsersCache || [];
      const editingS = editingUserId ? cache.find(u => u.email === editingUserId) : null;
      if (cache.some(u => u.email === email && (!editingS || u.email !== editingS.email))) { showToast("A user with this email already exists."); $("teamUserEmail").focus(); return; }
      if (username && cache.some(u => (u.username || "").toLowerCase() === username && (!editingS || u.email !== editingS.email))) { showToast("This username is already taken."); $("teamUserUsername").focus(); return; }
      if (!editingS && password.length < 8) { showToast("Password must be at least 8 characters."); $("teamUserPassword").focus(); return; }
      if (editingS && password && password.length < 8) { showToast("New password must be at least 8 characters."); $("teamUserPassword").focus(); return; }
      const roleS = editingS && editingS.role === "owner" ? "owner" : roleSel;
      const permsS = roleS === "owner" || roleS === "admin" ? ALL_PERM_IDS.slice() : getTickedPerms();
      const activeS = $("teamUserActive").checked;
      const isSelfS = !!(editingS && currentUser && editingS.email === currentUser.email);
      if (isSelfS && !activeS) { showToast("You cannot disable your own account."); return; }
      let res = null;
      if (editingS) {
        res = await rpc("updateUser", { token: serverToken, targetEmail: editingS.email, name: name, email: email, username: username, role: roleS, permissions: permsS, active: activeS, password: password || "" });
      } else {
        res = await rpc("adminCreateUser", { token: serverToken, name: name, email: email, username: username, password: password, role: roleS, permissions: permsS, active: activeS });
      }
      if (!res || !res.ok) { showToast("Could not save user (" + ((res && res.err) || "server error") + ")."); return; }
      if (res.users) serverUsersCache = res.users;
      showToast(editingS ? "User updated \u2014 " + name + " now has " + permsS.length + " permission(s) ticked." : "User created \u2014 " + name + " can now log in with username " + username + " (or email " + email + ").");
      resetUserForm();
      if (isSelfS && res.profile) {
        currentUser = Object.assign({}, currentUser, serverProfileToUser(res.profile));
        saveSession(currentUser);
        paintUser();
        applyPermissions();
      }
      renderAllBusiness();
      return;
    }
    const users = loadUsers();
    const editing = editingUserId ? users.find(u => u.id === editingUserId || u.email === editingUserId) : null;
    const duplicate = users.some(u => u.email === email && (!editing || u.email !== editing.email));
    const duplicateUsername = username && users.some(u => ((u.username || "").toLowerCase() === username) && (!editing || u.email !== editing.email));
    if (duplicate) { showToast("A user with this email already exists."); $("teamUserEmail").focus(); return; }
    if (duplicateUsername) { showToast("This username is already taken."); $("teamUserUsername").focus(); return; }
    if (!editing && password.length < 8) { showToast("Password must be at least 8 characters."); $("teamUserPassword").focus(); return; }
    if (editing && password && password.length < 8) { showToast("New password must be at least 8 characters."); $("teamUserPassword").focus(); return; }

    const isSelf = editing && currentUser && editing.email === currentUser.email;
    const role = editing && editing.role === "owner" ? "owner" : roleSel;
    const permissions = role === "owner" || role === "admin" ? ALL_PERM_IDS.slice() : getTickedPerms();
    const active = $("teamUserActive").checked;
    if (isSelf && role !== "owner" && !permissions.includes("users")) {
      showToast("You cannot remove your own Team Users permission.");
      return;
    }
    if (isSelf && !active) {
      showToast("You cannot disable your own account.");
      return;
    }

    if (editing) {
      const idx = users.findIndex(u => u.email === editing.email);
      users[idx] = Object.assign({}, users[idx], {
        name: name, email: email, username: username || users[idx].username || "", role: role, permissions: permissions, active: active,
        passHash: password ? await hashPassword(password) : users[idx].passHash
      });
      saveUsers(users);
      showToast("User updated — " + name + " now has " + permissions.length + " permission(s) ticked.");
    } else {
      users.push({
        name: name, email: email, username: username, passHash: await hashPassword(password),
        role: role, permissions: permissions, active: active,
        createdBy: currentUser ? currentUser.email : "", createdAt: Date.now()
      });
      saveUsers(users);
      showToast("User created — " + name + " can now log in with username " + username + " (or email " + email + ").");
    }

    const freshSelf = currentUser && loadUsers().find(u => u.email === (isSelf ? email : currentUser.email));
    resetUserForm();
    renderAllBusiness();
    if (freshSelf) {
      currentUser = Object.assign({}, freshSelf, { permissions: (freshSelf.permissions || []).slice() });
      saveSession(currentUser);
      paintUser();
      applyPermissions();
      renderAllBusiness();
    }
  });

  let currentUsersTab = "list";
  function setUsersTab(tab) {
    if (tab !== "approvals" && tab !== "list") tab = "list";
    if (tab === "approvals" && !(currentUser && currentUser.role === "owner")) tab = "list";
    currentUsersTab = tab;
    ["usersFormCardEl", "usersTableCardEl"].forEach(id => { const n = $(id); if (n) n.hidden = tab !== "list"; });
    const ap = $("ownerApprovalsPanelEl");
    if (ap) ap.hidden = tab !== "approvals";
    document.querySelectorAll("[data-users-tab]").forEach(b => {
      const on = b.dataset.usersTab === tab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    paintMasterCard();
    if (tab === "approvals") renderUsers();
  }
  function paintMasterCard() {
    const c = $("masterAccountCardEl");
    if (!c) return;
    const show = !!(currentUser && currentUser.role === "owner" && currentUsersTab === "list");
    c.hidden = !show;
    if (show) { const e = $("masterAccountEmailEl"); if (e) e.textContent = currentUser.email; }
  }
  document.querySelectorAll("[data-users-tab]").forEach(btn => btn.addEventListener("click", () => setUsersTab(btn.dataset.usersTab)));
  $("editMasterBtn").addEventListener("click", () => {
    if (!currentUser || currentUser.role !== "owner") return;
    editingUserId = currentUser.email;
    setUsersTab("list");
    $("userFormTitleEl").textContent = "Edit Master account \u2014 " + currentUser.name;
    $("userSubmitBtn").textContent = "Save Master Account";
    $("userCancelEditBtn").hidden = false;
    $("teamUserPasswordLabel").textContent = "New password (blank = keep current)";
    $("teamUserPassword").value = "";
    $("teamUserName").value = currentUser.name;
    $("teamUserEmail").value = currentUser.email;
    $("teamUserUsername").value = currentUser.username || "";
    $("teamUserRole").value = "user";
    $("teamUserRole").disabled = true;
    $("teamUserActive").checked = true;
    setTickedPerms(ALL_PERM_IDS);
    updatePermTicksState();
    window.scrollTo({ top: 0, behavior: "smooth" });
    $("teamUserEmail").focus();
  });
  $("gotoApprovalsBtn2").addEventListener("click", () => setUsersTab("approvals"));
  function updatePendingBadge() {
    const btn = $("usersTabApprovalsBtn"), badge = $("pendingUsersCountEl");
    const isOwner = !!(currentUser && currentUser.role === "owner");
    if (btn) btn.hidden = !isOwner;
    const n = serverMode && serverUsersCache ? serverUsersCache.filter(u => u.status === "pending").length : 0;
    if (badge) { badge.textContent = n; badge.hidden = !n; }
    if (!isOwner && currentUsersTab === "approvals") setUsersTab("list");
  }
  async function approveServerUser(email) {
    try {
      const res = await rpc("approveUser", { token: serverToken, email: email });
      if (res && res.ok) { if (res.users) serverUsersCache = res.users; renderUsers(); showToast(email + " approved \u2014 they can now log in."); }
      else showToast("Could not approve (" + ((res && res.err) || "server error") + ").");
    } catch (e) { showToast("Server unreachable \u2014 please try again."); }
  }
  async function rejectServerUser(email) {
    try {
      const res = await rpc("rejectUser", { token: serverToken, email: email });
      if (res && res.ok) { if (res.users) serverUsersCache = res.users; renderUsers(); showToast("Request from " + email + " rejected."); }
      else showToast("Could not reject (" + ((res && res.err) || "server error") + ").");
    } catch (e) { showToast("Server unreachable \u2014 please try again."); }
  }
  function renderPendingApprovals(usersList) {
    const wrap = $("pendingUsersEl");
    const empty = $("pendingUsersEmptyEl");
    if (!wrap) return;
    wrap.innerHTML = "";
    const pendings = (usersList || []).filter(u => u.status === "pending");
    pendings.forEach(u => {
      const row = el("div", "chqStopRow");
      row.style.cursor = "default";
      const info = el("div");
      info.style.flex = "1";
      info.appendChild(el("div", "cellMain", u.name));
      info.appendChild(el("div", "cellSub", (u.username ? (u.username + " \u00b7 " + u.email) : u.email) + (u.createdAt ? " \u00b7 signed up " + fmtDateTime(u.createdAt) : "")));
      row.appendChild(info);
      const acts = el("div", "rowActions");
      acts.appendChild(miniBtn("Approve", "miniBtnPrimary", () => approveServerUser(u.email)));
      acts.appendChild(miniBtn("Reject", "miniBtnDanger", () => rejectServerUser(u.email)));
      row.appendChild(acts);
      wrap.appendChild(row);
    });
    if (empty) empty.hidden = pendings.length > 0;
  }
  function renderUsers() {
    paintMasterCard();
    const tbody = $("userTbodyEl");
    if (!tbody) return;
    tbody.innerHTML = "";
    const users = serverMode ? (serverUsersCache || []) : loadUsers();
    const q = searchQueryFor("users");
    users
      .filter(u => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.username || "").toLowerCase().includes(q))
      .forEach(u => {
        const isSelf = currentUser && u.email === currentUser.email;
        const tr = el("tr");
        const cUser = el("td");
        const nameRow = el("div", "rowActions");
        nameRow.style.alignItems = "center";
        const av = el("div", "avatarCircle", initialsOf(u.name));
        av.style.width = "36px"; av.style.height = "36px"; av.style.fontSize = "12px";
        const nameBox = el("div");
        nameBox.appendChild(el("div", "cellMain", u.name + (isSelf ? " (you)" : "")));
        nameBox.appendChild(el("div", "cellSub", u.username ? (u.username + " \u00b7 " + u.email) : u.email));
        nameRow.appendChild(av); nameRow.appendChild(nameBox);
        cUser.appendChild(nameRow);

        const cRole = el("td");
        const roleText = u.role === "owner" ? "Owner" : u.role === "admin" ? "Admin" : "User";
        cRole.appendChild(el("span", "pill " + (u.role === "owner" ? "pillAccepted" : u.role === "admin" ? "pillSent" : "pillDraft"), roleText));

        const cPerms = el("td");
        const perms = u.role === "owner" || u.role === "admin" ? ALL_PERM_IDS : (u.permissions || []);
        const labels = perms.map(id => {
          const p = PERMISSIONS.find(x => x.id === id);
          return p ? p.label.split(" —")[0] : id;
        });
        cPerms.appendChild(el("div", "permSummary", labels.length ? labels.join(" · ") : "No permissions ticked"));

        const cStatus = el("td");
        if (u.status === "pending") cStatus.appendChild(el("span", "pill pillSent", "Waiting approval"));
        else cStatus.appendChild(el("span", "pill " + (u.active === false ? "pillBounced" : "pillPaid"), u.active === false ? "Disabled" : "Active"));

        const cAct = el("td");
        const actions = el("div", "rowActions");
        const canManage = !serverMode || (currentUser && (currentUser.role === "owner" || hasPerm("users")));
        if (canManage) actions.appendChild(miniBtn("Edit", "", () => {
          editingUserId = u.email;
          setUsersTab("list");
          $("userFormTitleEl").textContent = "Edit user — " + u.name;
          $("userSubmitBtn").textContent = "Save User";
          $("userCancelEditBtn").hidden = false;
          $("teamUserPasswordLabel").textContent = "New password (blank = keep current)";
          $("teamUserPassword").value = "";
          $("teamUserName").value = u.name;
          $("teamUserEmail").value = u.email;
          $("teamUserUsername").value = u.username || "";
          $("teamUserRole").value = u.role === "admin" ? "admin" : "user";
          $("teamUserRole").disabled = u.role === "owner";
          $("teamUserActive").checked = u.active !== false;
          setTickedPerms(u.permissions || []);
          updatePermTicksState();
          if (u.role === "owner") setTickedPerms(ALL_PERM_IDS);
          window.scrollTo({ top: 0, behavior: "smooth" });
          $("teamUserName").focus();
        }));
        if (serverMode && currentUser && currentUser.role === "owner" && u.status === "pending") {
          actions.appendChild(miniBtn("Approve", "miniBtnPrimary", () => approveServerUser(u.email)));
          actions.appendChild(miniBtn("Reject", "miniBtnDanger", () => rejectServerUser(u.email)));
        }
        if (!isSelf && u.role !== "owner" && canManage) {
          if (serverMode) {
            actions.appendChild(miniBtn(u.active === false ? "Enable" : "Disable", "", async () => {
              const res = await rpc("setUserActive", { token: serverToken, email: u.email, active: u.active === false });
              if (res && res.ok) { if (res.users) serverUsersCache = res.users; renderUsers(); showToast(u.name + (u.active === false ? " enabled." : " disabled \u2014 they can no longer log in.")); }
              else showToast("Could not update user.");
            }));
            actions.appendChild(miniBtn("Delete", "miniBtnDanger", async () => {
              const res = await rpc("deleteUser", { token: serverToken, email: u.email });
              if (res && res.ok) { if (res.users) serverUsersCache = res.users; if (editingUserId === u.email) resetUserForm(); renderUsers(); showToast("User " + u.name + " deleted."); }
              else showToast("Could not delete user.");
            }));
          } else {
          actions.appendChild(miniBtn(u.active === false ? "Enable" : "Disable", "", () => {
            const list = loadUsers().map(x => x.email === u.email ? Object.assign({}, x, { active: x.active === false ? true : false }) : x);
            saveUsers(list);
            renderAllBusiness();
            showToast(u.name + (u.active === false ? " enabled." : " disabled — they can no longer log in."));
          }));
          actions.appendChild(miniBtn("Delete", "miniBtnDanger", () => {
            saveUsers(loadUsers().filter(x => x.email !== u.email));
            if (editingUserId === u.email) resetUserForm();
            renderAllBusiness();
            showToast("User " + u.name + " deleted.");
          }));
          }
        }
        cAct.appendChild(actions);
        tr.appendChild(cUser); tr.appendChild(cRole); tr.appendChild(cPerms); tr.appendChild(cStatus); tr.appendChild(cAct);
        tbody.appendChild(tr);
      });
    if (serverMode) {
      renderPendingApprovals(users);
      updatePendingBadge();
      if (!serverUsersCache) refreshServerUsers();
    } else {
      updatePendingBadge();
    }
  }

  // ---- settings: company / profile / prefs / backup ----
  function loadCompanyInputs() {
    if (!bizDB) return;
    $("coNameInput").value = bizDB.company.name || "";
    $("coAddressInput").value = bizDB.company.address || "";
    $("coPhoneInput").value = bizDB.company.phone || "";
    $("coEmailInput").value = bizDB.company.email || "";
    $("jobTechniciansInput").value = ((bizDB.jobSettings && bizDB.jobSettings.technicians) || []).join(", ");
    $("jobRulesInput").value = (bizDB.jobSettings && bizDB.jobSettings.rules) || "";
    $("jobSupplierStatusesInput").value = jobSupplierStatuses().join("\n");
  }
  $("companyFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requirePerm("settings", "change company settings")) return;
    bizDB.company = {
      name: $("coNameInput").value.trim(),
      address: $("coAddressInput").value.trim(),
      phone: $("coPhoneInput").value.trim(),
      email: $("coEmailInput").value.trim(),
      logo: bizDB.company.logo || ""
    };
    bizDB.jobSettings = {
      technicians: $("jobTechniciansInput").value.split(",").map(s => s.trim()).filter(Boolean),
      rules: $("jobRulesInput").value.trim(),
      supplierStatuses: $("jobSupplierStatusesInput").value.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
    };
    if (!bizDB.jobSettings.technicians.length) bizDB.jobSettings.technicians = ["Sajadh", "Anoush", "Malik"];
    if (!bizDB.jobSettings.supplierStatuses.length) bizDB.jobSettings.supplierStatuses = JOB_SUPPLIER_STATUS_DEFAULTS.slice();
    refreshJobSupplierFields();
    if (typeof renderJobs === "function") renderJobs();
    saveBizDB();
    paintCompanyLogos();
    applyFormatPreview(formatFromInputs());
    showToast("Company profile saved — it now prints on invoices.");
  });

  // ---- company logo (drag & drop upload) + document format studio ----
  function paintCompanyLogos() {
    const logo = (bizDB && bizDB.company && bizDB.company.logo) || "";
    const mark = $("sideLogoMark");
    if (mark) {
      mark.innerHTML = "";
      if (logo) {
        const im = el("img", "sideLogoImg");
        im.src = logo; im.alt = "";
        mark.appendChild(im);
      } else {
        mark.textContent = "✦";
      }
    }
    const prev = $("coLogoPreviewEl");
    if (prev) {
      prev.innerHTML = "";
      if (logo) {
        const im2 = document.createElement("img");
        im2.src = logo; im2.alt = "";
        prev.appendChild(im2);
      } else {
        prev.textContent = "✦";
      }
    }
    const rem = $("coLogoRemoveBtn");
    if (rem) rem.hidden = !logo;
  }

  function handleLogoFile(file) {
    if (!requirePerm("settings", "change the company logo")) return;
    if (!file) return;
    if (!file.type || file.type.indexOf("image/") !== 0) {
      showToast("Please choose an image file for the logo.");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const maxSide = 480;
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      bizDB.company.logo = canvas.toDataURL("image/png");
      saveBizDB();
      paintCompanyLogos();
      if (typeof applyFormatPreview === "function") applyFormatPreview(formatFromInputs());
      showToast("Company logo updated — it now appears in the sidebar and on printed documents.");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showToast("Could not read that image file.");
    };
    img.src = url;
  }

  (function bindLogoUpload() {
    const zone = $("logoDropZoneEl");
    const input = $("coLogoInput");
    if (!zone || !input) return;
    zone.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      input.click();
    });
    $("coLogoUploadBtn").addEventListener("click", (e) => { e.stopPropagation(); input.click(); });
    $("coLogoRemoveBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      if (!requirePerm("settings", "change the company logo")) return;
      bizDB.company.logo = "";
      saveBizDB();
      paintCompanyLogos();
      if (typeof applyFormatPreview === "function") applyFormatPreview(formatFromInputs());
      showToast("Company logo removed.");
    });
    input.addEventListener("change", () => {
      handleLogoFile(input.files && input.files[0]);
      input.value = "";
    });
    ["dragenter", "dragover"].forEach(ev => zone.addEventListener(ev, (e) => {
      e.preventDefault();
      zone.classList.add("dragOver");
    }));
    ["dragleave", "dragend"].forEach(ev => zone.addEventListener(ev, () => zone.classList.remove("dragOver")));
    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      zone.classList.remove("dragOver");
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      handleLogoFile(f);
    });
  })();

  const DOC_SECTION_DEFS = [
    { key: "desc", label: "Description (top text)" },
    { key: "items", label: "Items table & totals" },
    { key: "notes", label: "Notes" },
    { key: "terms", label: "Terms & Conditions" },
    { key: "sign", label: "Signature line" }
  ];
  const JOB_SECTION_DEFS = [
    { key: "customer", label: "Customer profile" },
    { key: "product", label: "Product profile" },
    { key: "remarks", label: "Remarks / condition notes" },
    { key: "rules", label: "Rules & Regulations" },
    { key: "authorization", label: "Authorization" },
    { key: "delivery", label: "Delivery acknowledgement" }
  ];
  function normalizeSectionOrder(order, defs) {
    const keys = defs.map(d => d.key);
    const out = [];
    (Array.isArray(order) ? order : []).forEach(k => { if (keys.includes(k) && !out.includes(k)) out.push(k); });
    keys.forEach(k => { if (!out.includes(k)) out.push(k); });
    return out;
  }
  function readSectionOrderList(listId) {
    const list = $(listId);
    if (!list) return [];
    return Array.from(list.querySelectorAll(".fmtSectionRow")).map(r => r.dataset.section);
  }
  function moveSectionRow(row, dir) {
    const sib = dir < 0 ? row.previousElementSibling : row.nextElementSibling;
    if (!sib || !row.parentNode) return;
    if (dir < 0) row.parentNode.insertBefore(row, sib);
    else row.parentNode.insertBefore(sib, row);
  }
  function renderSectionList(listId, order, defs, onChange) {
    const list = $(listId);
    if (!list) return;
    list.innerHTML = "";
    normalizeSectionOrder(order, defs).forEach(key => {
      const def = defs.find(d => d.key === key);
      const row = el("div", "fmtSectionRow");
      row.dataset.section = key;
      row.draggable = true;
      row.title = "Drag to move";
      row.appendChild(el("span", "fmtSectionHandle", "⠿"));
      row.appendChild(el("span", "fmtSectionName", def.label));
      const up = el("button", "miniBtn fmtSectionMove", "↑"); up.type = "button"; up.title = "Move up";
      const dn = el("button", "miniBtn fmtSectionMove", "↓"); dn.type = "button"; dn.title = "Move down";
      up.addEventListener("click", () => { moveSectionRow(row, -1); onChange(readSectionOrderList(listId)); });
      dn.addEventListener("click", () => { moveSectionRow(row, 1); onChange(readSectionOrderList(listId)); });
      row.addEventListener("dragstart", (e) => { row.classList.add("dragging"); try { e.dataTransfer.setData("text/plain", key); e.dataTransfer.effectAllowed = "move"; } catch (err) {} });
      row.addEventListener("dragend", () => { row.classList.remove("dragging"); list.querySelectorAll(".fmtSectionRow.dragOver").forEach(r => r.classList.remove("dragOver")); });
      row.addEventListener("dragover", (e) => { e.preventDefault(); row.classList.add("dragOver"); });
      row.addEventListener("dragleave", () => { row.classList.remove("dragOver"); });
      row.addEventListener("drop", (e) => {
        e.preventDefault();
        row.classList.remove("dragOver");
        let draggedKey = "";
        try { draggedKey = e.dataTransfer.getData("text/plain"); } catch (err) {}
        if (!draggedKey || draggedKey === key) return;
        const dragged = list.querySelector('[data-section="' + draggedKey + '"]');
        if (!dragged || dragged === row) return;
        const rows = Array.from(list.querySelectorAll(".fmtSectionRow"));
        if (rows.indexOf(dragged) < rows.indexOf(row)) row.after(dragged); else row.before(dragged);
        onChange(readSectionOrderList(listId));
      });
      row.appendChild(up); row.appendChild(dn);
      list.appendChild(row);
    });
  }
  function reorderSheetSections(sheet, anchorEl, units, order, defs) {
    if (!sheet || !anchorEl || !anchorEl.after) return;
    const nodes = [];
    normalizeSectionOrder(order, defs).forEach(k => { (units[k] || []).forEach(n => { if (n) nodes.push(n); }); });
    if (nodes.length) anchorEl.after.apply(anchorEl, nodes);
  }
  function setNumInput(id, val) {
    const n = $(id);
    if (n && document.activeElement !== n) n.value = val;
  }
  function docFormatDefaults() {
    return { accent: "#7c3aed", font: "Inter", layout: "left", width: 794, titleSize: 27, bodySize: 14, logoSize: 64, showLogo: true, showDiscount: true, showTax: true, showNotes: true, showDue: true, footerText: "", titleText: "", descriptionText: "", customerLabel: "", termsTitle: "Terms & Conditions", termsText: "1. Payment is due within 14 days of the document date.\n2. Goods remain the property of the seller until paid in full.\n3. Please quote the invoice/quotation number with your payment.", signatureText: "Authorised Signature", showDesc: true, showTerms: true, showSign: true, phoneText: "", sectionOrder: ["desc", "items", "notes", "terms", "sign"], companySize: 23, style: "classic", itemLabel: "Item", qtyLabel: "Qty", rateLabel: "Rate", amountLabel: "Amount", subtotalLabel: "Subtotal", discountLabel: "Discount", taxLabel: "Tax", grandTotalLabel: "Total", subjectLabelText: "Subject", subjectText: "", validLabelText: "", modelLabelText: "MODEL:", aboutTitle: "ABOUT US", aboutText: "We are a trusted supplier of quality products and services. Customer satisfaction is at the heart of everything we do, and we are committed to providing reliable products, fair prices and dependable after-sales support.\nOur commitment is simple: Quality \u2022 Trust \u2022 Customer Satisfaction", productDetailsTitle: "PRODUCT DETAILS", specsTitle: "TECHNICAL SPECIFICATIONS", detailsLabelText: "DETAILS", pricingTitle: "PRICING SUMMARY", unitPriceLabel: "Unit Price", totalAmountLabel: "Total Amount", currencyLabel: "", priceNoteText: "\u2714 All prices are inclusive of applicable charges \u2014 no hidden costs.", bankTitle: "BANK DETAILS", bankText: "", closingTitle: "CLOSING NOTE", closingText: "We hope this quotation meets your requirements. We look forward to providing you with high-quality IT solutions tailored to your needs.\nFor any clarification or assistance, please feel free to contact us.", signOffText: "Best Regards,", chequeNoteText: "", nameColor: "#323E4F", titleColor: "#323E4F", valueColor: "#262626", borderColor: "#000000", lineColor: "#bfbfbf", headBgColor: "#ffffff", headTextColor: "#000000", whyTitle: "WHY CHOOSE US", whyText: "Genuine Products with Warranty\nCompetitive Market Pricing\nReliable After-Sales Support", showLH: true, showAbout: true, showWhy: true, showClosing: true, showCheque: true, showPreparedSig: true, sigCust: false, sigLabel: "Prepared by", custSigLabel: "Customer acceptance", sigName: "", specUpper: true, specLines: true, showDetailsHead: true, chequePreText: "Note: Cheques should be drawn in favor of", chequeNameText: "", emailSubText: "Quotation \u007bno\u007d - \u007bcompany\u007d", emailBodyText: "Dear Sir/Madam,\n\nPlease find attached our quotation \u007bno\u007d for \u007bsubject\u007d.\n\nFor any clarification or assistance, please feel free to contact us.\n\nBest Regards,\n\u007bcompany\u007d\n\u007bphone\u007d", lapValidText: "7 Days", accValidText: "03 Days", specKeysText: "Processor\nMemory\nStorage\nGraphics\nDisplay\nWireless\nKeyboard\nCamera\nAudio\nPorts\nBattery\nAdapter\nWeight\nOperating System\nHardware Warranty\nService Warranty\nFree", accDetailsTitle: "Quotation Details", accCustLabel: "Customer Name :", accSummaryTitle: "Summary", accTermsTitle: "Terms & Conditions", accBankTitle: "Bank Details", accQtyLabel: "Qty", accDescLabel: "Description", accUnitLabel: "Unit Price", accTotalLabel: "Line Total", accDiscountLabel: "Discount", accGrandLabel: "Total", accNoLabel: "Quotation No:", accDateLabel: "Date:", accValidLabel: "Valid Until:", accBankNameLabel: "Bank Name:", accBankAccLabel: "Account Name:", accBankNoLabel: "Account Number:", accBankName: "Commercial Bank", accBankAcc: "LAPTOPCARE (PVT) LTD.", accBankNo: "1000289938", accTermsText: "Prices are valid until the expiry date mentioned above\nGoods once sold are not returnable unless defective\nWarranty available as per product category\nPayment: Cash / Bank Transfer", accAboutTitle: "DISCOVER US", accAboutText: "", accBanner: "" };
  }
  function formatFromInputs() {
    return {
      accent: $("fmtAccentInput").value,
      font: $("fmtFontSelect").value,
      layout: $("fmtLayoutSelect").value,
      width: 794, // A4 width in CSS px (210mm) — documents always print A4
      titleSize: parseInt($("fmtTitleSize").value, 10) || 27,
      bodySize: parseInt($("fmtBodySize").value, 10) || 14,
      logoSize: parseInt($("fmtLogoSize").value, 10) || 64,
      showLogo: $("fmtShowLogo").checked,
      showDiscount: $("fmtShowDiscount").checked,
      showTax: $("fmtShowTax").checked,
      showDue: $("fmtShowDue").checked,
      showNotes: $("fmtShowNotes").checked,
      footerText: $("fmtFooterInput").value.trim(),
      phoneText: $("fmtPhoneInput") ? $("fmtPhoneInput").value.trim() : "",
      style: (typeof currentFmtTab !== "undefined" && currentFmtTab === "quotation") ? "proposal" : ($("fmtStyleSelect") ? $("fmtStyleSelect").value : "classic"),
      companySize: parseInt($("fmtCompanySize") ? $("fmtCompanySize").value : 23, 10) || 23,
      subjectLabelText: $("fmtSubjectLabelInput").value.trim(),
      subjectText: $("fmtSubjectInput").value.trim(),
      validLabelText: $("fmtValidLabelInput").value.trim(),
      modelLabelText: $("fmtModelLabelInput").value.trim(),
      aboutTitle: $("fmtAboutTitleInput").value.trim(),
      aboutText: $("fmtAboutTextInput").value.trim(),
      productDetailsTitle: $("fmtProductDetailsTitleInput").value.trim(),
      specsTitle: $("fmtSpecsTitleInput").value.trim(),
      detailsLabelText: $("fmtDetailsLabelInput").value.trim(),
      pricingTitle: $("fmtPricingTitleInput").value.trim(),
      itemLabel: $("fmtItemLabelInput").value.trim(),
      qtyLabel: $("fmtQtyLabelInput").value.trim(),
      rateLabel: $("fmtRateLabelInput").value.trim(),
      amountLabel: $("fmtAmountLabelInput").value.trim(),
      unitPriceLabel: $("fmtUnitPriceLabelInput").value.trim(),
      totalAmountLabel: $("fmtTotalAmountLabelInput").value.trim(),
      subtotalLabel: $("fmtSubtotalLabelInput").value.trim(),
      discountLabel: $("fmtDiscountLabelInput").value.trim(),
      taxLabel: $("fmtTaxLabelInput").value.trim(),
      grandTotalLabel: $("fmtGrandTotalLabelInput").value.trim(),
      currencyLabel: $("fmtCurrencyInput").value.trim(),
      priceNoteText: $("fmtPriceNoteInput").value.trim(),
      bankTitle: $("fmtBankTitleInput").value.trim(),
      bankText: $("fmtBankTextInput").value.trim(),
      closingTitle: $("fmtClosingTitleInput").value.trim(),
      closingText: $("fmtClosingTextInput").value.trim(),
      signOffText: $("fmtSignOffInput").value.trim(),
      chequeNoteText: $("fmtChequeNoteInput").value.trim(),
      sectionOrder: readSectionOrderList("fmtSectionListEl").length ? readSectionOrderList("fmtSectionListEl") : normalizeSectionOrder(null, DOC_SECTION_DEFS),
      titleText: $("fmtTitleTextInput").value.trim(),
      descriptionText: $("fmtDescInput").value.trim(),
      customerLabel: $("fmtCustomerLabelInput").value.trim(),
      termsTitle: $("fmtTermsTitleInput").value.trim(),
      termsText: $("fmtTermsInput").value.trim(),
      signatureText: $("fmtSignTextInput").value.trim(),
      showDesc: $("fmtShowDesc").checked,
      showTerms: $("fmtShowTerms").checked,
      showSign: $("fmtShowSign").checked,
      nameColor: $("fmtNameColorInput").value, titleColor: $("fmtTitleColorInput").value, valueColor: $("fmtValueColorInput").value, borderColor: $("fmtBorderColorInput").value, lineColor: $("fmtLineColorInput").value, headBgColor: $("fmtHeadBgInput").value, headTextColor: $("fmtHeadTextInput").value,
      whyTitle: $("fmtWhyTitleInput").value.trim(), whyText: $("fmtWhyTextInput").value.trim(),
      chequePreText: $("fmtChequePreInput").value.trim(), chequeNameText: $("fmtChequeNameInput").value.trim(),
      emailSubText: $("fmtEmailSubInput").value.trim(), emailBodyText: $("fmtEmailBodyInput").value.trim(),
      showLH: $("fmtShowLHInput").checked, showAbout: $("fmtShowAboutInput").checked, showWhy: $("fmtShowWhyInput").checked, showClosing: $("fmtShowClosingInput").checked, showCheque: $("fmtShowChequeInput").checked, showPreparedSig: $("fmtShowPreparedSigInput").checked, sigCust: $("fmtSigCustInput").checked, specUpper: $("fmtSpecUpperInput").checked, specLines: $("fmtSpecLinesInput").checked, showDetailsHead: $("fmtShowDetailsHeadInput").checked,
      sigLabel: $("fmtSigLabelInput").value.trim(), custSigLabel: $("fmtCustSigLabelInput").value.trim(), sigName: $("fmtSigNameInput").value.trim(),
      lapValidText: $("fmtLapValidInput").value.trim(), specKeysText: $("fmtSpecKeysInput").value.trim(),
      accValidText: $("fmtAccValidInput").value.trim(), accDetailsTitle: $("fmtAccDetailsTitleInput").value.trim(), accCustLabel: $("fmtAccCustLabelInput").value.trim(), accSummaryTitle: $("fmtAccSummaryTitleInput").value.trim(), accTermsTitle: $("fmtAccTermsTitleInput").value.trim(), accBankTitle: $("fmtAccBankTitleInput").value.trim(), accQtyLabel: $("fmtAccQtyLabelInput").value.trim(), accDescLabel: $("fmtAccDescLabelInput").value.trim(), accUnitLabel: $("fmtAccUnitLabelInput").value.trim(), accTotalLabel: $("fmtAccTotalLabelInput").value.trim(), accDiscountLabel: $("fmtAccDiscountLabelInput").value.trim(), accGrandLabel: $("fmtAccGrandLabelInput").value.trim(), accNoLabel: $("fmtAccNoLabelInput").value.trim(), accDateLabel: $("fmtAccDateLabelInput").value.trim(), accValidLabel: $("fmtAccValidLabelInput").value.trim(), accBankNameLabel: $("fmtAccBankNameLabelInput").value.trim(), accBankAccLabel: $("fmtAccBankAccLabelInput").value.trim(), accBankNoLabel: $("fmtAccBankNoLabelInput").value.trim(),
      accBankName: $("fmtAccBankNameInput").value.trim(), accBankAcc: $("fmtAccBankAccInput").value.trim(), accBankNo: $("fmtAccBankNoInput").value.trim(),
      accTermsText: $("fmtAccTermsInput").value.trim(), accAboutTitle: $("fmtAccAboutTitleInput").value.trim(), accAboutText: $("fmtAccAboutTextInput").value.trim(),
      accBanner: fmtAccBannerData || ""
    };
  }
  function collectJobSecTitles() {
    const o = {};
    document.querySelectorAll(".jobFmtSecTitleInput").forEach(inp => { o[inp.dataset.sec] = inp.value.trim(); });
    return o;
  }
  function collectJobShowSections() {
    const o = {};
    document.querySelectorAll(".jobFmtShowSectionInput").forEach(inp => { o[inp.dataset.sec] = inp.checked; });
    return o;
  }
  function jobFormatFromInputs() {
    return {
      accent: $("jobFmtAccentInput").value,
      font: $("jobFmtFontSelect").value,
      layout: $("jobFmtLayoutSelect").value,
      titleSize: parseInt($("jobFmtTitleSize").value, 10) || 29,
      bodySize: parseFloat($("jobFmtBodySize").value) || 12.5,
      logoSize: parseInt($("jobFmtLogoSize").value, 10) || 48,
      showLogo: $("jobFmtShowLogo").checked,
      showFooter: $("jobFmtShowFooter").checked,
      footerText: $("jobFmtFooterInput").value.trim(),
      phoneText: $("jobFmtPhoneInput") ? $("jobFmtPhoneInput").value.trim() : "",
      sectionOrder: readSectionOrderList("jobFmtSectionListEl").length ? readSectionOrderList("jobFmtSectionListEl") : normalizeSectionOrder(null, JOB_SECTION_DEFS),
      titleText: $("jobFmtTitleTextInput") ? $("jobFmtTitleTextInput").value.trim() : "",
      subtitleText: $("jobFmtSubtitleInput") ? $("jobFmtSubtitleInput").value.trim() : "",
      showTitle: $("jobFmtShowTitle") ? $("jobFmtShowTitle").checked : true,
      showSubtitle: $("jobFmtShowSubtitle") ? $("jobFmtShowSubtitle").checked : true,
      sectionTitles: collectJobSecTitles(),
      showSections: collectJobShowSections()
    };
  }
  function fillJobFormatInputs(f) {
    $("jobFmtAccentInput").value = f.accent || "#f26522";
    $("jobFmtFontSelect").value = f.font || "Inter";
    $("jobFmtLayoutSelect").value = f.layout || "left";
    $("jobFmtTitleSize").value = f.titleSize || 29;
    $("jobFmtBodySize").value = f.bodySize || 12.5;
    $("jobFmtLogoSize").value = f.logoSize || 48;
    $("jobFmtShowLogo").checked = f.showLogo === true;
    $("jobFmtShowFooter").checked = f.showFooter !== false;
    $("jobFmtFooterInput").value = f.footerText || "";
    $("jobFmtPhoneInput").value = f.phoneText || "";
    renderSectionList("jobFmtSectionListEl", f.sectionOrder, JOB_SECTION_DEFS, () => applyJobFormatPreview(jobFormatFromInputs()));
    $("jobFmtTitleTextInput").value = f.titleText || "";
    $("jobFmtSubtitleInput").value = f.subtitleText || "";
    $("jobFmtShowTitle").checked = f.showTitle !== false;
    $("jobFmtShowSubtitle").checked = f.showSubtitle !== false;
    document.querySelectorAll(".jobFmtSecTitleInput").forEach(inp => {
      const k = inp.dataset.sec;
      const v = (f.sectionTitles || {})[k];
      const def = (JOB_SECTION_DEFS.find(d => d.key === k) || {}).label || "";
      inp.value = v === undefined ? "" : v;
      inp.placeholder = def.toUpperCase();
    });
    document.querySelectorAll(".jobFmtShowSectionInput").forEach(inp => { inp.checked = !f.showSections || f.showSections[inp.dataset.sec] !== false; });
  }
  function applyJobFormatPreview(f) {
    const prev = $("fmtJobPreviewEl");
    if (!prev || !f) return;
    const savedCo = (bizDB && bizDB.company) || {};
    const coNow = {
      name: $("coNameInput").value.trim() || savedCo.name || "",
      address: $("coAddressInput").value.trim() || savedCo.address || "",
      phone: $("coPhoneInput").value.trim() || savedCo.phone || "",
      email: $("coEmailInput").value.trim() || savedCo.email || "",
      logo: savedCo.logo || ""
    };
    const techNow = ($("jobTechniciansInput").value.split(",").map(x => x.trim()).filter(Boolean)[0]) || ((bizDB.jobSettings && bizDB.jobSettings.technicians) || [])[0] || "Sajadh";
    prev.style.fontFamily = f.font;
    prev.innerHTML = buildJobNoteHtml(sampleJobNote(techNow), f, { company: coNow, rules: $("jobRulesInput").value, sampleSignature: true });
    setNumInput("jobFmtTitleSizeNum", f.titleSize || 29);
    setNumInput("jobFmtBodySizeNum", f.bodySize || 12.5);
    setNumInput("jobFmtLogoSizeNum", f.logoSize || 48);
    requestAnimationFrame(fitJobPreview);
  }
  function fitJobPreview() {
    const vp = $("fmtJobPrevViewportEl"), sheet = $("fmtJobPreviewEl");
    if (!vp || !sheet || !vp.clientWidth) return;
    const scale = vp.clientWidth / 794;
    sheet.style.transform = "scale(" + scale + ")";
    vp.style.height = Math.max(220, Math.round(sheet.scrollHeight * scale)) + "px";
  }
  function applyFormatPreview(f) {
    if (typeof currentFmtTab !== "undefined" && currentFmtTab === "job") { applyJobFormatPreview(jobFormatFromInputs()); return; }
    const prev = $("fmtPreviewEl");
    if (!prev || !f) return;
    const propWrap = $("fmtProposalPreviewWrap"), docWrapEl = $("fmtPreviewDocWrap");
    if (f.style === "proposal") {
      if (docWrapEl) docWrapEl.hidden = true;
      if (propWrap) propWrap.hidden = false;
      renderProposalPreview(f);
      return;
    }
    if (docWrapEl) docWrapEl.hidden = false;
    if (propWrap) propWrap.hidden = true;
    prev.style.fontFamily = f.font;
    prev.style.setProperty("--pAccent", f.accent);
    prev.style.setProperty("--pAccentSoft", f.accent + "22");
    prev.dataset.layout = f.layout;
    prev.style.fontSize = (f.bodySize || 14) + "px";
    $("fmtPrevTitleEl").style.fontSize = Math.round((f.titleSize || 27) * 0.62) + "px";
    setNumInput("fmtTitleSizeNum", f.titleSize || 27);
    setNumInput("fmtBodySizeNum", f.bodySize || 14);
    setNumInput("fmtLogoSizeNum", f.logoSize || 64);
    setNumInput("fmtCompanySizeNum", f.companySize || 23);
    const prevCoEl = $("fmtPrevCompanyEl");
    if (prevCoEl) prevCoEl.style.fontSize = Math.round((f.companySize || 23) * 0.62) + "px";
    const logo = (bizDB && bizDB.company && bizDB.company.logo) || "";
    const lg = $("fmtPrevLogoEl");
    if (logo && f.showLogo !== false) {
      lg.src = logo;
      lg.hidden = false;
      lg.style.height = Math.max(18, Math.round((f.logoSize || 64) * 0.62)) + "px";
      lg.style.width = "auto";
    } else {
      lg.hidden = true;
    }
    const coName = (bizDB && bizDB.company && bizDB.company.name) || $("coNameInput").value.trim() || "Your Company";
    $("fmtPrevCompanyEl").textContent = coName;
    const co = (bizDB && bizDB.company) || {};
    const phoneDisp = (f.phoneText || "").trim() || co.phone || $("coPhoneInput").value.trim() || "";
    const metaBits = [
      co.address || $("coAddressInput").value.trim(),
      [phoneDisp, co.email || $("coEmailInput").value.trim()].filter(Boolean).join(" · ")
    ].filter(Boolean);
    $("fmtPrevMetaEl").textContent = metaBits.join("\n") || "Your address · 011 000 0000";
    $("fmtPrevTitleEl").textContent = (f.titleText || "").trim() || (currentFmtTab === "quotation" ? "QUOTATION" : "INVOICE");
    const prevThs = prev.querySelectorAll(".fmtPrevTable th");
    if (prevThs[0] && f.itemLabel) prevThs[0].textContent = f.itemLabel;
    if (prevThs[1] && f.qtyLabel) prevThs[1].textContent = f.qtyLabel;
    if (prevThs[2] && f.rateLabel) prevThs[2].textContent = f.rateLabel;
    if (prevThs[3] && f.amountLabel) prevThs[3].textContent = f.amountLabel;
    const prevTotLabels = prev.querySelectorAll(".fmtPrevTotals .totalsRow > span:first-child");
    if (prevTotLabels[0] && f.subtotalLabel) prevTotLabels[0].textContent = f.subtotalLabel;
    if (prevTotLabels[1] && f.grandTotalLabel) prevTotLabels[1].textContent = f.grandTotalLabel;
    const prevDesc = $("fmtPrevDescEl");
    if (prevDesc) {
      const hasDesc = !!((f.descriptionText || "").trim());
      prevDesc.textContent = hasDesc ? f.descriptionText : "Your description text appears here \u2014 add it in the Description box.";
      prevDesc.classList.toggle("fmtPrevPlaceholder", !hasDesc);
      prevDesc.hidden = f.showDesc === false;
    }
    const prevTerms = $("fmtPrevTermsEl");
    if (prevTerms) {
      $("fmtPrevTermsTitleEl").textContent = (f.termsTitle || "").trim() || "Terms & Conditions";
      const hasTerms = !!((f.termsText || "").trim());
      prevTerms.textContent = hasTerms ? f.termsText : "Your Terms & Conditions appear here \u2014 write them in the Terms box.";
      prevTerms.classList.toggle("fmtPrevPlaceholder", !hasTerms);
      $("fmtPrevTermsWrapEl").hidden = f.showTerms === false;
    }
    const prevFoot = $("fmtPrevFootEl");
    if (prevFoot) prevFoot.textContent = f.footerText || "Thank you for your business.";
    const prevSign = $("fmtPrevSignEl");
    if (prevSign) {
      prevSign.textContent = (f.signatureText || "").trim() || "Authorised Signature";
      prevSign.hidden = f.showSign === false;
    }
    reorderSheetSections(prev, prev.querySelector(".fmtPrevHead"), {
      desc: [$("fmtPrevDescEl")],
      items: [prev.querySelector(".fmtPrevTable"), prev.querySelector(".fmtPrevTotals")],
      terms: [$("fmtPrevTermsWrapEl")],
      sign: [$("fmtPrevSignEl")]
    }, f.sectionOrder, DOC_SECTION_DEFS);
  }
  let fmtAccBannerData = "";
  let currentFmtTab = "invoice";
  let fmtDrafts = { invoice: null, quotation: null, job: null };
  function fillFormatInputs(f) {
    $("fmtAccentInput").value = f.accent;
    $("fmtFontSelect").value = f.font;
    $("fmtLayoutSelect").value = f.layout;
    $("fmtTitleSize").value = f.titleSize;
    $("fmtBodySize").value = f.bodySize;
    $("fmtLogoSize").value = f.logoSize;
    $("fmtShowLogo").checked = f.showLogo !== false;
    $("fmtShowDiscount").checked = f.showDiscount !== false;
    $("fmtShowTax").checked = f.showTax !== false;
    $("fmtShowDue").checked = f.showDue !== false;
    $("fmtShowNotes").checked = f.showNotes !== false;
    $("fmtShowDesc").checked = f.showDesc !== false;
    $("fmtShowTerms").checked = f.showTerms !== false;
    $("fmtShowSign").checked = f.showSign !== false;
    $("fmtFooterInput").value = f.footerText || "";
    $("fmtTitleTextInput").value = f.titleText || "";
    $("fmtDescInput").value = f.descriptionText || "";
    $("fmtCustomerLabelInput").value = f.customerLabel || "";
    $("fmtTermsTitleInput").value = f.termsTitle || "";
    $("fmtTermsInput").value = f.termsText || "";
    $("fmtSignTextInput").value = f.signatureText || "";
    $("fmtPhoneInput").value = f.phoneText || "";
    renderSectionList("fmtSectionListEl", f.sectionOrder, DOC_SECTION_DEFS, () => applyFormatPreview(formatFromInputs()));
    $("fmtStyleSelect").value = f.style || "classic";
    $("fmtCompanySize").value = f.companySize || 23;
    [["fmtSubjectLabelInput", f.subjectLabelText], ["fmtSubjectInput", f.subjectText], ["fmtValidLabelInput", f.validLabelText], ["fmtModelLabelInput", f.modelLabelText], ["fmtAboutTitleInput", f.aboutTitle], ["fmtAboutTextInput", f.aboutText], ["fmtProductDetailsTitleInput", f.productDetailsTitle], ["fmtSpecsTitleInput", f.specsTitle], ["fmtDetailsLabelInput", f.detailsLabelText], ["fmtPricingTitleInput", f.pricingTitle], ["fmtItemLabelInput", f.itemLabel], ["fmtQtyLabelInput", f.qtyLabel], ["fmtRateLabelInput", f.rateLabel], ["fmtAmountLabelInput", f.amountLabel], ["fmtUnitPriceLabelInput", f.unitPriceLabel], ["fmtTotalAmountLabelInput", f.totalAmountLabel], ["fmtSubtotalLabelInput", f.subtotalLabel], ["fmtDiscountLabelInput", f.discountLabel], ["fmtTaxLabelInput", f.taxLabel], ["fmtGrandTotalLabelInput", f.grandTotalLabel], ["fmtCurrencyInput", f.currencyLabel], ["fmtPriceNoteInput", f.priceNoteText], ["fmtBankTitleInput", f.bankTitle], ["fmtBankTextInput", f.bankText], ["fmtClosingTitleInput", f.closingTitle], ["fmtClosingTextInput", f.closingText], ["fmtSignOffInput", f.signOffText], ["fmtChequeNoteInput", f.chequeNoteText], ["fmtWhyTitleInput", f.whyTitle], ["fmtWhyTextInput", f.whyText], ["fmtChequePreInput", f.chequePreText], ["fmtChequeNameInput", f.chequeNameText], ["fmtSigLabelInput", f.sigLabel], ["fmtCustSigLabelInput", f.custSigLabel], ["fmtSigNameInput", f.sigName], ["fmtLapValidInput", f.lapValidText], ["fmtSpecKeysInput", f.specKeysText], ["fmtAccValidInput", f.accValidText], ["fmtAccDetailsTitleInput", f.accDetailsTitle], ["fmtAccCustLabelInput", f.accCustLabel], ["fmtAccSummaryTitleInput", f.accSummaryTitle], ["fmtAccTermsTitleInput", f.accTermsTitle], ["fmtAccBankTitleInput", f.accBankTitle], ["fmtAccQtyLabelInput", f.accQtyLabel], ["fmtAccDescLabelInput", f.accDescLabel], ["fmtAccUnitLabelInput", f.accUnitLabel], ["fmtAccTotalLabelInput", f.accTotalLabel], ["fmtAccDiscountLabelInput", f.accDiscountLabel], ["fmtAccGrandLabelInput", f.accGrandLabel], ["fmtAccNoLabelInput", f.accNoLabel], ["fmtAccDateLabelInput", f.accDateLabel], ["fmtAccValidLabelInput", f.accValidLabel], ["fmtAccBankNameLabelInput", f.accBankNameLabel], ["fmtAccBankAccLabelInput", f.accBankAccLabel], ["fmtAccBankNoLabelInput", f.accBankNoLabel], ["fmtAccBankNameInput", f.accBankName], ["fmtAccBankAccInput", f.accBankAcc], ["fmtAccBankNoInput", f.accBankNo], ["fmtAccTermsInput", f.accTermsText], ["fmtAccAboutTitleInput", f.accAboutTitle], ["fmtAccAboutTextInput", f.accAboutText], ["fmtEmailSubInput", f.emailSubText], ["fmtEmailBodyInput", f.emailBodyText]].forEach(pair => { const n = $(pair[0]); if (n) n.value = pair[1] || ""; });
    [["fmtNameColorInput", f.nameColor, "#323E4F"], ["fmtTitleColorInput", f.titleColor, "#323E4F"], ["fmtValueColorInput", f.valueColor, "#262626"], ["fmtBorderColorInput", f.borderColor, "#000000"], ["fmtLineColorInput", f.lineColor, "#bfbfbf"], ["fmtHeadBgInput", f.headBgColor, "#ffffff"], ["fmtHeadTextInput", f.headTextColor, "#000000"]].forEach(t => { const n = $(t[0]); if (n) n.value = t[1] || t[2]; });
    [["fmtShowLHInput", f.showLH], ["fmtShowAboutInput", f.showAbout], ["fmtShowWhyInput", f.showWhy], ["fmtShowClosingInput", f.showClosing], ["fmtShowChequeInput", f.showCheque], ["fmtShowPreparedSigInput", f.showPreparedSig], ["fmtSigCustInput", f.sigCust], ["fmtSpecUpperInput", f.specUpper], ["fmtSpecLinesInput", f.specLines], ["fmtShowDetailsHeadInput", f.showDetailsHead]].forEach(p => { const n = $(p[0]); if (n) n.checked = (p[0] === "fmtSigCustInput") ? !!p[1] : p[1] !== false; });
    fmtAccBannerData = f.accBanner || "";
    const bp = $("fmtAccBannerPreviewEl"); if (bp) { bp.src = fmtAccBannerData; bp.hidden = !fmtAccBannerData; }
  }
  function updateFmtTabButtons() {
    const isJob = currentFmtTab === "job";
    const invBtn = $("fmtTabInvoiceBtn"), quoBtn = $("fmtTabQuotationBtn"), jobBtn = $("fmtTabJobBtn");
    if (invBtn) { invBtn.classList.toggle("active", currentFmtTab === "invoice"); invBtn.setAttribute("aria-selected", currentFmtTab === "invoice" ? "true" : "false"); }
    if (quoBtn) { quoBtn.classList.toggle("active", currentFmtTab === "quotation"); quoBtn.setAttribute("aria-selected", currentFmtTab === "quotation" ? "true" : "false"); }
    if (jobBtn) { jobBtn.classList.toggle("active", isJob); jobBtn.setAttribute("aria-selected", isJob ? "true" : "false"); }
    const hint = $("fmtSideHintEl");
    if (hint) hint.innerHTML = currentFmtTab === "invoice"
      ? "Editing the <b>Invoice</b> format. Switch to Quotation or Job Note to edit those separately."
      : currentFmtTab === "quotation"
        ? "Editing the <b>Quotation</b> format. Switch to Invoice or Job Note to edit those separately."
        : "Editing the <b>Job Note</b> format. Watch the sample on the right change as you edit, then Save Formats.";
    const lbl = $("fmtPrevTypeLabel");
    if (lbl) lbl.textContent = currentFmtTab === "invoice" ? "Invoice" : currentFmtTab === "quotation" ? "Quotation" : "Job Note";
    const docFields = $("fmtFieldsDoc"), jobFields = $("fmtFieldsJob");
    if (docFields) docFields.hidden = isJob;
    if (jobFields) jobFields.hidden = !isJob;
    const docPrev = $("fmtPreviewDocWrap"), jobPrev = $("fmtPreviewJobWrap"), propPrev = $("fmtProposalPreviewWrap");
    const kindRow = $("fmtPreviewKindRow"); if (kindRow) kindRow.hidden = currentFmtTab !== "quotation";
    const stSel = $("fmtStyleSelect"); if (stSel) { const showStyle = currentFmtTab !== "quotation"; stSel.hidden = !showStyle; if (stSel.previousElementSibling) stSel.previousElementSibling.hidden = !showStyle; }
    if (propPrev && isJob) propPrev.hidden = true;
    if (docPrev) docPrev.hidden = isJob;
    if (jobPrev) jobPrev.hidden = !isJob;
  }
  function setFmtTab(tab) {
    if (tab !== "invoice" && tab !== "quotation" && tab !== "job") return;
    if (tab === currentFmtTab) { updateFmtTabButtons(); if (tab === "job") applyJobFormatPreview(jobFormatFromInputs()); return; }
    if (currentFmtTab === "job") fmtDrafts.job = jobFormatFromInputs();
    else fmtDrafts[currentFmtTab] = formatFromInputs();
    currentFmtTab = tab;
    if (tab === "job") {
      if (!fmtDrafts.job) fmtDrafts.job = Object.assign(jobFormatDefaults(), bizDB.jobFormat || {});
      fillJobFormatInputs(fmtDrafts.job);
      updateFmtTabButtons();
      applyJobFormatPreview(fmtDrafts.job);
      return;
    }
    if (!fmtDrafts[tab]) fmtDrafts[tab] = Object.assign(docFormatDefaults(), (tab === "quotation" ? bizDB.quoteFormat : bizDB.docFormat) || {});
    fillFormatInputs(fmtDrafts[tab]);
    updateFmtTabButtons();
    applyFormatPreview(fmtDrafts[tab]);
  }
  function loadDocFormatInputs() {
    if (!bizDB) return;
    fmtDrafts.invoice = Object.assign(docFormatDefaults(), bizDB.docFormat || {});
    fmtDrafts.quotation = Object.assign(docFormatDefaults(), bizDB.quoteFormat || bizDB.docFormat || {});
    fmtDrafts.job = Object.assign(jobFormatDefaults(), bizDB.jobFormat || {});
    currentFmtTab = "invoice";
    fillFormatInputs(fmtDrafts.invoice);
    updateFmtTabButtons();
    applyFormatPreview(fmtDrafts.invoice);
  }
  (function bindFormatControls() {
    const ids = ["fmtAccentInput", "fmtFontSelect", "fmtLayoutSelect", "fmtTitleSize", "fmtBodySize", "fmtLogoSize", "fmtShowLogo", "fmtShowDiscount", "fmtShowTax", "fmtShowDue", "fmtShowNotes", "fmtShowDesc", "fmtShowTerms", "fmtShowSign", "fmtFooterInput", "fmtPhoneInput", "fmtTitleTextInput", "fmtDescInput", "fmtCustomerLabelInput", "fmtTermsTitleInput", "fmtTermsInput", "fmtSignTextInput", "fmtStyleSelect", "fmtSubjectLabelInput", "fmtSubjectInput", "fmtValidLabelInput", "fmtModelLabelInput", "fmtAboutTitleInput", "fmtAboutTextInput", "fmtProductDetailsTitleInput", "fmtSpecsTitleInput", "fmtDetailsLabelInput", "fmtPricingTitleInput", "fmtItemLabelInput", "fmtQtyLabelInput", "fmtRateLabelInput", "fmtAmountLabelInput", "fmtUnitPriceLabelInput", "fmtTotalAmountLabelInput", "fmtSubtotalLabelInput", "fmtDiscountLabelInput", "fmtTaxLabelInput", "fmtGrandTotalLabelInput", "fmtCurrencyInput", "fmtPriceNoteInput", "fmtBankTitleInput", "fmtBankTextInput", "fmtClosingTitleInput", "fmtClosingTextInput", "fmtSignOffInput", "fmtChequeNoteInput", "fmtWhyTitleInput", "fmtWhyTextInput", "fmtChequePreInput", "fmtChequeNameInput", "fmtNameColorInput", "fmtTitleColorInput", "fmtValueColorInput", "fmtBorderColorInput", "fmtLineColorInput", "fmtHeadBgInput", "fmtHeadTextInput", "fmtShowLHInput", "fmtShowAboutInput", "fmtShowWhyInput", "fmtShowClosingInput", "fmtShowChequeInput", "fmtShowPreparedSigInput", "fmtSigCustInput", "fmtSpecUpperInput", "fmtSpecLinesInput", "fmtShowDetailsHeadInput", "fmtSigLabelInput", "fmtCustSigLabelInput", "fmtSigNameInput", "fmtLapValidInput", "fmtSpecKeysInput", "fmtAccValidInput", "fmtAccDetailsTitleInput", "fmtAccCustLabelInput", "fmtAccSummaryTitleInput", "fmtAccTermsTitleInput", "fmtAccBankTitleInput", "fmtAccQtyLabelInput", "fmtAccDescLabelInput", "fmtAccUnitLabelInput", "fmtAccTotalLabelInput", "fmtAccDiscountLabelInput", "fmtAccGrandLabelInput", "fmtAccNoLabelInput", "fmtAccDateLabelInput", "fmtAccValidLabelInput", "fmtAccBankNameLabelInput", "fmtAccBankAccLabelInput", "fmtAccBankNoLabelInput", "fmtAccBankNameInput", "fmtAccBankAccInput", "fmtAccBankNoInput", "fmtAccTermsInput", "fmtAccAboutTitleInput", "fmtAccAboutTextInput", "fmtEmailSubInput", "fmtEmailBodyInput"];
    ids.forEach(id => {
      const node = $(id);
      if (!node) return;
      node.addEventListener("input", () => applyFormatPreview(formatFromInputs()));
      node.addEventListener("change", () => applyFormatPreview(formatFromInputs()));
    });
    document.querySelectorAll(".fmtSwatch").forEach(sw => {
      sw.addEventListener("click", () => {
        $("fmtAccentInput").value = sw.dataset.color;
        applyFormatPreview(formatFromInputs());
      });
    });
    ["coNameInput", "coAddressInput", "coPhoneInput", "coEmailInput"].forEach(id => {
      const node = $(id);
      if (node) node.addEventListener("input", () => applyFormatPreview(formatFromInputs()));
    });
    const jobFmtIds = ["jobFmtAccentInput", "jobFmtFontSelect", "jobFmtLayoutSelect", "jobFmtTitleSize", "jobFmtBodySize", "jobFmtLogoSize", "jobFmtShowLogo", "jobFmtShowFooter", "jobFmtFooterInput", "jobFmtPhoneInput", "jobFmtTitleTextInput", "jobFmtSubtitleInput", "jobFmtShowTitle", "jobFmtShowSubtitle"];
    jobFmtIds.forEach(id => {
      const node = $(id);
      if (!node) return;
      node.addEventListener("input", () => applyJobFormatPreview(jobFormatFromInputs()));
      node.addEventListener("change", () => applyJobFormatPreview(jobFormatFromInputs()));
    });
    document.querySelectorAll(".fmtJobSwatch").forEach(sw => {
      sw.addEventListener("click", () => {
        $("jobFmtAccentInput").value = sw.dataset.color;
        applyJobFormatPreview(jobFormatFromInputs());
      });
    });
    ["jobTechniciansInput", "jobRulesInput"].forEach(id => {
      const node = $(id);
      if (node) node.addEventListener("input", () => { if (currentFmtTab === "job") applyJobFormatPreview(jobFormatFromInputs()); });
    });
    document.querySelectorAll(".jobFmtSecTitleInput, .jobFmtShowSectionInput").forEach(node => {
      node.addEventListener("input", () => applyJobFormatPreview(jobFormatFromInputs()));
      node.addEventListener("change", () => applyJobFormatPreview(jobFormatFromInputs()));
    });
    [["fmtTitleSize", "fmtTitleSizeNum"], ["fmtBodySize", "fmtBodySizeNum"], ["fmtLogoSize", "fmtLogoSizeNum"], ["fmtCompanySize", "fmtCompanySizeNum"]].forEach(pair => {
      const rng = $(pair[0]), num = $(pair[1]);
      if (!rng || !num) return;
      num.addEventListener("input", () => { const v = parseFloat(num.value); if (isNaN(v)) return; rng.value = Math.max(parseFloat(rng.min), Math.min(parseFloat(rng.max), v)); applyFormatPreview(formatFromInputs()); });
      num.addEventListener("change", () => { num.value = rng.value; });
    });
    [["jobFmtTitleSize", "jobFmtTitleSizeNum"], ["jobFmtBodySize", "jobFmtBodySizeNum"], ["jobFmtLogoSize", "jobFmtLogoSizeNum"]].forEach(pair => {
      const rng = $(pair[0]), num = $(pair[1]);
      if (!rng || !num) return;
      num.addEventListener("input", () => { const v = parseFloat(num.value); if (isNaN(v)) return; rng.value = Math.max(parseFloat(rng.min), Math.min(parseFloat(rng.max), v)); if (currentFmtTab === "job") applyJobFormatPreview(jobFormatFromInputs()); });
      num.addEventListener("change", () => { num.value = rng.value; });
    });
    window.addEventListener("resize", () => { fitJobPreview(); fitProposalPreview(); });
  })();
  document.querySelectorAll("[data-fmt-tab]").forEach(btn => {
    btn.addEventListener("click", () => setFmtTab(btn.dataset.fmtTab));
  });
  $("fmtSaveBtn").addEventListener("click", () => {
    if (!requirePerm("settings", "change the document format")) return;
    if (currentFmtTab === "job") fmtDrafts.job = jobFormatFromInputs();
    else fmtDrafts[currentFmtTab] = formatFromInputs();
    bizDB.docFormat = Object.assign(docFormatDefaults(), fmtDrafts.invoice || {});
    bizDB.quoteFormat = Object.assign(docFormatDefaults(), fmtDrafts.quotation || {});
    bizDB.jobFormat = Object.assign(jobFormatDefaults(), fmtDrafts.job || getJobFormat());
    saveBizDB();
    if (currentFmtTab === "job") applyJobFormatPreview(bizDB.jobFormat);
    else applyFormatPreview(fmtDrafts[currentFmtTab]);
    showToast(currentFmtTab === "job"
      ? "Formats saved \u2014 the Job Note format is saved separately from Invoice and Quotation."
      : "Formats saved \u2014 Invoice and Quotation formats are separate and print on A4.");
  });

  $("loadQuotationStyleBtn").addEventListener("click", () => {
    if (!requirePerm("settings", "change the document format")) return;
    if (currentFmtTab !== "quotation") setFmtTab("quotation");
    const preset = {
      style: "proposal", accent: "#BF8F00", bodySize: 12, logoSize: 36, font: "Calibri",
      nameColor: "#323E4F", titleColor: "#323E4F", valueColor: "#262626", borderColor: "#000000", lineColor: "#bfbfbf", headBgColor: "#ffffff", headTextColor: "#000000",
      subjectLabelText: "Subject", subjectText: "LAPTOP SUPPLY PROPOSAL", validLabelText: "Valid Until:", customerLabel: "Prepared For:", lapValidText: "7 Days",
      aboutTitle: "ABOUT US",
      aboutText: "Laptopcare.lk stands proudly as one of the leading laptop resellers in Sri Lanka, offering a carefully curated and unique collection of Brand New laptops to suit every need and budget. Whether you are a student, business professional, creative designer, or gamer, we provide high-performance devices from globally recognized brands, ensuring reliability, durability, and value for money.\nAt Laptopcare.lk, customer satisfaction is at the heart of everything we do. We are committed to delivering top-notch service to our valued customers, guiding you to find the perfect laptop that matches your requirements.\nWhat sets us apart is our Dedicated service center, located right next to our showroom. Our experienced technicians are always ready to provide professional repairs, upgrades, and maintenance services, ensuring your device performs at its best long after your purchase.\nWith a strong reputation built on trust, quality, and exceptional after-sales support, Laptopcare.lk continues to be a preferred choice for customers across Sri Lanka seeking dependable laptops and expert service under one roof.\nOur commitment is simple: Quality • Trust • Customer Satisfaction",
      whyTitle: "WHY CHOOSE US", whyText: "Genuine Products with Warranty\nCompetitive Market Pricing\nReliable After-Sales Support",
      productDetailsTitle: "PRODUCT DETAILS", modelLabelText: "MODEL:", specsTitle: "TECHNICAL SPECIFICATIONS", detailsLabelText: "DETAILS",
      pricingTitle: "PRICING SUMMARY", itemLabel: "Description", unitPriceLabel: "Unit Price", qtyLabel: "Qty", amountLabel: "Total", totalAmountLabel: "Total Amount", subtotalLabel: "Subtotal", discountLabel: "Discount", taxLabel: "Tax", currencyLabel: "LKR",
      priceNoteText: "✔ All prices are inclusive of applicable charges — no hidden costs.",
      bankTitle: "BANK DETAILS",
      bankText: "",
      closingTitle: "CLOSING NOTE",
      closingText: "We hope this quotation meets your requirements. We look forward to providing you with high-quality IT solutions tailored to your needs.\nFor any clarification or assistance, please feel free to contact us.",
      signOffText: "Best Regards,", chequeNoteText: "", chequePreText: "Note: Cheques should be drawn in favor of", chequeNameText: "",
      showLH: true, showAbout: true, showWhy: true, showClosing: true, showCheque: true, showPreparedSig: true, sigCust: false,
      sigLabel: "Prepared by", custSigLabel: "Customer acceptance", sigName: "", specUpper: true, specLines: true, showDetailsHead: true,
      specKeysText: "Processor\nMemory\nStorage\nGraphics\nDisplay\nWireless\nKeyboard\nCamera\nAudio\nPorts\nBattery\nAdapter\nWeight\nOperating System\nHardware Warranty\nService Warranty\nFree",
      accValidText: "03 Days", accDetailsTitle: "Quotation Details", accCustLabel: "Customer Name :", accSummaryTitle: "Summary", accTermsTitle: "Terms & Conditions", accBankTitle: "Bank Details",
      accQtyLabel: "Qty", accDescLabel: "Description", accUnitLabel: "Unit Price", accTotalLabel: "Line Total", accDiscountLabel: "Discount", accGrandLabel: "Total",
      accNoLabel: "Quotation No:", accDateLabel: "Date:", accValidLabel: "Valid Until:",
      accBankNameLabel: "Bank Name:", accBankAccLabel: "Account Name:", accBankNoLabel: "Account Number:",
      accBankName: "Commercial Bank", accBankAcc: "LAPTOPCARE (PVT) LTD.", accBankNo: "1000289938",
      accTermsText: "Prices are valid until the expiry date mentioned above\nGoods once sold are not returnable unless defective\nWarranty available as per product category\nPayment: Cash / Bank Transfer",
      accAboutTitle: "DISCOVER US", accAboutText: ""
    };
    fmtDrafts.quotation = Object.assign(docFormatDefaults(), fmtDrafts.quotation || {}, preset);
    fillFormatInputs(fmtDrafts.quotation);
    applyFormatPreview(fmtDrafts.quotation);
    showToast("Quotation formats loaded like your HTML file (Laptop + Accessories) — edit any text you like, then Save Formats.");
  });

  // accessories banner upload + proposal preview kind switch
  $("fmtAccBannerInput").addEventListener("change", () => {
    const file = $("fmtAccBannerInput").files && $("fmtAccBannerInput").files[0];
    if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      const im = new Image();
      im.onload = () => {
        const sc = Math.min(1, 1100 / im.width);
        const c = document.createElement("canvas");
        c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        fmtAccBannerData = c.toDataURL("image/png");
        const bp = $("fmtAccBannerPreviewEl"); if (bp) { bp.src = fmtAccBannerData; bp.hidden = false; }
        applyFormatPreview(formatFromInputs());
      };
      im.src = rd.result;
    };
    rd.readAsDataURL(file);
  });
  $("fmtAccBannerRemoveBtn").addEventListener("click", () => {
    fmtAccBannerData = "";
    const bp = $("fmtAccBannerPreviewEl"); if (bp) { bp.hidden = true; bp.src = ""; }
    $("fmtAccBannerInput").value = "";
    applyFormatPreview(formatFromInputs());
  });
  $("fmtPreviewKindSelect").addEventListener("change", () => { if (currentFmtTab === "quotation") renderProposalPreview(formatFromInputs()); });

  function setSettingsTab(tab) {
    const panels = { editor: "settingsPanelEditor", company: "settingsPanelCompany", profile: "settingsPanelProfile", backup: "settingsPanelBackup", moreformats: "settingsPanelMoreformats" };
    Object.keys(panels).forEach(k => { const p = $(panels[k]); if (p) p.hidden = k !== tab; });
    document.querySelectorAll("[data-settings-tab]").forEach(b => {
      const on = b.dataset.settingsTab === tab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    if (tab === "editor") { if (typeof fitJobPreview === "function") fitJobPreview(); }
    if (tab === "moreformats") { if (typeof fillOtherFormats === "function") fillOtherFormats(); if (typeof fillSlipFormats === "function") fillSlipFormats(); }
  }
  document.querySelectorAll("[data-settings-tab]").forEach(b => b.addEventListener("click", () => setSettingsTab(b.dataset.settingsTab)));

  function prefsKey() { return "dashboard_prefs_" + (currentUser ? currentUser.email : "guest"); }
  function loadPrefs() {
    let prefs = { notif: true, summary: false };
    try { prefs = Object.assign(prefs, JSON.parse(localStorage.getItem(prefsKey())) || {}); } catch (e) {}
    $("prefNotifInput").checked = !!prefs.notif;
    $("prefSummaryInput").checked = !!prefs.summary;
  }
  function savePrefs() {
    try {
      localStorage.setItem(prefsKey(), JSON.stringify({
        notif: $("prefNotifInput").checked,
        summary: $("prefSummaryInput").checked
      }));
    } catch (e) {}
  }
  $("prefNotifInput").addEventListener("change", () => { savePrefs(); showToast("Preferences saved."); });
  $("prefSummaryInput").addEventListener("change", () => { savePrefs(); showToast("Preferences saved."); });

  $("profileFormEl").addEventListener("submit", (e) => {
    e.preventDefault();
    const newName = $("settingsNameInput").value.trim();
    if (newName.length < 2) { showToast("Please enter your full name."); $("settingsNameInput").focus(); return; }
    const users = loadUsers().map(u => u.email === currentUser.email ? Object.assign({}, u, { name: newName }) : u);
    saveUsers(users);
    currentUser.name = newName;
    paintUser();
    showToast("Profile updated.");
  });

  $("exportDbBtn").addEventListener("click", () => {
    if (!requirePerm("export", "export data")) return;
    const payload = { app: "business-dashboard-backup", exportedAt: new Date().toISOString(), bizDB: bizDB };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "business-backup-" + todayStr(0) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 800);
    showToast("Backup downloaded.");
  });
  $("importDbBtn").addEventListener("click", () => $("importDbInput").click());
  $("importDbInput").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !parsed.bizDB || !Array.isArray(parsed.bizDB.invoices)) {
          showToast("That file is not a valid backup.");
          return;
        }
        bizDB = normalizeDB(parsed.bizDB);
        saveBizDB();
        loadCompanyInputs();
        loadDocFormatInputs();
        paintCompanyLogos();
        resetAllEditors();
        renderAllBusiness();
        showToast("Backup imported — welcome back to your data.");
      } catch (err) {
        showToast("Could not read that backup file.");
      }
    };
    reader.readAsText(file);
  });

  // ================= left-panel canvas animation =================
  (function initAnimation() {
    const panel = $("brandPanelEl");
    const canvas = $("animCanvas");
    if (!panel || !canvas) return;
    const ctx = canvas.getContext("2d");
    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    let W = 0, H = 0, particles = [];
    let mouse = { x: -9999, y: -9999 };
    let t = 0;

    function resize() {
      const r = panel.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return;
      W = r.width; H = r.height;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const count = Math.max(26, Math.min(85, Math.round(W * H / 16000)));
      particles = [];
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.42,
          vy: (Math.random() - 0.5) * 0.42,
          r: Math.random() * 1.9 + 0.6,
          hue: Math.random() < 0.55 ? "167,139,250" : (Math.random() < 0.6 ? "103,232,249" : "240,171,252")
        });
      }
    }

    panel.addEventListener("mousemove", (e) => {
      const r = panel.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    });
    panel.addEventListener("mouseleave", () => { mouse.x = -9999; mouse.y = -9999; });
    window.addEventListener("resize", resize);

    function drawWave(baseY, amp, len, speed, color, phase) {
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) {
        const y = baseY + Math.sin(x / len + t * speed + phase) * amp + Math.sin(x / (len * 0.55) + t * speed * 1.4 + phase) * amp * 0.4;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }

    function frame() {
      requestAnimationFrame(frame);
      if (!dashboardAppEl.hidden) return;
      if (canvas.clientWidth !== Math.round(W) || canvas.clientHeight !== Math.round(H)) resize();
      if (W < 10) return;
      t += 0.016;
      ctx.clearRect(0, 0, W, H);

      drawWave(H * 0.90, 10, 95, 0.9, "rgba(103,232,249,0.10)", 0);
      drawWave(H * 0.94, 8, 70, 1.25, "rgba(167,139,250,0.14)", 2.1);

      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const dx = a.x - b.x, dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 120 * 120) {
            ctx.strokeStyle = "rgba(196,181,253," + (0.20 * (1 - Math.sqrt(d2) / 120)).toFixed(3) + ")";
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        const mdx = a.x - mouse.x, mdy = a.y - mouse.y;
        const md = Math.sqrt(mdx * mdx + mdy * mdy);
        if (md < 150) {
          ctx.strokeStyle = "rgba(103,232,249," + (0.45 * (1 - md / 150)).toFixed(3) + ")";
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        }
      }

      for (const p of particles) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < -6) p.x = W + 6; else if (p.x > W + 6) p.x = -6;
        if (p.y < -6) p.y = H + 6; else if (p.y > H + 6) p.y = -6;
        const tw = 0.62 + 0.38 * Math.sin(t * 2.2 + p.x * 0.05);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(" + p.hue + "," + (0.85 * tw).toFixed(3) + ")";
        ctx.shadowColor = "rgba(" + p.hue + ",0.9)";
        ctx.shadowBlur = 7;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    resize();
    requestAnimationFrame(frame);
  })();

  // ================= init =================
  (async () => {
    normalizeUsers();
    const session = loadSession();
    if (session && session.token) {
      const resumed = await resumeServerSession(session);
      if (resumed) return;
      if (session && findUser(session.email)) showDashboard({ name: session.name, email: session.email });
      else setMode("login");
      return;
    }
    if (session && findUser(session.email)) {
      showDashboard({ name: session.name, email: session.email });
    } else {
      setMode("login");
    }
  })();
