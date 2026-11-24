/* Quotr redesign — interactive prototype (vanilla JS, no build step). Not production code. */
(() => {
  const KEY = "quotr-proto-v5";
  let S = load();
  const ui = { failNext: false, jobFilter: "active", jobQ: "", estView: "area", open: {}, range: "month", rateTab: "overview", matQ: "", matNeed: false, contactsTab: "customers" };

  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.jobs) return s; } catch (e) {} return window.QUOTR_SEED(); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nzd = new Intl.NumberFormat("en-NZ", { style: "currency", currency: "NZD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nzd0 = new Intl.NumberFormat("en-NZ", { style: "currency", currency: "NZD", maximumFractionDigits: 0 });
  const $$ = (n) => (n == null ? "—" : nzd.format(n));
  const $0 = (n) => (n == null ? "—" : nzd0.format(n));
  const pct = (m) => `${(m * 100).toFixed(1)}%`;
  const job = (id) => S.jobs.find((j) => j.id === id);
  const STATUS = { lead: ["Lead", "lead"], estimating: ["Estimating", "estimating"], pricing: ["Pricing", "pricing"], quote: ["Quote draft", "quote"], sent: ["Quote sent", "sent"], won: ["Won", "won"], lost: ["Lost", "lost"] };
  const pill = (st) => `<span class="pill ${STATUS[st][1]}">${STATUS[st][0]}</span>`;
  const SRC = { mine: ["Your rate", "mine"], bench: ["Quotr benchmark", "bench"], quote: ["Subbie price", "sub"], need: ["Needs a price", "need"] };

  const I = {
    today: '<path d="M3 10.5 12 3l9 7.5V21H3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 21v-6h6v6" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    jobs: '<rect x="3" y="7" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    rates: '<path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    people: '<circle cx="9" cy="8" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.8a3.3 3.3 0 0 1 0 6.4M18 14.8c1.9.7 3 2.5 3.5 5.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    gear: '<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 21h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    x: '<path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    chev: '<path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    back: '<path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    search: '<circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m13.5 6.5 4 4" stroke="currentColor" stroke-width="1.8"/>',
    alert: '<path d="M12 8v5M12 16.5v.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  };
  const ic = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
  const mark = `<svg class="brand-mark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8" fill="none" stroke="#242723" stroke-width="3.2"/><circle cx="19.2" cy="19.2" r="3" fill="#ff790a"/></svg>`;

  // ---------- money model: ONE calculation used everywhere ----------
  // Cost = qty × cost rate. Sell (client price) = qty × your sell rate, else labour charge-out, else cost ÷ (1 − job margin).
  // Labour hours = scope × productivity × site-conditions factor.
  const COND = {
    access: ["Site access", [["Normal", 0], ["Difficult", 0.1]]],
    carry: ["Carry distance", [["Under 30 m", 0], ["Over 30 m", 0.05]]],
    hours: ["Working hours", [["No restrictions", 0], ["Restricted", 0.05]]],
    occupied: ["People living or working on site", [["No", 0], ["Yes", 0.05]]],
    protection: ["Protect existing finishes", [["No", 0], ["Yes", 0.03]]],
    hazard: ["Hazardous materials", [["None known", 0], ["Suspected", 0]]],
  };
  function condFactor(j) { if (!j.cond) return 1; return +(1 + Object.entries(COND).reduce((s, [k, [, opts]]) => s + ((opts.find((o) => o[0] === j.cond[k]) || [0, 0])[1]), 0)).toFixed(2); }
  function applyCond(j) { const f = condFactor(j); j.areas.forEach((a) => a.lines.forEach((l) => { if (l.kind === "labour") l.cf = f; })); j._cf = true; }
  function lineQty(l) { return l.kind === "labour" ? +(l.scope * l.prod * (l.cf || 1)).toFixed(2) : l.qty; }
  function lineUnit(l) { return l.kind === "labour" ? "h" : l.unit; }
  function lineCost(l) { if (l.excluded) return 0; if (l.rate == null) return null; return +(lineQty(l) * l.rate).toFixed(2); }
  function sellOf(cost, m) { return cost == null ? null : +(cost / (1 - m)).toFixed(2); }
  function sellBasis(l) {
    if (l.sellRate != null) return { rate: l.sellRate, how: "set", label: "Your sell rate" };
    if (l.kind === "labour" && !l.useMargin) { const r = S.labour.find((x) => x.id === l.role); if (r && r.charge != null) return { rate: r.charge, how: "charge", label: `${r.role} charge-out` }; }
    return { rate: null, how: "margin", label: "Job margin" };
  }
  function lineSell(l, m) { if (l.excluded) return 0; const c = lineCost(l); if (c == null) return null; const b = sellBasis(l); return b.rate != null ? +(lineQty(l) * b.rate).toFixed(2) : sellOf(c, m); }
  function lineMargin(l, m) { const c = lineCost(l), s = lineSell(l, m); return s ? (s - c) / s : null; }
  function areaTotals(a, m) {
    let cost = 0, sell = 0, need = 0, mat = 0, lab = 0, sub = 0, hrs = 0, opt = 0, own = 0;
    a.lines.forEach((l) => { if (l.excluded) return; const c = lineCost(l); if (c == null) { need++; return; }
      if (l.optional) { opt += lineSell(l, m); return; }
      const s = lineSell(l, m); cost += c; sell += s; if (sellBasis(l).how !== "margin") own++;
      if (l.kind === "material") mat += c; else if (l.kind === "labour") { lab += c; hrs += lineQty(l); } else sub += c; });
    return { cost: +cost.toFixed(2), sell: +sell.toFixed(2), need, mat, lab, sub, hrs, opt: +opt.toFixed(2), own };
  }
  function varTotals(j, v) {
    let cost = 0, ex = 0, need = 0; (v.lines || []).forEach((l) => { const c = lineCost(l); if (c == null) { need++; return; } cost += c; ex += lineSell(l, j.margin); });
    if (!v.lines) ex = v.amount || 0;
    ex = +ex.toFixed(2); const gst = +(ex * S.company.gst).toFixed(2);
    return { cost: +cost.toFixed(2), ex, gst, inc: +(ex + gst).toFixed(2), m: ex ? (ex - cost) / ex : 0, need, n: (v.lines || []).length };
  }
  function ledger(j) {
    let cost = 0, sell = 0, need = 0, mat = 0, lab = 0, sub = 0, hrs = 0, opt = 0, own = 0;
    j.areas.forEach((a) => { const t = areaTotals(a, j.margin); cost += t.cost; sell += t.sell; need += t.need; mat += t.mat; lab += t.lab; sub += t.sub; hrs += t.hrs; opt += t.opt; own += t.own; });
    const ex = +sell.toFixed(2), gst = +(ex * S.company.gst).toFixed(2), inc = +(ex + gst).toFixed(2);
    const m = ex ? (ex - cost) / ex : j.margin;
    const varAcc = j.variations.filter((v) => v.status === "accepted").reduce((s, v) => s + varTotals(j, v).ex, 0);
    return { cost: +cost.toFixed(2), m, target: j.margin, profit: +(ex - cost).toFixed(2), ex, gst, inc, need, mat, lab, sub, hrs, varAcc: +varAcc.toFixed(2), opt: +opt.toFixed(2), own };
  }
  function checks(j) {
    const need = j.areas.flatMap((a) => a.lines.filter((l) => l.rate == null && !l.excluded).map((l) => ({ t: `${l.desc} needs a price`, a: "line", id: l.id })));
    const qs = j.answers.filter((x) => !x[1]).map((x) => ({ t: `Answer: ${x[0]}`, a: "details" }));
    const cond = j.cond ? Object.entries(COND).filter(([k]) => !j.cond[k]).map(([, [lbl]]) => ({ t: `Site condition not set: ${lbl}`, a: "cond" })) : [];
    const haz = j.cond && j.cond.hazard === "Suspected" ? [{ t: "Hazardous materials suspected: testing and removal are excluded until confirmed", a: "cond" }] : [];
    const bench = j.areas.flatMap((a) => a.lines.filter((l) => l.src === "bench" && !l.excluded)).length;
    return { attention: [...need, ...qs, ...cond, ...haz], notices: bench ? [{ t: `${bench} line${bench > 1 ? "s use" : " uses"} Quotr benchmark rates — check them against your supplier`, a: "bench" }] : [] };
  }
function stageInfo(j) {
    const L = ledger(j), hasLines = j.areas.length > 0;
    const detailsOk = !!(j.site && j.answers.every((a) => a[1]));
    const after = ["sent", "won", "lost"].includes(j.status);
    return {
      details: detailsOk ? ["done", "Complete"] : ["attn", `${j.answers.filter((a) => !a[1]).length + (j.site ? 0 : 1)} to answer`],
      estimate: !hasLines ? ["todo", "Not generated"] : L.need ? ["attn", `${L.need} need${L.need > 1 ? "" : "s"} a price`] : ["done", "All priced"],
      price: !hasLines ? ["locked", "After estimate"] : j.reviewed ? ["done", `${pct(L.m)} margin`] : ["todo", "Set your margin"],
      quote: j.status === "won" ? ["done", "Accepted"] : j.status === "sent" ? ["done", "Sent"] : j.status === "lost" ? ["done", "Lost"] : j.reviewed && !L.need ? ["todo", "Ready to send"] : ["locked", "After pricing"],
      locked: after,
    };
  }
  function nextMove(j) {
    const L = ledger(j), si = stageInfo(j);
    if (j.status === "lead") return { label: "Answer job questions", why: si.details[1], to: `#/jobs/${j.id}/details` };
    if (!j.areas.length) return { label: "Generate estimate", why: "Job details are ready", to: `#/jobs/${j.id}/estimate` };
    if (L.need) return { label: `Add ${L.need} missing price${L.need > 1 ? "s" : ""}`, why: "Estimate is incomplete", to: `#/jobs/${j.id}/estimate` };
    if (!j.reviewed) return { label: "Check price & margin", why: "Estimate fully priced", to: `#/jobs/${j.id}/price` };
    if (j.status === "pricing" || j.status === "quote") return { label: "Send quote", why: "Pricing reviewed", to: `#/jobs/${j.id}/quote` };
    if (j.status === "sent") return { label: "Follow up", why: `Sent ${j.sentDays || 0} days ago${j.quote && j.quote.viewed ? " · viewed" : ""}`, to: `#/jobs/${j.id}/quote` };
    if (j.status === "won") { const d = j.variations.find((v) => v.status === "draft"); return d ? { label: "Send variation", why: d.title, to: `#/jobs/${j.id}/variations` } : { label: "View contract", why: "Accepted", to: `#/jobs/${j.id}/variations` }; }
    return { label: "View job", why: "Closed", to: `#/jobs/${j.id}/quote` };
  }

  // ---------- shell ----------
  const NAV = [["today", "Today", "today"], ["jobs", "Jobs", "jobs"], ["rates", "Rates", "rates"], ["analytics", "Analytics", "chart"], ["contacts", "Contacts", "people"]];
  function shell(route, inner) {
    const sec = route[0] || "today";
    const navItem = ([k, label, icon]) => `<a class="nav-item" href="#/${k}" ${sec === k ? 'aria-current="page"' : ""}>${ic(icon)}<span>${label}</span>${k === "jobs" ? `<span class="nav-count" title="Jobs needing action">${S.jobs.filter((j) => !["won", "lost"].includes(j.status)).length}</span>` : ""}</a>`;
    return `
    <div class="app">
      <nav class="nav" aria-label="Main">
        <a class="brand" href="#/today">${mark}<span>Quotr</span></a>
        <button class="btn primary nav-new" data-a="new-job">${ic("plus", 18)} New job</button>
        ${NAV.map(navItem).join("")}
        <div class="nav-group">Business</div>
        <a class="nav-item" href="#/settings/company" ${sec === "settings" ? 'aria-current="page"' : ""}>${ic("gear")}<span>Settings</span></a>
        <div class="nav-foot">
          <a class="nav-item" href="#" data-a="notes">${ic("bell")}<span>Notifications</span><span class="nav-count">${S.notes.length}</span></a>
          <a class="nav-item" href="#/system">${ic("rates")}<span>Design system</span></a>
          <div class="who"><span class="avatar">SW</span><div><b style="font-size:14px">${esc(S.user.name)}</b><small>${esc(S.company.trading)}</small></div></div>
        </div>
      </nav>
      <div class="main">
        <header class="topbar"><a class="brand" href="#/today">${mark}<span>Quotr</span></a>
          <button class="iconbtn" data-a="notes" aria-label="Notifications, ${S.notes.length} new">${ic("bell")}</button></header>
        <main id="content" tabindex="-1">${inner}</main>
      </div>
      <nav class="tabbar" aria-label="Main">
        <a href="#/today" ${sec === "today" ? 'aria-current="page"' : ""}>${ic("today", 22)}Today</a>
        <a href="#/jobs" ${sec === "jobs" ? 'aria-current="page"' : ""}>${ic("jobs", 22)}Jobs</a>
        <button class="tab-new" data-a="new-job"><span class="plus">${ic("plus", 22)}</span>New job</button>
        <a href="#/rates" ${sec === "rates" ? 'aria-current="page"' : ""}>${ic("rates", 22)}Rates</a>
        <a href="#/more" ${["more", "analytics", "contacts", "settings", "system"].includes(sec) ? 'aria-current="page"' : ""}>${ic("menu", 22)}More</a>
      </nav>
    </div>
    <div class="proto-flag" role="note">Prototype · sample data
      <button data-a="toggle-fail" aria-pressed="${ui.failNext}">${ui.failNext ? "Next action fails: on" : "Simulate failure"}</button>
      <button data-a="reset">Reset</button></div>`;
  }

  // ---------- TODAY ----------
  // One focus (Up next), a glanceable pipeline, everything else light. New job lives in the nav / tab bar only.
  function vToday() {
    const active = S.jobs.filter((j) => !["won", "lost"].includes(j.status));
    const order = { pricing: 1, quote: 1, estimating: 2, sent: 3, lead: 4 };
    const moves = active.map((j) => ({ j, n: nextMove(j), L: ledger(j) })).sort((a, b) => order[a.j.status] - order[b.j.status] || b.L.inc - a.L.inc);
    const won = S.jobs.filter((j) => j.status === "won"), sent = S.jobs.filter((j) => j.status === "sent"), inPrice = S.jobs.filter((j) => ["estimating", "pricing", "quote"].includes(j.status)), leads = S.jobs.filter((j) => j.status === "lead");
    const sum = (arr) => arr.reduce((s, j) => s + (ledger(j).inc || 0), 0);
    const ready = moves.filter((m) => m.n.label === "Send quote").length, waiting = sum(sent);
    const bits = [ready ? `${ready} quote${ready > 1 ? "s" : ""} ready to send` : "", waiting ? `${$0(waiting)} waiting on clients` : "", !ready && !waiting ? `${moves.length} job${moves.length === 1 ? "" : "s"} in progress` : ""].filter(Boolean);
    const hour = new Date().getHours(), part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
    const SETUP = [["company", "Business details & GST number", "#/settings/company"], ["labour", "Labour rates for your crew", "#/rates/labour"], ["margin", "Default margin", "#/rates/margin"], ["materials", "Prices for materials you use most", "#/rates/materials?need=1"], ["branding", "Logo on your quotes", "#/settings/branding"]];
    const done = SETUP.filter(([k]) => S.setup[k]).length, nextStep = SETUP.find(([k]) => !S.setup[k]);
    const [top, ...rest] = moves;
    const hero = top ? `<section class="card upnext" aria-labelledby="un"><div class="un-head"><span class="eyebrow" id="un">Up next</span>${pill(top.j.status)}</div>
        <a class="un-body" href="#/jobs/${top.j.id}"><h2>${esc(top.j.name)}</h2><p class="meta">${esc(top.j.client)} · ${esc(top.j.suburb)}</p></a>
        <div class="un-foot"><div>${top.L.ex ? `<div class="un-fig num">${$$(top.L.inc)}</div><div class="meta">incl GST · ${esc(top.n.why)}</div>` : `<div class="meta">${esc(top.n.why)}</div>`}</div>
          <a class="btn primary un-cta" href="${top.n.to}">${esc(top.n.label)} ${ic("chev", 16)}</a></div></section>`
      : `<section class="card empty"><h3>You’re all caught up</h3><p>No jobs need you right now. Start a new job when the next enquiry comes in.</p></section>`;
    const row = ({ j, n, L }) => `<li><a class="trow" href="${n.to}"><span class="trow-dot ${STATUS[j.status][1]}" aria-hidden="true"></span><span class="trow-main"><b>${esc(j.name)}</b><span class="meta">${esc(j.client)} · ${esc(j.suburb)}${L.ex ? ` · <span class="num">${$0(L.inc)}</span>` : ""}</span></span><span class="trow-act">${esc(n.label)}${ic("chev", 16)}</span></a></li>`;
    const tile = (k, label, n, v, cls) => `<a class="ptile ${cls}" href="#/jobs?f=${k}"><span class="pt-label"><i aria-hidden="true"></i>${label}</span><span class="pt-n num">${n}</span><span class="pt-v num">${v}</span></a>`;
    const ACT = [["eye", "Viewed"], ["rates", "Price in"], ["check", "Accepted"]];
    return `<div class="page today">
      <header class="today-head"><p class="eyebrow">Good ${part}</p><h1>Kia ora, ${esc(S.user.name.split(" ")[0])}</h1><p class="sub">${bits.join(" · ")}</p></header>
      <section class="pstrip" aria-label="Pipeline">${tile("lead", "Leads", leads.length, leads.length === 1 ? "to scope" : "to scope", "t-lead")}${tile("pricing", "Pricing", inPrice.length, `${$0(sum(inPrice))}`, "t-price")}${tile("sent", '<span class="hide-phone">Quotes out</span><span class="show-phone">Sent</span>', sent.length, `${$0(waiting)}`, "t-sent")}${tile("won", "Won", won.length, `${$0(sum(won))}`, "t-won")}</section>
      <div class="today-grid">
        <div class="stack">${hero}
          ${rest.length ? `<section class="card" aria-labelledby="mv"><div class="card-head"><h2 id="mv">Also waiting</h2><a class="right meta" href="#/jobs">All jobs</a></div><ul class="trows">${rest.map(row).join("")}</ul></section>` : ""}</div>
        <div class="stack">
          ${nextStep ? `<section class="card card-pad setup-mini" aria-labelledby="su"><div class="row"><h2 id="su" style="font-size:16px" class="grow">Finish setting up</h2><span class="meta num">${done}/${SETUP.length}</span></div>
            <div class="progress" style="margin:10px 0 12px"><i style="width:${(done / SETUP.length) * 100}%"></i></div>
            <a class="setup-next" href="${nextStep[2]}"><span><span class="meta">Next</span><b>${nextStep[1]}</b></span>${ic("chev", 16)}</a>
            <details class="setup-all"><summary class="meta">All steps</summary><ol>${SETUP.map(([k, t, h]) => `<li><span class="tick ${S.setup[k] ? "done" : ""}">${S.setup[k] ? ic("check", 12) : ""}</span>${S.setup[k] ? `<span class="muted">${t}</span>` : `<a href="${h}">${t}</a>`}</li>`).join("")}</ol></details></section>` : ""}
          <section class="card" aria-labelledby="ac"><div class="card-head"><h2 id="ac">Recent activity</h2><button class="right linkbtn" data-a="notes">See all</button></div>
            <ul class="arows">${S.notes.slice(0, 3).map((x, i) => `<li><span class="a-ic" aria-hidden="true">${ic((ACT[i] || ACT[0])[0], 16)}</span><span><span class="a-t">${esc(x.t)}</span><span class="meta">${esc(x.when)}</span></span></li>`).join("")}</ul></section>
        </div></div></div>`;
  }

  // ---------- JOBS ----------
  function vJobs(params) {
    if (params.f) ui.jobFilter = params.f;
    const F = [["active", "Active"], ["lead", "Leads"], ["pricing", "Estimating & pricing"], ["sent", "Quotes out"], ["won", "Won"], ["lost", "Lost"], ["all", "All"]];
    const match = (j) => { const f = ui.jobFilter; if (f === "all") return true; if (f === "active") return !["won", "lost"].includes(j.status); if (f === "pricing") return ["estimating", "pricing", "quote"].includes(j.status); return j.status === f; };
    const q = ui.jobQ.trim().toLowerCase();
    const list = S.jobs.filter(match).filter((j) => !q || [j.name, j.client, j.suburb, j.site, j.code].join(" ").toLowerCase().includes(q));
    const count = (k) => S.jobs.filter((j) => { const o = ui.jobFilter; ui.jobFilter = k; const r = match(j); ui.jobFilter = o; return r; }).length;
    const empty = `<div class="empty"><h3>No jobs match “${esc(ui.jobQ)}”</h3><p>Search looks at job name, client, suburb, address and quote number.</p><button class="btn" data-a="clear-search">Clear search</button></div>`;
    return `<div class="page">
      <div class="page-head"><div><h1>Jobs</h1><p class="sub">Every job with its stage, value and next step.</p></div></div>
      <section class="card">
        <div class="toolbar"><label class="search"><span class="sr-only">Search jobs</span>${ic("search", 18)}<input class="inp" id="jobq" type="search" placeholder="Search client, suburb, job or Q-number" value="${esc(ui.jobQ)}"></label>
          <div class="chips" role="group" aria-label="Filter by stage">${F.map(([k, l]) => `<button class="chip" data-a="jf" data-k="${k}" aria-pressed="${ui.jobFilter === k}">${l}<span class="c">${count(k)}</span></button>`).join("")}</div></div>
        ${list.length ? `<table class="jobs"><thead><tr><th>Job</th><th>Stage</th><th class="num">Value incl GST</th><th>Next step</th><th>Updated</th></tr></thead><tbody>
          ${list.map((j) => { const L = ledger(j), n = nextMove(j); return `<tr data-href="#/jobs/${j.id}"><td><div class="jname"><a href="#/jobs/${j.id}" style="color:inherit;text-decoration:none">${esc(j.name)}</a></div><div class="meta">${esc(j.client)} · ${esc(j.suburb)} · ${j.code}</div></td>
            <td>${pill(j.status)}</td><td class="num">${L.ex ? $0(L.inc) : '<span class="muted">Not priced</span>'}${L.need && L.ex ? `<div class="meta">${L.need} line${L.need > 1 ? "s" : ""} unpriced</div>` : ""}</td>
            <td><span class="next">${esc(n.label)}</span></td><td class="meta">${esc(j.updated)}</td></tr>`; }).join("")}</tbody></table>
          <ul class="joblist-cards">${list.map((j) => { const L = ledger(j), n = nextMove(j); return `<li><a href="#/jobs/${j.id}"><div class="jc-top"><div><b>${esc(j.name)}</b><div class="meta">${esc(j.client)} · ${esc(j.suburb)}</div></div><div class="num" style="font-weight:600;text-align:right">${L.ex ? $0(L.inc) : '<span class="muted" style="font-weight:400">—</span>'}</div></div>
            <div class="jc-bot">${pill(j.status)}<span class="next">${esc(n.label)} ›</span></div></a></li>`; }).join("")}</ul>` : empty}
      </section></div>`;
  }

  // ---------- JOB WORKSPACE ----------
  // Four stages always fit on screen. Tools (subbie prices, variations) sit beside them on desktop and in the job menu on phone.
  function jobHeader(j, stage) {
    const si = stageInfo(j);
    const st = (k, n, label) => { const [state, txt] = si[k]; const locked = state === "locked"; const done = state === "done";
      return `<a class="stage ${done ? "done" : ""} ${state === "attn" ? "attn" : ""} ${locked ? "locked" : ""}" href="#/jobs/${j.id}/${k}" ${stage === k ? 'aria-current="step"' : ""}>
        <span class="dot">${done ? ic("check", 12) : locked ? ic("lock", 11) : n}</span><span class="sl">${label}<span class="st"> · ${esc(txt)}</span></span></a>`; };
    const tools = [["requests", "Subbie prices", j.requests.length], ["variations", "Variations", j.variations.length]];
    return `<header class="jobhead"><div class="jobhead-in">
      <a class="crumb" href="#/jobs">${ic("back", 14)} Jobs</a>
      <div class="jobtitle"><h1>${esc(j.name)}</h1>${pill(j.status)}${j.priority && j.priority !== "Normal" ? `<span class="pill ${j.priority === "Low" ? "plain" : "pricing"}">${esc(j.priority)}</span>` : ""}<span class="meta code">${j.code}</span>
        <div class="acts"><button class="btn sm hide-phone" data-a="edit-job" data-id="${j.id}">Edit job</button><button class="btn sm quiet job-menu" data-a="job-more" data-id="${j.id}" aria-label="Job menu: subbie prices, variations, edit job">${ic("menu", 18)}<span class="show-phone">Job</span></button></div></div>
      <div class="jobmeta">${esc(j.client)}${j.site ? " · " + esc(j.site) : ` · <button class="linkbtn" data-a="edit-job" data-id="${j.id}">Add site address</button>`}</div>
      <nav class="stages" aria-label="Job stages">${st("details", 1, "Details")}<span class="stage-sep" aria-hidden="true"></span>${st("estimate", 2, "Estimate")}<span class="stage-sep" aria-hidden="true"></span>${st("price", 3, "Price")}<span class="stage-sep" aria-hidden="true"></span>${st("quote", 4, "Quote")}
        <span class="tools-sep"></span>${tools.map(([k, l, n]) => `<a class="stage tool" href="#/jobs/${j.id}/${k}" ${stage === k ? 'aria-current="step"' : ""}>${l}${n ? ` <span class="count">${n}</span>` : ""}</a>`).join("")}</nav>
    </div></header>
    ${stage === "requests" || stage === "variations" ? `<div class="tool-head show-phone-flex"><a class="crumb" href="#/jobs/${j.id}/quote">${ic("back", 14)} Quote</a><b>${stage === "requests" ? "Subbie prices" : "Variations"}</b></div>` : ""}`;
  }
  function quoteReady(j) { const L = ledger(j); return [[!!j.client, "Client name"], [!!j.email, "Client email"], [!!j.site, "Site address"], [!L.need, "Every line priced"], [j.reviewed, "Price checked"]]; }
  // The single next step for each stage. Shown at the foot of the ledger (desktop) and in the money bar (phone).
  function nextFor(j, stage) {
    const L = ledger(j), n = L.need, s = n > 1 ? "s" : "";
    if (stage === "estimate" && !j.areas.length) return j.answers.some((a) => !a[1]) ? { label: "Answer open questions", href: `#/jobs/${j.id}/details` } : { label: "Generate estimate", a: "generate", primary: true, mobileOnly: true };
    if (stage === "estimate") return { label: "Continue to price", href: `#/jobs/${j.id}/price`, primary: !n, note: n ? `${n} line${s} still need${n > 1 ? "" : "s"} a price — you can price the rest now.` : "" };
    if (stage === "price") return n ? { label: `Fix ${n} missing price${s}`, short: `Fix ${n} price${s}`, href: `#/jobs/${j.id}/estimate`, a: "goto-need", note: "The quote needs every line priced." }
      : { label: j.reviewed ? "Go to quote" : "Price looks right — prepare quote", short: j.reviewed ? "Go to quote" : "Prepare quote", a: "prepare", primary: true, note: j.reviewed ? "" : "Changing the margin later unticks this again." };
    if (stage === "quote") { if (["pricing", "quote"].includes(j.status)) {
        if (n) return { label: `Fix ${n} price${s}`, href: `#/jobs/${j.id}/estimate`, a: "goto-need", mobileOnly: true };
        if (!j.reviewed) return { label: "Check the price", href: `#/jobs/${j.id}/price`, mobileOnly: true };
        if (!quoteReady(j).every((c) => c[0])) return { label: "Add client details", a: "edit-job", mobileOnly: true };
        return { label: "Send quote", a: "send", primary: true, mobileOnly: true }; }
      if (j.status === "sent") return { label: "Record acceptance", a: "accept", primary: true, mobileOnly: true };
      if (j.status === "won") return { label: "Add a variation", a: "new-var", primary: true, mobileOnly: true }; }
    if (stage === "variations" && j.status === "won" && !ui.curSub) return { label: "New variation", a: "new-var", primary: true, mobileOnly: true };
    if (stage === "requests" && j.areas.length) return { label: "Request a price", a: "new-req", primary: true, mobileOnly: true };
    return null;
  }
  function nextBtn(j, nx, cls, short) {
    if (!nx) return "";
    const label = short && nx.short ? nx.short : nx.label, c = `btn ${nx.primary ? "primary" : ""} ${cls}`;
    return nx.a && nx.a !== "goto-need" ? `<button class="${c}" data-a="${nx.a}" data-id="${j.id}" ${nx.disabled ? "disabled" : ""}>${esc(label)}</button>` : `<a class="${c}" href="${nx.href}" ${nx.a ? `data-a="${nx.a}"` : ""}>${esc(label)}</a>`;
  }
  function ledgerCard(j, opts = {}) {
    const L = ledger(j), tgt = S.company.margin; const contract = j.status === "won" && L.varAcc ? +((L.ex + L.varAcc) * (1 + S.company.gst)).toFixed(2) : null; const head = contract ?? L.inc;
    const nx = opts.next === undefined ? nextFor(j, ui.curStage) : opts.next;
    return `<aside class="card ledger" aria-label="Job ledger">
      <div class="lg-total"><div class="eyebrow">${contract ? "Contract incl GST" : "Client price incl GST"}</div><div class="lg-fig num">${$$(head)}</div>
        <div class="meta">${L.need ? "Priced lines only — not the full job yet" : contract ? "Accepted quote plus accepted variations" : j.status === "won" ? "Accepted contract" : "Calculated from every priced line"}</div></div>
      ${L.need ? `<div class="lg-warn">${ic("alert", 16)} <b>${L.need} line${L.need > 1 ? "s" : ""} need${L.need > 1 ? "" : "s"} a price.</b> <a href="#/jobs/${j.id}/estimate" data-a="goto-need">Show me</a></div>` : ""}
      <dl>
        <div><dt>Cost to you <span class="tag internal" title="Never shown to the client">Internal</span></dt><dd>${$$(L.cost)}</dd></div>
        <div><dt>Margin</dt><dd>${pct(L.m)} · ${$$(L.profit)}</dd></div>
        <div class="lg-sep"><dt>Price ex GST</dt><dd>${$$(L.ex)}</dd></div>
        <div><dt>GST 15%</dt><dd>${$$(L.gst)}</dd></div>
        <div><dt><b style="color:var(--ink)">${contract ? "Quote total incl GST" : "Total incl GST"}</b></dt><dd>${$$(L.inc)}</dd></div>
        ${L.varAcc ? `<div class="lg-sep"><dt>Accepted variations ex GST</dt><dd>+${$$(L.varAcc)}</dd></div>` : ""}
      </dl>
      <div class="lg-foot"><div class="row meta"><span>Margin vs your ${pct(tgt)} target</span></div>
        <div class="marginbar" aria-hidden="true"><i style="width:${Math.min(100, (L.m / 0.4) * 100)}%"></i><b style="left:${(tgt / 0.4) * 100}%"></b></div>
        ${nx && !nx.mobileOnly ? `<div style="margin-top:14px">${nextBtn(j, nx, "block")}</div>${nx.note ? `<p class="meta" style="margin-top:8px">${esc(nx.note)}</p>` : ""}` : ""}</div>
    </aside>
    <div class="ledger-mobile"><button class="lm-sum" data-a="ledger-sheet" data-id="${j.id}" aria-label="Show money breakdown">
      <small>${contract ? "Contract incl GST" : "Total incl GST"}</small><span class="lm-fig">${$$(head)}</span><small class="lm-sub">${L.need ? `<span class="lm-warn">${L.need} unpriced</span> · ` : `${pct(L.m)} margin · `}breakdown ▴</small></button>
      ${nextBtn(j, nx, "lm-next", true)}</div>`;
  }

  function vJob(id, stage, sub) {
    const j = job(id); if (!j) return `<div class="page"><div class="card empty"><h3>Job not found</h3><p>It may have been deleted.</p><a class="btn" href="#/jobs">Back to jobs</a></div></div>`;
    if (!stage) stage = nextMove(j).to.split("/").pop();
    ui.curStage = stage; ui.curSub = sub;
    const body = { details: vDetails, estimate: vEstimate, price: vPrice, quote: vQuote, variations: vVariations, requests: vRequests }[stage] || vEstimate;
    return jobHeader(j, stage) + `<div class="jobbody">${body(j, sub)}</div>`;
  }

  function lockedBanner(j) { return stageInfo(j).locked ? `<div class="banner info" style="margin-bottom:16px">${ic("lock", 18)}<div>This job’s quote was ${j.status === "won" ? "accepted" : j.status === "sent" ? "sent" : "closed"}. These figures are locked to that quote. ${j.status === "won" ? `Changes go through <a href="#/jobs/${j.id}/variations">Variations</a>.` : `To change them, <button class="linkbtn" data-a="revise" data-id="${j.id}">create a revision</button>.`}</div></div>` : ""; }

  function vDetails(j) {
    const ro = stageInfo(j).locked;
    return `<div class="grid-2"><div class="stack">${lockedBanner(j)}
      <section class="card"><div class="card-head"><h2>What the client wants</h2><div class="right"><button class="btn sm" data-a="edit-job" data-id="${j.id}" ${ro ? "disabled" : ""}>Edit</button></div></div>
        <div class="card-pad"><p>${esc(j.brief)}</p></div></section>
      <section class="card"><div class="card-head"><h2>Questions Quotr needs answered</h2><span class="right meta">${j.answers.filter((a) => a[1]).length} of ${j.answers.length} answered</span></div>
        <div class="card-pad stack">${j.answers.map((a, i) => `<label class="field"><span class="lbl">${esc(a[0])}</span>
          ${a[2] ? `<div class="seg" role="radiogroup" aria-label="${esc(a[0])}">${a[2].map((o) => `<button type="button" role="radio" data-a="answer-pick" data-id="${j.id}" data-i="${i}" data-v="${esc(o)}" aria-checked="${a[1] === o}" aria-pressed="${a[1] === o}" ${ro ? "disabled" : ""}>${esc(o)}</button>`).join("")}</div>` : `<input class="inp" data-a="answer" data-id="${j.id}" data-i="${i}" value="${esc(a[1] || "")}" placeholder="Not answered yet" ${ro ? "disabled" : ""} ${a[1] ? "" : 'aria-describedby="h' + i + '"'}>`}${a[1] ? "" : `<div class="hint" id="h${i}">Needed for an accurate estimate.</div>`}</label>`).join("")}
          ${!j.site ? `<label class="field"><span class="lbl">Site address</span><input class="inp" data-a="site" data-id="${j.id}" placeholder="e.g. 12 Example Rd, Bethlehem, Tauranga"><div class="hint">Shown on the quote. Helps with travel and access.</div></label>` : ""}
          <div class="field"><span class="lbl">Photos &amp; files</span><div class="banner info">Site photos are saved with the job. Quotr doesn’t read them yet.</div></div></div></section></div>
      <div class="stack"><section class="card card-pad"><div class="eyebrow">Next</div><h3 style="margin:6px 0 4px">${j.areas.length ? "Estimate is ready" : "Generate the estimate"}</h3>
        <p class="meta" style="margin-bottom:14px">${j.areas.length ? "Review quantities, labour and anything without a price." : "Quotr works out materials, labour and subbie work from these details."}</p>
        <a class="btn primary block" href="#/jobs/${j.id}/estimate">${j.areas.length ? "Review estimate" : "Go to estimate"}</a></section>
        <section class="card card-pad"><div class="eyebrow">Client</div><p style="margin-top:6px"><b>${esc(j.client)}</b><br><span class="meta">${esc(j.email)}</span></p></section></div></div>`;
  }

  // One line = one row: name + quantity on the left, cost and client price on the right. Detail lives in "Show working".
  function lineRow(j, a, l) {
    const c = lineCost(l), ro = stageInfo(j).locked, sb = sellBasis(l), sl = lineSell(l, j.margin), need = l.rate == null && !l.excluded;
    const flag = l.excluded ? `<span class="tag">Not included</span>` : l.optional ? `<span class="tag opt">Optional extra</span>` : need ? `<span class="tag need">Needs a price</span>` : "";
    const qtyTxt = `${lineQty(l)} ${lineUnit(l)}${l.rate != null ? ` × ${$$(l.rate)}` : ""}`;
    const costCell = need && !ro
      ? `<div class="price-in"><label class="sr-only" for="r-${l.id}">Cost rate per ${esc(lineUnit(l))} for ${esc(l.desc)}</label><span class="prefix"><em>$</em><input class="inp" id="r-${l.id}" inputmode="decimal" placeholder="Cost/${esc(lineUnit(l))}"></span><button class="btn sm primary" data-a="set-rate" data-j="${j.id}" data-l="${l.id}">Save</button></div><div class="meta" id="re-${l.id}" role="alert"></div>`
      : c == null ? "—" : $$(c);
    const how = sb.how === "set" ? " · own rate" : sb.how === "charge" ? " · charge-out" : "";
    return `<tr class="lrow ${l.excluded ? "excluded" : ""} ${l.optional ? "optional" : ""} ${need ? "needs" : ""}" id="line-${l.id}" data-j="${j.id}" data-l="${l.id}">
      <td class="c-desc"><div class="ldesc">${esc(l.desc)} ${flag}</div><div class="lsub"><span class="num">${qtyTxt}</span>${need ? "" : `<span class="dot-sep">·</span><span class="src ${SRC[l.src][1]}">${SRC[l.src][0]}</span>`}${l.clientLabel ? `<span class="dot-sep">·</span>client sees “${esc(l.clientLabel)}”` : ""}</div></td>
      <td class="c-cost num">${costCell}</td>
      <td class="c-sell num">${sl == null || l.excluded ? "—" : `<b>${$$(sl)}</b><div class="lsub">${pct(lineMargin(l, j.margin))}${how}</div>`}</td>
      <td class="c-act"><button class="row-open" data-a="work" data-j="${j.id}" data-l="${l.id}" aria-label="Show working for ${esc(l.desc)}">${ic("chev", 18)}</button></td></tr>`;
  }

  function vEstimate(j) {
    if (!j.areas.length) {
      if (ui.generating === j.id) return `<div class="grid-2"><div class="card card-pad stack" aria-busy="true"><div class="row">${'<span class="btn sm" style="box-shadow:none"><span class="spin"></span></span>'}<b>Working out materials, labour and subbie work…</b></div>
        ${[80, 60, 90, 70, 50].map((w) => `<div class="skel" style="width:${w}%"></div>`).join("")}<p class="meta">Usually under 20 seconds. You can leave this page — we’ll keep going.</p></div>${ledgerCard(j)}</div>`;
      return `<div class="grid-2"><div class="stack">${ui.genError === j.id ? `<div class="banner bad" role="alert">${ic("alert", 18)}<div><b>The estimate couldn’t be generated.</b> Your job details are saved. Check your connection and try again.</div><button class="btn sm act" data-a="generate" data-id="${j.id}">Try again</button></div>` : ""}
        <section class="card card-pad"><div class="eyebrow">Estimate</div><h2 style="margin:6px 0">Ready to estimate</h2><p class="muted" style="margin-bottom:16px">Quotr will use your job details, your rates and Quotr benchmarks to build quantities, labour hours and costs. You can change anything afterwards.</p>
          <ul class="checklist">${j.answers.map((a) => `<li><span class="x ${a[1] ? "ok" : "no"}">${ic(a[1] ? "check" : "x", 12)}</span>${esc(a[0])}: <b>${esc(a[1] || "not answered")}</b></li>`).join("")}</ul>
          <div class="row" style="margin-top:18px"><button class="btn primary" data-a="generate" data-id="${j.id}" ${j.answers.some((a) => !a[1]) ? "disabled" : ""}>Generate estimate</button>${j.answers.some((a) => !a[1]) ? `<span class="meta">Answer the open questions first. <a href="#/jobs/${j.id}/details">Go to details</a></span>` : ""}</div></section></div>${ledgerCard(j)}</div>`;
    }
    if (j.cond && !j._cf) applyCond(j);
    const L = ledger(j), q = (ui.estQ || "").toLowerCase(), ro = stageInfo(j).locked, ck = checks(j);
    const kf = { area: null, material: "material", labour: "labour", sub: "sub" }[ui.estView];
    const areas = j.areas.filter((a) => !ui.estArea || a.id === ui.estArea).map((a) => ({ a, lines: a.lines.filter((l) => (!kf || l.kind === kf) && (!q || l.desc.toLowerCase().includes(q))) })).filter((x) => x.lines.length);
    const tot = L.mat + L.lab + L.sub || 1, seg = (v, c) => `<i style="width:${(v / tot) * 100}%;background:${c}"></i>`;
    const cf = condFactor(j);
    return `<div class="grid-2"><div class="stack">${lockedBanner(j)}
      <section class="card est-summary" aria-label="Estimate summary"><div class="es-top"><div><div class="eyebrow">Estimate</div><div class="es-fig num">${$$(L.cost)} <span class="meta">cost</span></div><div class="meta">${j.areas.length} work areas · ${L.hrs.toFixed(1)} labour h${cf !== 1 ? ` (incl. +${Math.round((cf - 1) * 100)}% site conditions)` : ""}</div></div>
        ${ck.attention.length ? `<button class="es-flag" data-a="goto-checks">${ic("alert", 16)} ${ck.attention.length} to review</button>` : `<span class="es-flag ok">${ic("check", 16)} Nothing to review</span>`}</div>
        <div class="breakbar" role="img" aria-label="Materials ${$$(L.mat)}, labour ${$$(L.lab)}, subbies and hire ${$$(L.sub)}">${seg(L.mat, "#3e4938")}${seg(L.lab, "#ff790a")}${seg(L.sub, "#8a8f82")}</div>
        <div class="legend"><span><b style="background:#3e4938"></b>Materials <span class="num">${$$(L.mat)}</span></span><span><b style="background:#ff790a"></b>Labour <span class="num">${$$(L.lab)}</span></span><span><b style="background:#8a8f82"></b>Subbies &amp; hire <span class="num">${$$(L.sub)}</span></span></div></section>
      <div class="est-tools"><div class="seg" role="group" aria-label="Show">${[["area", "All"], ["material", "Materials"], ["labour", "Labour"], ["sub", "Subbies"]].map(([k, l]) => `<button data-a="ev" data-k="${k}" aria-pressed="${ui.estView === k}">${l}</button>`).join("")}</div>
        <label class="sr-only" for="estarea">Work area</label><select class="inp est-area" id="estarea"><option value="">All work areas</option>${j.areas.map((a) => `<option value="${a.id}" ${ui.estArea === a.id ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select>
        <label class="search est-search"><span class="sr-only">Search lines</span>${ic("search", 18)}<input class="inp" id="estq" type="search" placeholder="Search lines" value="${esc(ui.estQ || "")}"></label></div>
      ${areas.map(({ a, lines }) => { const t = areaTotals(a, j.margin), open = ui.open[a.id] !== false; return `<section class="card area" data-open="${open}">
        <button class="area-head" data-a="toggle-area" data-k="${a.id}" aria-expanded="${open}"><span class="chev">${ic("chev", 18)}</span><div class="grow"><h3>${esc(a.name)}</h3><div class="meta">${a.lines.length} lines · ${t.hrs.toFixed(1)} h${t.need ? ` · <b style="color:var(--warn)">${t.need} need a price</b>` : ""}</div>${a.scope ? `<div class="meta area-scope">${esc(a.scope)}</div>` : ""}</div>
          <span class="ah-tot num"><span class="meta">Cost</span> ${$$(t.cost)}<br><span class="meta">Price</span> <b>${$$(t.sell)}</b></span><span></span></button>
        <div class="area-body"><div class="client-desc"><div class="grow"><div class="eyebrow">On the quote</div><p class="${a.clientDesc ? "" : "muted"}">${a.clientDesc ? esc(a.clientDesc) : "No description yet — the client will only see the work area name."}</p></div>${ro ? "" : `<button class="btn sm quiet" data-a="area-desc" data-j="${j.id}" data-ar="${a.id}">Edit</button>`}</div>
          <table class="lines est-lines"><thead><tr><th>Item</th><th class="num">Cost</th><th class="num">Price · margin</th><th><span class="sr-only">Open</span></th></tr></thead><tbody>${lines.map((l) => lineRow(j, a, l)).join("")}</tbody></table>
          ${ro ? "" : `<div class="area-foot"><button class="btn sm quiet" data-a="add-line" data-j="${j.id}" data-ar="${a.id}">${ic("plus", 16)} Add line</button></div>`}</div></section>`; }).join("") || `<div class="card empty"><h3>No lines match</h3><p>Try another view, work area or search.</p><button class="btn" data-a="clear-est">Show everything</button></div>`}
      ${j.cond ? `<section class="card"><div class="card-head"><h2>Site conditions</h2><span class="right">${cf !== 1 ? `<span class="tag sellown">Labour +${Math.round((cf - 1) * 100)}%</span>` : `<span class="tag">No labour adjustment</span>`}${ro ? "" : `<button class="btn sm" data-a="cond" data-id="${j.id}">Edit</button>`}</span></div>
        <dl class="cond-list">${Object.entries(COND).map(([k, [lbl, opts]]) => { const o = opts.find((x) => x[0] === j.cond[k]); return `<div><dt>${lbl}</dt><dd>${esc(j.cond[k] || "Not set")}${o && o[1] ? ` <span class="meta">+${o[1] * 100}%</span>` : ""}</dd></div>`; }).join("")}</dl></section>` : ""}
      <section class="card" id="checks"><details ${ui.checksOpen ? "open" : ""}><summary class="card-head" style="cursor:pointer;list-style:none"><h2>Assumptions &amp; checks</h2><span class="right meta">${ck.attention.length} need attention · ${j.assumptions.length} assumptions · ${ck.notices.length} notice${ck.notices.length === 1 ? "" : "s"}</span></summary>
        <div class="card-pad stack">${ck.attention.length ? `<div><div class="eyebrow" style="color:var(--warn)">Needs attention</div><ul class="checklist">${ck.attention.map((c) => `<li><span class="x no">${ic("alert", 12)}</span><span class="grow">${esc(c.t)}</span>${c.a === "line" ? `<button class="linkbtn" data-a="goto-line" data-l="${c.id}">Fix</button>` : c.a === "details" ? `<a href="#/jobs/${j.id}/details">Answer</a>` : `<button class="linkbtn" data-a="cond" data-id="${j.id}">Set</button>`}</li>`).join("")}</ul></div>` : ""}
          <div><div class="eyebrow">Assumptions · shown on the quote</div><ul style="margin:6px 0 0;padding-left:18px">${j.assumptions.map((x) => `<li style="padding:2px 0">${esc(x)}</li>`).join("")}</ul></div>
          ${ck.notices.length ? `<div><div class="eyebrow">Notices</div>${ck.notices.map((c) => `<p class="meta" style="margin-top:4px">${esc(c.t)}</p>`).join("")}</div>` : ""}</div></details></section>
      <section class="card"><details><summary class="card-head" style="cursor:pointer;list-style:none"><h2>History</h2></summary><ul class="moves">${j.history.map((h) => `<li class="move" style="grid-template-columns:120px 1fr"><span class="meta">${esc(h[0])}</span><span>${esc(h[1])}</span></li>`).join("")}</ul></details></section>
    </div>${ledgerCard(j)}</div>`;
  }

  function marginSplit(j) { // cost of lines priced by job margin vs sell of lines with their own price
    let costM = 0, fixed = 0, nM = 0, nF = 0;
    j.areas.forEach((a) => a.lines.forEach((l) => { if (l.excluded || l.optional) return; const c = lineCost(l); if (c == null) return;
      if (sellBasis(l).how === "margin") { costM += c; nM++; } else { fixed += lineSell(l, j.margin); nF++; } }));
    return { costM, fixed, nM, nF };
  }
  // Price = money only. Lines are edited in the estimate; here you set the margin (or a total) and see where the money is.
  function vPrice(j) {
    if (!j.areas.length) return `<div class="card empty"><h3>Nothing to price yet</h3><p>Generate the estimate first, then set your margin here.</p><a class="btn primary" href="#/jobs/${j.id}/estimate">Go to estimate</a></div>`;
    const L = ledger(j), ro = stageInfo(j).locked, mode = ui.priceMode || "margin", sp = marginSplit(j);
    const control = mode === "margin"
      ? `<div class="mg-row"><label class="field mg-field"><span class="lbl">Margin</span><span class="suffix"><input class="inp num" id="mg" inputmode="decimal" value="${(j.margin * 100).toFixed(1)}" ${ro ? "disabled" : ""} aria-describedby="mgh"><em>%</em></span></label>
          <input type="range" min="0" max="40" step="0.5" value="${j.margin * 100}" id="mgr" aria-label="Margin percentage" ${ro ? "disabled" : ""}></div>
        <p class="meta" id="mgh">= ${(1 / (1 - j.margin) * 100 - 100).toFixed(1)}% markup on cost${Math.abs(j.margin - S.company.margin) > 0.0001 && !ro ? ` · <button class="linkbtn" data-a="mg-default" data-id="${j.id}">Reset to company ${pct(S.company.margin)}</button>` : ` · your company default`}</p>`
      : `<div class="mg-row"><label class="field mg-field" style="flex:1"><span class="lbl">Total price, ex GST</span><span class="prefix"><em>$</em><input class="inp num" id="tp" inputmode="decimal" value="${Math.round(L.ex)}" ${ro ? "disabled" : ""}></span></label><button class="btn primary" data-a="apply-target" data-id="${j.id}" ${ro ? "disabled" : ""}>Apply</button></div>
        <p class="meta">Quotr sets the margin so the job comes to this figure.</p>`;
    const rows = j.areas.map((a) => { const t = areaTotals(a, j.margin), m = t.sell ? (t.sell - t.cost) / t.sell : 0; return `<li><a class="mrow" href="#/jobs/${j.id}/estimate?area=${a.id}" aria-label="${esc(a.name)}: open in estimate">
        <div class="mr-name"><b>${esc(a.name)}</b><span class="meta">${t.need ? `<span style="color:var(--warn);font-weight:600">${t.need} unpriced</span>` : `${a.lines.filter((l) => !l.excluded && !l.optional).length} lines`}${t.opt ? ` · +${$0(t.opt)} optional` : ""}</span></div>
        <div class="mr-fig"><span class="meta">Cost</span><span class="num">${$0(t.cost)}</span></div><div class="mr-fig"><span class="meta">Price</span><b class="num">${$0(t.sell)}</b></div><div class="mr-fig"><span class="meta">Margin</span><span class="num ${m < S.company.margin - 0.0005 ? "low" : ""}" title="${m < S.company.margin - 0.0005 ? "Below your target margin" : ""}">${pct(m)}${m < S.company.margin - 0.0005 ? " ▾" : ""}</span></div><span class="mr-go">${ic("chev", 16)}</span></a></li>`; }).join("");
    return `<div class="grid-2"><div class="stack">${lockedBanner(j)}
      <section class="card card-pad price-hero"><div class="row" style="flex-wrap:wrap;gap:12px"><h2 style="font-size:17px" class="grow">Set your price</h2><span class="tag internal">Internal · never on the quote</span></div>
        <div class="seg" role="group" aria-label="Pricing method">${[["margin", "By margin"], ["target", "By total price"]].map(([k, l]) => `<button data-a="pmode" data-k="${k}" aria-pressed="${mode === k}">${l}</button>`).join("")}</div>
        ${control}<div id="mgerr" class="meta" role="alert" style="color:var(--bad)"></div>
        <div class="price-out"><div><span class="meta">Client pays</span><b class="num">${$$(L.inc)}</b><span class="meta">incl GST</span></div><div><span class="meta">You make</span><b class="num">${$$(L.profit)}</b><span class="meta">${pct(L.m)} margin</span></div></div>
        ${L.ex && L.m < 0 ? `<div class="margin-guard bad">${ic("alert", 16)}<span><b>This job is priced below cost.</b> You lose ${$$(L.cost - L.ex)}.</span></div>` : L.ex && L.m < S.company.margin - 0.0005 ? `<div class="margin-guard warn">${ic("alert", 16)}<span><b>Below your ${pct(S.company.margin)} target margin.</b> At this price that’s ${$$(+(L.ex * S.company.margin - L.profit).toFixed(2))} less than your target.</span></div>` : L.ex ? `<div class="margin-guard ok">${ic("check", 16)}<span>Margin is at or above your ${pct(S.company.margin)} target.</span></div>` : ""}
        ${sp.nF ? `<p class="meta">${sp.nF} line${sp.nF > 1 ? "s keep their" : " keeps its"} own sell price or charge-out and ${sp.nF > 1 ? "don’t" : "doesn’t"} move with the margin. <a href="#/jobs/${j.id}/estimate">Change in estimate</a></p>` : ""}</section>
      <section class="card"><div class="card-head"><h2>Where the money is</h2><span class="right meta">Ex GST</span></div><ul class="money-rows">${rows}</ul></section>
    </div>${ledgerCard(j)}</div>`;
  }

  function quoteDoc(j, pres) {
    const ed = !ui.print && ["pricing", "quote"].includes(j.status), pen = (a) => ed ? `<button class="doc-edit" data-a="area-desc" data-j="${j.id}" data-ar="${a.id}" aria-label="Edit wording for ${esc(a.name)}">${ic("pencil", 15)}<span>Edit wording</span></button>` : "";
    const dsc = (a) => a.clientDesc ? esc(a.clientDesc) : ed ? `<span class="doc-missing">No description — add one so ${esc(j.client.split(" ")[0])} knows what’s included.</span>` : "";
    const L = ledger(j), c = S.company, lines = (a) => a.lines.filter((l) => !l.excluded && !l.optional && l.rate != null);
    const exc = j.areas.flatMap((a) => a.lines.filter((l) => l.excluded).map((l) => l.clientLabel || l.desc));
    const opts = j.areas.flatMap((a) => a.lines.filter((l) => l.optional && l.rate != null));
    const rows = pres === "lump" ? `<p style="margin-top:12px">${esc(j.scopeSummary || j.areas.map((a) => a.clientDesc).join(" "))}</p>`
      : pres === "area" ? `<table><thead><tr><th>Work</th><th class="num">Price ex GST</th></tr></thead><tbody>${j.areas.map((a) => { const t = areaTotals(a, j.margin); return `<tr><td><div class="doc-area"><b>${esc(a.name)}</b>${pen(a)}</div><div style="color:#555;font-size:13px">${dsc(a)}</div></td><td class="num">${$$(t.sell)}</td></tr>`; }).join("")}</tbody></table>`
      : (() => { const sq = !j.show || j.show.qty !== false, sp = !j.show || j.show.price !== false, cols = 2 + (sq ? 2 : 0), fq = (n) => (+(+n).toFixed(2)).toLocaleString("en-NZ");
          return `<table class="doc-items"><colgroup><col>${sq ? '<col class="w-qty"><col class="w-unit">' : ""}<col class="w-price"></colgroup><thead><tr><th>Item</th>${sq ? '<th class="num">Qty</th><th class="unit">Unit</th>' : ""}<th class="num">${sp ? "Price ex GST" : "Total ex GST"}</th></tr></thead><tbody>${j.areas.map((a) => { const t = areaTotals(a, j.margin); return `<tr class="doc-area-row"><td colspan="${cols - 1}"><div class="doc-area"><b>${esc(a.name)}</b>${pen(a)}</div><div class="doc-desc">${dsc(a)}</div></td><td class="num">${sp ? "" : `<b>${$$(t.sell)}</b>`}</td></tr>` + lines(a).map((l) => `<tr><td>${esc(l.clientLabel || l.desc)}</td>${sq ? `<td class="num">${fq(lineQty(l))}</td><td class="unit">${esc(lineUnit(l))}</td>` : ""}<td class="num">${sp ? $$(lineSell(l, j.margin)) : ""}</td></tr>`).join(""); }).join("")}</tbody></table>`; })();
    return `<article class="doc" aria-label="Client quote preview">
      <div class="doc-head"><div><div style="width:44px;height:44px;border-radius:10px;background:${esc(c.brand)};color:#fff;display:grid;place-items:center;font-weight:700;margin-bottom:10px">KL</div><b>${esc(c.trading)}</b><div style="font-size:13px;color:#555">${esc(c.address)}<br>${esc(c.phone)} · GST ${esc(c.gstNo)}</div></div>
        <div style="text-align:right"><h2>Quote ${j.code}</h2><div style="font-size:13px;color:#555">For ${esc(j.client)}<br>${esc(j.site || "Site address not added")}<br>Valid ${j.validDays || c.validity} days</div></div></div>
      <h3 style="margin-top:20px;font-size:16px">${esc(j.quoteTitle || j.name)}</h3>${j.scopeSummary && pres !== "lump" ? `<p style="font-size:14px;margin-top:4px">${esc(j.scopeSummary)}</p>` : ""}${rows}
      ${opts.length ? `<div style="margin-top:16px;padding:12px 14px;border:1px dashed #bbb;border-radius:8px"><b style="font-size:14px">Optional extras</b> <span style="font-size:12.5px;color:#555">— not included in the total. Tick to add when you accept.</span>${opts.map((l) => `<div style="display:flex;justify-content:space-between;font-size:14px;margin-top:6px"><span>☐ ${esc(l.clientLabel || l.desc)}</span><span class="num">+${$$(lineSell(l, j.margin))} ex GST</span></div>`).join("")}</div>` : ""}
      <p style="margin-top:14px;font-size:13px"><b>Not included:</b> ${[...exc, ...c.exclusions.split("\n")].map(esc).join(", ")}.</p>
      ${j.assumptions.length ? `<p style="font-size:13px"><b>Assumptions:</b> ${j.assumptions.map(esc).join(" ")}</p>` : ""}
      <div class="tot num"><div><span>Price ex GST</span><span>${$$(L.ex)}</span></div><div><span>GST 15%</span><span>${$$(L.gst)}</span></div><div class="grand"><span>Total incl GST</span><span>${$$(L.inc)}</span></div></div>
      <p style="font-size:12.5px;color:#555;margin-top:18px">${esc(c.terms)}</p></article>`;
  }
  function vQuote(j) {
    if (!j.areas.length) return `<div class="card empty"><h3>No quote yet</h3><p>Generate and price the estimate first.</p><a class="btn primary" href="#/jobs/${j.id}/estimate">Go to estimate</a></div>`;
    const L = ledger(j), pres = (j.quote && j.quote.presentation) || ui.pres || "area";
    const checks = [[!!j.client, "Client name"], [!!j.email, "Client email"], [!!j.site, "Site address"], [!L.need, "Every line priced"], [j.reviewed, "Price checked"]];
    const ready = checks.every((c) => c[0]);
    const st = j.status;
    const side = st === "sent" ? `<section class="card card-pad stack"><div><div class="eyebrow">Status</div><h3 style="margin-top:4px">Sent ${esc(j.quote.sent)}</h3><p class="meta">${j.quote.viewed ? `Viewed by client ${esc(j.quote.viewed)}` : "Not opened yet"}</p></div>
        <button class="btn primary block" data-a="follow-up" data-id="${j.id}">Send a follow-up</button><button class="btn block" data-a="accept" data-id="${j.id}">Record acceptance</button><button class="btn quiet block" data-a="revise" data-id="${j.id}">Create revision</button><button class="btn quiet block danger" data-a="lost" data-id="${j.id}">Mark as lost</button></section>`
      : st === "won" ? `<section class="card card-pad stack"><div class="banner ok">${ic("check", 18)}<div><b>Accepted ${esc(j.quote.accepted || "")}</b><br>This quote is now the contract baseline.</div></div><a class="btn primary block" href="#/jobs/${j.id}/variations">Add a variation</a><button class="btn block" data-a="pdf">Download PDF</button></section>`
      : st === "lost" ? `<section class="card card-pad"><div class="banner info">Marked as lost.</div><button class="btn block" style="margin-top:12px" data-a="revise" data-id="${j.id}">Reopen with a revision</button></section>`
      : `<section class="card card-pad stack"><div><div class="eyebrow">Before sending</div><ul class="checklist" style="margin-top:6px">${checks.map(([ok, t]) => `<li><span class="x ${ok ? "ok" : "no"}">${ic(ok ? "check" : "x", 12)}</span>${t}${ok ? "" : ` <span class="meta">— missing</span>`}</li>`).join("")}</ul>${j.areas.some((a) => !a.clientDesc) ? `<p class="meta" style="color:var(--warn);margin-top:6px">${j.areas.filter((a) => !a.clientDesc).length} work area${j.areas.filter((a) => !a.clientDesc).length > 1 ? "s have" : " has"} no description. You can still send.</p>` : ""}</div>
        ${ui.sendError === j.id ? `<div class="banner bad" role="alert">${ic("alert", 18)}<div><b>Not sent.</b> We couldn’t reach the server. The quote is saved as a draft.</div></div>` : ""}
        <button class="btn primary block" data-a="send" data-id="${j.id}" ${ready ? "" : "disabled"}>${ui.sendError === j.id ? "Try sending again" : "Send quote"}</button>
        ${ready ? "" : `<p class="meta">${!j.site || !j.email ? `<button class="linkbtn" data-a="edit-job" data-id="${j.id}">Add client details</button>` : `<a href="#/jobs/${j.id}/${L.need ? "estimate" : "price"}">Finish pricing</a>`} to send.</p>`}<button class="btn block" data-a="edit-quote" data-id="${j.id}">Edit quote details</button>
        <button class="btn block" data-a="pdf">Download PDF</button></section>`;
    return `<div class="grid-2"><div class="stack">
      <div class="quote-tools"><div class="row" style="flex-wrap:wrap;gap:12px"><div class="seg" role="group" aria-label="How the client sees prices">${[["item", "Itemised"], ["area", "By work area"], ["lump", "Lump sum"]].map(([k, l]) => `<button data-a="pres" data-id="${j.id}" data-k="${k}" aria-pressed="${pres === k}" ${["sent", "won", "lost"].includes(st) ? "disabled" : ""}>${l}</button>`).join("")}</div>
        ${pres === "item" ? `<div class="doc-opts" role="group" aria-label="Show on the quote"><span class="meta">Show</span>${[["qty", "Qty & unit"], ["price", "Item prices"]].map(([k, l]) => `<button class="chip" data-a="show-opt" data-id="${j.id}" data-k="${k}" aria-pressed="${!j.show || j.show[k] !== false}" ${["sent", "won", "lost"].includes(st) ? "disabled" : ""}>${(!j.show || j.show[k] !== false) ? ic("check", 14) : ""}${l}</button>`).join("")}</div>` : ""}</div>
        <p class="meta quote-note">${ic("eye", 16)} Exactly what ${esc(j.client.split(" ")[0])} will see. Costs and margin are never included.${pres === "item" && j.show && j.show.price === false ? " Item prices are hidden; each work area shows its total." : ""}</p></div>
      ${quoteDoc(j, pres)}</div>
      <div class="stack">${side}${ledgerCard(j)}</div></div>`;
  }

  const VSTATUS = { draft: ["Draft", "plain"], sent: ["Awaiting client", "sent"], accepted: ["Accepted", "won"], declined: ["Declined", "lost"] };
  const vpill = (v) => `<span class="pill ${VSTATUS[v.status][1]}">${VSTATUS[v.status][0]}</span>`;
  function vVariations(j, vid) {
    if (j.status !== "won") return `<div class="card empty">${ic("lock", 28)}<h3>Variations open after the quote is accepted</h3><p>The accepted quote becomes the contract baseline. Changes after that are priced and sent here.</p><a class="btn" href="#/jobs/${j.id}/quote">Go to quote</a></div>`;
    if (vid) { const v = j.variations.find((x) => x.id === vid); return v ? vVariation(j, v) : `<div class="card empty"><h3>Variation not found</h3><a class="btn" href="#/jobs/${j.id}/variations">All variations</a></div>`; }
    const L = ledger(j), g = S.company.gst; let run = L.ex;
    const rows = j.variations.map((v) => { const t = varTotals(j, v); if (v.status === "accepted") run += t.ex; return `<li><a class="mrow vrow2" href="#/jobs/${j.id}/variations/${v.id}"><div class="mr-name"><b>V${v.no} · ${esc(v.title)}</b><span class="meta">${v.days ? `+${v.days} working day${v.days > 1 ? "s" : ""}` : "No time change"} · ${esc(v.date)}</span><span style="margin-top:6px">${vpill(v)}</span></div>
      <div class="mr-fig"><span class="meta">Change</span><b class="num">${t.ex >= 0 ? "+" : "−"}${$$(Math.abs(t.ex))}</b></div><div class="mr-fig"><span class="meta">Contract</span><span class="num">${v.status === "accepted" ? $$(run) : "—"}</span></div><span></span><span class="mr-go">${ic("chev", 16)}</span></a></li>`; }).join("");
    return `<div class="grid-2"><div class="stack">
      <section class="card"><div class="card-head"><h2>Contract</h2><span class="right meta">Ex GST</span></div>
        <ul class="money-rows"><li><div class="mrow"><div class="mr-name"><b>Accepted quote ${j.code}</b><span class="meta">${esc(j.quote.accepted || "")}</span><span style="margin-top:6px"><span class="pill won">Baseline</span></span></div><div class="mr-fig"><span class="meta">Change</span><span class="num">—</span></div><div class="mr-fig"><span class="meta">Contract</span><span class="num">${$$(L.ex)}</span></div><span></span><span></span></div></li>${rows}</ul>
        <div class="card-pad" style="border-top:1px solid var(--rule-soft)"><div class="split"><div><div class="eyebrow">Current contract ex GST</div><div style="font-size:23px;font-weight:600" class="num">${$$(run)}</div></div><div><div class="eyebrow">Incl GST</div><div style="font-size:23px;font-weight:600" class="num">${$$(+(run * (1 + g)).toFixed(2))}</div></div></div></div></section>
      ${j.variations.length ? "" : `<div class="card empty"><h3>No variations yet</h3><p>When the scope changes after acceptance, price the change here and send it for approval.</p></div>`}
      <button class="btn primary" data-a="new-var" data-id="${j.id}" style="align-self:flex-start">${ic("plus", 18)} New variation</button></div>${ledgerCard(j)}</div>`;
  }
  function varDoc(j, v) {
    const t = varTotals(j, v), c = S.company;
    return `<article class="doc" aria-label="Client variation preview"><div class="doc-head"><div><b>${esc(c.trading)}</b><div style="font-size:13px;color:#555">${esc(c.phone)} · GST ${esc(c.gstNo)}</div></div><div style="text-align:right"><h2>Variation V${v.no}</h2><div style="font-size:13px;color:#555">To quote ${j.code} · ${esc(j.client)}<br>${esc(j.site)}</div></div></div>
      <h3 style="margin-top:18px;font-size:16px">${esc(v.title)}</h3><p style="font-size:14px;margin-top:6px">${v.desc ? esc(v.desc) : '<span style="color:#999">Add a description so the client knows what’s changing and why.</span>'}</p>
      ${v.lines.length ? `<table><thead><tr><th>Item</th><th class="num">Price ex GST</th></tr></thead><tbody>${v.lines.map((l) => `<tr><td>${esc(l.clientLabel || l.desc)}</td><td class="num">${lineCost(l) == null ? "To be priced" : (lineSell(l, j.margin) < 0 ? "−" : "") + $$(Math.abs(lineSell(l, j.margin)))}</td></tr>`).join("")}</tbody></table>` : ""}
      <div class="tot num"><div><span>${t.ex < 0 ? "Credit" : "Change"} ex GST</span><span>${$$(t.ex)}</span></div><div><span>GST 15%</span><span>${$$(t.gst)}</span></div><div class="grand"><span>Total incl GST</span><span>${$$(t.inc)}</span></div></div>
      <p style="font-size:13px;margin-top:12px"><b>Time:</b> ${v.days ? `adds ${v.days} working day${v.days > 1 ? "s" : ""} to the programme.` : "no change to the programme."}</p>
      <p style="font-size:12.5px;color:#555;margin-top:10px">Accepting this variation adds it to your contract. Work on this change starts once it’s accepted.</p></article>`;
  }
  function vVariation(j, v) {
    const t = varTotals(j, v), L = ledger(j), draft = v.status === "draft";
    const before = +(L.ex + j.variations.filter((x) => x.status === "accepted" && x.id !== v.id).reduce((s, x) => s + varTotals(j, x).ex, 0)).toFixed(2);
    const ready = [[!!(v.desc || "").trim(), "Description for the client"], [v.lines.length > 0, "At least one line"], [!t.need, "Every line priced"]];
    const side = draft ? `<div><div class="eyebrow">Before sending</div><ul class="checklist" style="margin-top:6px">${ready.map(([ok, x]) => `<li><span class="x ${ok ? "ok" : "no"}">${ic(ok ? "check" : "x", 12)}</span>${x}</li>`).join("")}</ul></div>
        ${ui.varError === v.id ? `<div class="banner bad" role="alert">${ic("alert", 18)}<div><b>Not sent.</b> The variation is saved as a draft. Try again.</div></div>` : ""}
        <button class="btn primary block" data-a="var-send" data-j="${j.id}" data-v="${v.id}" ${ready.every((r) => r[0]) ? "" : "disabled"}>Send to ${esc(j.client.split(" ")[0])}</button><button class="btn quiet block danger" data-a="var-delete" data-j="${j.id}" data-v="${v.id}">Delete draft</button>`
      : v.status === "sent" ? `<div class="banner info">Sent ${esc(v.sent || "today")}. Waiting for ${esc(j.client.split(" ")[0])} to accept.</div><button class="btn primary block" data-a="var-accept" data-j="${j.id}" data-v="${v.id}">Record acceptance</button><button class="btn block" data-a="var-decline" data-j="${j.id}" data-v="${v.id}">Record decline</button><button class="btn quiet block" data-a="toast" data-m="Reminder sent (prototype)">Send reminder</button>`
      : v.status === "accepted" ? `<div class="banner ok">${ic("check", 18)}<div><b>Accepted ${esc(v.accepted || "")}</b><br>Added to the contract. To change it, create a new variation.</div></div>`
      : `<div class="banner info">Declined. It isn’t part of the contract.</div><button class="btn block" data-a="var-reopen" data-j="${j.id}" data-v="${v.id}">Revise and resend</button>`;
    return `<a class="crumb" href="#/jobs/${j.id}/variations" style="margin-bottom:12px">${ic("back", 14)} All variations</a>
      <div class="row" style="margin:4px 0 16px;flex-wrap:wrap"><h2 style="font-size:21px">V${v.no} · ${esc(v.title)}</h2>${vpill(v)}</div>
      <div class="grid-2 var-grid"><div class="stack">
        <section class="card"><div class="card-head"><h2>What’s changing</h2>${draft ? `<span class="right"><button class="btn sm" data-a="var-edit" data-j="${j.id}" data-v="${v.id}">Edit</button></span>` : ""}</div>
          <div class="card-pad stack"><div class="row" style="flex-wrap:wrap;gap:8px"><span class="tag">${ic("today", 14)} ${v.days ? `+${v.days} working day${v.days > 1 ? "s" : ""}` : "No time change"}</span></div>
            <p class="${v.desc ? "" : "muted"}">${v.desc ? esc(v.desc) : "No description yet. Say what’s changing and why, in the client’s words."}</p>
            ${v.notes ? `<div><div class="eyebrow">Internal notes <span class="tag internal">Not on the variation</span></div><p class="meta" style="margin-top:4px">${esc(v.notes)}</p></div>` : ""}</div></section>
        <section class="card"><div class="card-head"><h2>Lines</h2><span class="right meta">${t.n} line${t.n === 1 ? "" : "s"}</span></div>
          ${v.lines.length ? `<table class="lines est-lines"><thead><tr><th>Item</th><th class="num">Cost</th><th class="num">Price · margin</th><th></th></tr></thead><tbody>${v.lines.map((l) => { const c = lineCost(l), s = lineSell(l, j.margin); return `<tr><td class="c-desc"><div class="ldesc">${esc(l.desc)}</div><div class="lsub"><span class="num">${lineQty(l)} ${esc(lineUnit(l))}${l.rate != null ? ` × ${$$(l.rate)}` : ""}</span></div></td><td class="c-cost num">${c == null ? '<span class="tag need">Needs a price</span>' : $$(c)}</td><td class="c-sell num">${s == null ? "—" : `<b>${$$(s)}</b><div class="lsub">${pct(lineMargin(l, j.margin) || 0)}</div>`}</td><td class="c-act">${draft ? `<button class="row-open" data-a="var-line" data-j="${j.id}" data-v="${v.id}" data-l="${l.id}" aria-label="Edit ${esc(l.desc)}">${ic("chev", 18)}</button>` : ""}</td></tr>`; }).join("")}</tbody></table>`
            : `<div class="empty" style="padding:24px"><p>Add the materials, labour or credit that make up this change.</p></div>`}
          ${draft ? `<div class="area-foot"><button class="btn sm quiet" data-a="var-line" data-j="${j.id}" data-v="${v.id}">${ic("plus", 16)} Add line</button></div>` : ""}</section>
        <section><div class="row" style="margin-bottom:10px"><h2 style="font-size:17px">What ${esc(j.client.split(" ")[0])} will see</h2><span class="meta">${ic("eye", 16)} Cost and margin are never shown</span></div>${varDoc(j, v)}</section>
      </div>
      <div class="stack"><section class="card card-pad stack">${side}</section>
        <aside class="card ledger" aria-label="Variation totals"><div class="lg-total"><div class="eyebrow">Variation incl GST</div><div class="lg-fig num">${$$(t.inc)}</div><div class="meta">${t.need ? `${t.need} line${t.need > 1 ? "s" : ""} not priced yet` : "From every line"}</div></div>
          <dl><div><dt>Cost to you <span class="tag internal">Internal</span></dt><dd>${$$(t.cost)}</dd></div><div><dt>Margin</dt><dd>${pct(t.m)} · ${$$(t.ex - t.cost)}</dd></div><div class="lg-sep"><dt>Change ex GST</dt><dd>${$$(t.ex)}</dd></div><div><dt>GST 15%</dt><dd>${$$(t.gst)}</dd></div>
          <div class="lg-sep"><dt>Contract before</dt><dd>${$$(before)}</dd></div><div><dt><b style="color:var(--ink)">Contract after</b></dt><dd>${$$(+(before + t.ex).toFixed(2))}</dd></div></dl></aside></div></div>`;
  }

  function vRequests(j) {
    const subs = (id) => S.subs.find((s) => s.id === id) || {};
    return `<div class="grid-2"><div class="stack">
      <div class="banner info">Ask subbies to price part of the job. A price you accept fills the matching line — the quote only changes when you choose.</div>
      ${j.requests.length ? j.requests.map((r) => `<section class="card card-pad"><div class="row" style="flex-wrap:wrap"><div class="grow"><b>${esc(subs(r.sub).biz)}</b> <span class="meta">for ${esc(r.area)}</span><p class="meta" style="margin-top:4px">${esc(r.scope)}</p></div>
        ${r.status === "received" ? `<div style="text-align:right"><span class="pill won">Price received</span><div class="num" style="font-weight:600;margin-top:4px">${$$(r.price)} ex GST</div></div>` : `<div style="text-align:right"><span class="pill sent">Awaiting price</span><div class="meta" style="margin-top:4px">Due ${esc(r.due)}</div></div>`}</div>
        ${r.status === "awaiting" ? `<div class="row" style="margin-top:12px;flex-wrap:wrap"><button class="btn sm" data-a="req-record" data-j="${j.id}" data-r="${r.id}">Record their price</button><button class="btn sm quiet" data-a="toast" data-m="Reminder sent to ${esc(subs(r.sub).contact)} (prototype)">Send reminder</button></div>` : ""}</section>`).join("")
        : `<div class="card empty"><h3>No price requests yet</h3><p>Send part of the job — like electrical or tiling — to a subbie and track their price here.</p></div>`}
      <button class="btn primary" style="align-self:flex-start" data-a="new-req" data-id="${j.id}">${ic("plus", 18)} Request a price</button></div>${ledgerCard(j)}</div>`;
  }

  // ---------- RATES ----------
  function vRates(tab) {
    ui.rateTab = tab || ui.rateTab || "overview";
    const T = [["overview", "Overview"], ["labour", "Labour"], ["materials", "Materials"], ["productivity", "Productivity"], ["subcontract", "Subcontract"], ["plant", "Plant & hire"], ["calibration", "Calibration"], ["margin", "Margin"]];
    const m = S.company.margin;
    const needOf = (arr, k = "rate") => arr.filter((x) => x[k] == null).length;
    const sections = [["materials", "Materials", "Exact products, from category to the variant an estimate uses.", S.materials, "rate"], ["labour", "Labour", "Hourly cost and charge-out for each role.", S.labour, "cost"], ["productivity", "Productivity", "Person-hours per unit of work. Sets labour time on new estimates.", S.productivity, "hrs"], ["subcontract", "Subcontract", "Rates for trades you sub out, grouped by the work.", S.subRates, "rate"], ["plant", "Plant & hire", "Skips, diggers, scaffold and other hire.", S.plant, "rate"]];
    const mineCount = (arr) => arr.filter((x) => x.src === "mine" || x.src === "quote" || x.cost != null && x.src == null).length;
    const totalNeed = sections.reduce((s, x) => s + needOf(x[3], x[4]), 0);
    const sellCell = (cost, sell, unit, lbl = "Your sell") => sell != null ? `<b>${$$(sell)}</b><div class="meta"><span class="tag sellown">${lbl}</span> ${cost ? pct((sell - cost) / sell) : ""}</div>` : cost == null ? "—" : `${$$(sellOf(cost, m))}<div class="meta">from ${pct(m)} margin</div>`;
    const editBtn = (k, id) => `<button class="btn sm" data-a="edit-rate" data-k="${k}" data-id="${id}">Edit</button>`;
    let body = "";
    if (ui.rateTab === "overview") body = `<section class="card"><div class="kpis"><div class="kpi"><div class="eyebrow">Your rates</div><div class="fig num">${sections.reduce((s, x) => s + mineCount(x[3]), 0)}</div><div class="meta">used first on estimates</div></div><div class="kpi"><div class="eyebrow">Quotr benchmarks</div><div class="fig num">${sections.reduce((s, x) => s + x[3].filter((y) => y.src === "bench").length, 0)}</div><div class="meta">fill gaps until you set yours</div></div><div class="kpi"><div class="eyebrow">Need a price</div><div class="fig num" style="color:var(--warn)">${totalNeed}</div><div class="meta">block complete estimates</div></div><div class="kpi"><div class="eyebrow">Default margin</div><div class="fig num">${pct(m)}</div><div class="meta">on lines without a sell price</div></div></div></section>
      <section class="card" style="margin-top:16px"><ul class="moves">${sections.map(([k, t, d, arr, f]) => { const n = needOf(arr, f); return `<li><a class="move" href="#/rates/${k}" style="text-decoration:none;color:inherit"><div><b>${t}</b><div class="why">${d}</div><div class="meta" style="margin-top:4px">${mineCount(arr)} yours · ${arr.filter((y) => y.src === "bench").length} benchmark${n ? ` · <b style="color:var(--warn)">${n} need a price</b>` : ""}</div></div>${ic("chev", 18)}</a></li>`; }).join("")}
        <li><a class="move" href="#/rates/calibration" style="text-decoration:none;color:inherit"><div><b>Calibration</b><div class="why">Compares estimated and actual hours on won jobs and suggests better productivity rates.</div></div>${ic("chev", 18)}</a></li></ul></section>`;
    if (ui.rateTab === "labour") body = `<section class="card"><div class="card-head"><h2>Labour</h2><span class="right meta">Charge-out is what clients pay per hour</span></div>
      <table class="lines"><thead><tr><th>Role</th><th class="num">Your cost /h</th><th class="num">Charge-out /h</th><th></th></tr></thead><tbody>${S.labour.map((r) => `<tr><td class="c-desc"><div class="ldesc">${esc(r.role)}</div><div class="lsub">${esc(r.note || "")}${r.bench ? ` · benchmark ${$$(r.bench)}/h` : ""}</div></td>
        <td class="c-cost num">${$$(r.cost)}</td><td class="c-sell num">${sellCell(r.cost, r.charge, "h", "Your charge-out")}</td><td class="c-act">${editBtn("labour", r.id)}</td></tr>`).join("")}</tbody></table></section>`;
    if (ui.rateTab === "materials") { const q = ui.matQ.toLowerCase(), cats = [...new Set(S.materials.map((x) => x.cat))];
      const list = S.materials.filter((x) => (!ui.matNeed || x.rate == null) && (!ui.matCat || x.cat === ui.matCat) && (!q || (x.name + x.cat + x.fam).toLowerCase().includes(q)));
      const shownCats = cats.filter((c) => list.some((x) => x.cat === c));
      body = `<section class="card"><div class="toolbar"><label class="search"><span class="sr-only">Search materials</span>${ic("search", 18)}<input class="inp" id="matq" type="search" placeholder="Search e.g. GIB, H3.2, kwila" value="${esc(ui.matQ)}"></label>
        <label class="sr-only" for="matcat">Category</label><select class="inp" id="matcat" style="width:auto;min-width:170px"><option value="">All categories</option>${cats.map((c) => `<option ${ui.matCat === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
        <button class="chip" data-a="mat-need" aria-pressed="${ui.matNeed}">Needs a price <span class="c">${needOf(S.materials)}</span></button><button class="btn sm" data-a="new-rate" data-k="material">${ic("plus", 16)} Add material</button></div>
      ${list.length ? shownCats.map((c) => { const items = list.filter((x) => x.cat === c), open = ui.open["mc-" + c] !== false; const fams = [...new Set(items.map((x) => x.fam))]; return `<div class="area" data-open="${open}" style="border-top:1px solid var(--rule-soft)"><button class="area-head" data-a="toggle-area" data-k="mc-${esc(c)}" aria-expanded="${open}"><span class="chev">${ic("chev", 18)}</span><div><h3>${esc(c)}</h3><div class="meta">${fams.length} famil${fams.length > 1 ? "ies" : "y"} · ${items.length} variant${items.length > 1 ? "s" : ""}${items.some((x) => x.rate == null) ? ` · <b style="color:var(--warn)">${items.filter((x) => x.rate == null).length} need a price</b>` : ""}</div></div><span></span><span></span></button>
        <div class="area-body"><table class="lines"><thead><tr><th>Variant</th><th class="num">Cost</th><th class="num">Sell</th><th>Source</th><th></th></tr></thead><tbody>${fams.map((fm) => `<tr class="fam-row"><td colspan="5" class="c-desc"><span class="eyebrow">${esc(fm)}</span></td></tr>` + items.filter((x) => x.fam === fm).map((x) => `<tr class="${x.rate == null ? "needs" : ""}"><td class="c-desc"><div class="ldesc">${esc(x.name)}</div><div class="lsub">per ${esc(x.unit)}${x.supplier ? ` · ${esc(x.supplier)}` : ""}</div></td>
          <td class="c-cost num">${x.rate == null ? `<div class="price-in"><span class="prefix"><em>$</em><input class="inp num" id="mr-${x.id}" placeholder="Cost" aria-label="Cost per ${esc(x.unit)} for ${esc(x.name)}"></span><button class="btn sm primary" data-a="mat-save" data-id="${x.id}">Save</button></div><div class="meta" role="alert" id="me-${x.id}"></div>` : $$(x.rate)}</td>
          <td class="c-sell num">${sellCell(x.rate, x.sell, x.unit)}</td><td class="c-qty" style="display:table-cell"><span class="tag ${SRC[x.src][1]}">${SRC[x.src][0]}</span></td><td class="c-act">${editBtn("material", x.id)}</td></tr>`).join("")).join("")}</tbody></table></div></div>`; }).join("")
        : `<div class="empty"><h3>${ui.matNeed ? "Every material has a price" : "No materials match"}</h3><p>${ui.matNeed ? "Estimates won’t be blocked by missing material prices." : "Try a different word, like the product family."}</p></div>`}</section>`; }
    if (ui.rateTab === "productivity") { const areas = [...new Set(S.productivity.map((x) => x.area))];
      body = `<div class="banner info" style="margin-bottom:16px">Person-hours per unit of work. Lower means less labour time. Hours × your labour cost gives labour cost on new estimates.</div>
      ${areas.map((ar) => `<section class="card" style="margin-bottom:16px"><div class="card-head"><h2>${esc(ar)}</h2></div><table class="lines"><thead><tr><th>Operation</th><th class="num">Your hours</th><th class="num">Benchmark</th><th>Source</th><th></th></tr></thead><tbody>
        ${S.productivity.filter((x) => x.area === ar).map((x) => `<tr class="${x.hrs == null ? "needs" : ""}"><td class="c-desc"><div class="ldesc">${esc(x.op)}</div><div class="lsub">per ${esc(x.unit)}</div></td><td class="c-cost num">${x.hrs == null ? '<span class="tag need">Needs a rate</span>' : `<b>${x.hrs}</b> h/${esc(x.unit)}`}</td><td class="c-sell num meta">${x.bench == null ? "—" : `${x.bench} h`}</td><td class="c-qty" style="display:table-cell"><span class="tag ${SRC[x.src][1]}">${SRC[x.src][0]}</span></td><td class="c-act">${editBtn("prod", x.id)}</td></tr>`).join("")}</tbody></table></section>`).join("")}`; }
    if (ui.rateTab === "subcontract" || ui.rateTab === "plant") { const isSub = ui.rateTab === "subcontract", arr = isSub ? S.subRates : S.plant, groups = isSub ? [...new Set(arr.map((x) => x.group))] : ["Plant & hire"];
      body = `<div class="row" style="margin-bottom:16px"><p class="meta grow">${isSub ? "Prices from subbies you use. A price recorded from a job request is saved here." : "Hire and plant you put on jobs."} Leave sell blank to use your ${pct(m)} margin.</p><button class="btn primary" data-a="new-rate" data-k="${isSub ? "sub" : "plant"}">${ic("plus", 18)} Add rate</button></div>
      ${groups.map((g) => `<section class="card" style="margin-bottom:16px"><div class="card-head"><h2>${esc(g)}</h2></div><table class="lines"><thead><tr><th>Item</th><th class="num">Cost</th><th class="num">Sell</th><th></th></tr></thead><tbody>
        ${arr.filter((x) => !isSub || x.group === g).map((x) => `<tr class="${x.rate == null ? "needs" : ""}"><td class="c-desc"><div class="ldesc">${esc(x.desc || x.item)}</div><div class="lsub">per ${esc(x.unit)} · <span class="tag ${SRC[x.src][1]}">${SRC[x.src][0]}</span>${x.from ? ` ${esc(x.from)}` : ""}</div></td><td class="c-cost num">${x.rate == null ? '<span class="tag need">Needs a price</span>' : $$(x.rate)}</td><td class="c-sell num">${sellCell(x.rate, x.sell, x.unit)}</td><td class="c-act">${editBtn(isSub ? "sub" : "plant", x.id)}</td></tr>`).join("")}</tbody></table></section>`).join("")}`; }
    if (ui.rateTab === "calibration") body = `<section class="card card-pad"><h2 style="font-size:17px">How calibration works</h2><p class="meta" style="margin-top:4px">When you record actual hours on won jobs, Quotr compares them with the estimate and suggests a better productivity rate. Nothing changes until you apply it, and issued quotes are never rewritten.</p></section>
      ${S.calibration.map((c) => { const op = S.productivity.find((x) => x.id === c.op); const ready = c.won >= 3 && c.actual != null; const ratio = ready ? c.actual / c.est : 1; const sug = ready ? +(op.hrs * ratio).toFixed(2) : null;
        return `<section class="card card-pad" style="margin-top:16px"><div class="row" style="flex-wrap:wrap;align-items:flex-start"><div class="grow"><h3>${esc(c.area)}</h3><p class="meta">${c.won} won job${c.won > 1 ? "s" : ""} with actual hours${ready ? ` · estimated ${c.est} h, actual ${c.actual} h (${ratio > 1 ? "+" : ""}${((ratio - 1) * 100).toFixed(0)}%)` : ""}</p></div>
          ${c.applied ? `<span class="pill won">Applied</span>` : ready ? `<span class="pill ${ratio > 1 ? "pricing" : "won"}">${ratio > 1 ? "Taking longer than estimated" : "Quicker than estimated"}</span>` : `<span class="pill plain">Not enough data</span>`}</div>
          ${ready && !c.applied ? `<div class="banner ${ratio > 1 ? "warn" : "ok"}" style="margin-top:12px"><div><b>${esc(op.op)}</b>: change from ${op.hrs} to <b>${sug}</b> h/${esc(op.unit)}.<br><span class="meta">Based on ${c.won} won jobs. Applies to new estimates only.</span></div><div class="act row"><button class="btn sm quiet" data-a="cal-ignore" data-k="${esc(c.area)}">Not now</button><button class="btn sm primary" data-a="cal-apply" data-k="${esc(c.area)}" data-v="${sug}">Apply</button></div></div>` : ""}
          ${!ready ? `<p class="meta" style="margin-top:8px">Record actual hours on ${3 - c.won > 0 ? 3 - c.won + " more won job" + (3 - c.won > 1 ? "s" : "") : "this job"} to get a suggestion.</p>` : ""}</section>`; }).join("")}`;
    if (ui.rateTab === "margin") body = `<section class="card card-pad" style="max-width:600px"><h2 style="font-size:17px">Default margin</h2><p class="meta" style="margin:4px 0 14px">Used for any line that doesn’t have its own sell price or charge-out. You can change it per job on the Price step.</p>
      <label class="field"><span class="lbl">Margin on price (%)</span><input class="inp num" id="cm" value="${(m * 100).toFixed(1)}" inputmode="decimal" style="max-width:160px"><div class="err" id="cmerr" role="alert"></div></label>
      <p class="meta" style="margin-top:10px">Example: $10,000 cost at ${pct(m)} margin = ${$$(sellOf(10000, m))} ex GST (${(1 / (1 - m) * 100 - 100).toFixed(1)}% markup).</p><button class="btn primary" style="margin-top:14px" data-a="save-margin">Save margin</button></section>
      <section class="card card-pad" style="max-width:600px;margin-top:16px"><h3>Which price wins?</h3><ol class="meta" style="margin:6px 0 0;padding-left:18px"><li>A sell rate you set on the line in a job</li><li>Your sell price or charge-out in Rates</li><li>The job margin (defaults to ${pct(m)})</li></ol></section>`;
    return `<div class="page"><div class="page-head"><div><h1>Rates</h1><p class="sub">Your costs and sell prices come first. Quotr benchmarks fill the gaps and are always labelled.</p></div></div>
      <label class="sr-only" for="ratesel">Rates section</label><select class="inp rate-select" id="ratesel" onchange="location.hash='#/rates/'+this.value">${T.map(([k, l]) => `<option value="${k}" ${ui.rateTab === k ? "selected" : ""}>${l}</option>`).join("")}</select><div class="seg rate-tabs" role="tablist" aria-label="Rate sections" style="margin-bottom:16px">${T.map(([k, l]) => `<button role="tab" aria-selected="${ui.rateTab === k}" aria-pressed="${ui.rateTab === k}" data-a="rtab" data-k="${k}">${l}${k !== "overview" && k !== "calibration" && k !== "margin" ? (() => { const s = sections.find((x) => x[0] === k); const n = s ? needOf(s[3], s[4]) : 0; return n ? ` <span class="c" style="color:var(--warn)">${n}</span>` : ""; })() : ""}</button>`).join("")}</div>${body}</div>`;
  }

  // ---------- ANALYTICS ----------
  function vAnalytics() {
    const R = [["month", "This month"], ["last", "Last month"], ["q", "Last 90 days"], ["ytd", "Year to date"]];
    const data = { month: { sent: 6, won: 2, val: 38420, mar: 0.19, areas: [["Decks", 4, 2], ["Bathrooms", 3, 1], ["Fences", 2, 1], ["Kitchens", 2, 0], ["Retaining walls", 1, 0]] },
      last: null, q: { sent: 17, won: 7, val: 126900, mar: 0.185, areas: [["Decks", 9, 4], ["Bathrooms", 6, 2], ["Fences", 5, 3], ["Kitchens", 4, 1], ["Retaining walls", 3, 1]] },
      ytd: { sent: 54, won: 21, val: 412300, mar: 0.181, areas: [["Decks", 22, 9], ["Bathrooms", 15, 6], ["Fences", 12, 5], ["Kitchens", 9, 3], ["Retaining walls", 6, 2]] } }[ui.range];
    const seg = `<div class="seg" role="group" aria-label="Date range">${R.map(([k, l]) => `<button data-a="range" data-k="${k}" aria-pressed="${ui.range === k}">${l}</button>`).join("")}</div>`;
    if (!data) return `<div class="page"><div class="page-head"><div><h1>Analytics</h1><p class="sub">Quotes sent, won and their value. Amounts ex GST.</p></div></div>${seg}
      <section class="card empty" style="margin-top:16px"><h3>No quotes were sent last month</h3><p>Analytics counts quotes from the day they’re sent. Try a longer range to see trends.</p><button class="btn" data-a="range" data-k="q">Show last 90 days</button></section></div>`;
    const max = Math.max(...data.areas.map((a) => a[1]));
    return `<div class="page"><div class="page-head"><div><h1>Analytics</h1><p class="sub">Quotes sent, won and their value. Amounts ex GST.</p></div></div>${seg}
      <section class="card" style="margin-top:16px"><div class="kpis">
        <div class="kpi"><div class="eyebrow">Quotes sent</div><div class="fig num">${data.sent}</div></div>
        <div class="kpi"><div class="eyebrow">Win rate</div><div class="fig num">${Math.round((data.won / data.sent) * 100)}%</div><div class="meta">${data.won} of ${data.sent} accepted</div></div>
        <div class="kpi"><div class="eyebrow">Accepted value</div><div class="fig num">${$0(data.val)}</div><div class="meta">contract price, not cash received</div></div>
        <div class="kpi"><div class="eyebrow">Avg margin won</div><div class="fig num">${pct(data.mar)}</div><div class="meta">target ${pct(S.company.margin)}</div></div></div></section>
      <section class="card" style="margin-top:16px"><div class="card-head"><h2>By type of work</h2><span class="right meta"><span style="display:inline-block;width:10px;height:10px;background:var(--ink-2);border-radius:2px"></span> sent &nbsp; <span style="display:inline-block;width:10px;height:10px;background:var(--hivis);border-radius:2px"></span> won</span></div>
        <div class="card-pad bars">${data.areas.map(([n, s, w]) => `<div class="bar-row"><span>${n}</span><div class="bar" role="img" aria-label="${n}: ${s} sent, ${w} won"><i style="width:${(s / max) * 100}%"></i><i class="won" style="width:${(w / max) * 100}%"></i></div><span class="num meta">${w}/${s} won</span></div>`).join("")}</div></section></div>`;
  }

  // ---------- CONTACTS ----------
  function vContacts() {
    const t = ui.contactsTab;
    return `<div class="page"><div class="page-head"><div><h1>Contacts</h1><p class="sub">Clients you quote and subbies you ask for prices.</p></div><div class="actions"><button class="btn primary" data-a="toast" data-m="Prototype: add contact form not built">${ic("plus", 18)} Add ${t === "customers" ? "client" : "subbie"}</button></div></div>
      <div class="seg" role="tablist" style="margin-bottom:16px">${[["customers", "Clients"], ["subs", "Subbies"]].map(([k, l]) => `<button role="tab" aria-selected="${t === k}" aria-pressed="${t === k}" data-a="ctab" data-k="${k}">${l}</button>`).join("")}</div>
      <section class="card"><table class="lines"><thead><tr><th>Name</th><th>${t === "customers" ? "Suburb" : "Trades"}</th><th>Contact</th></tr></thead><tbody>
      ${(t === "customers" ? S.customers.map((c) => `<tr><td class="c-desc"><div class="ldesc">${esc(c.name)}</div></td><td class="c-qty" style="display:table-cell">${esc(c.suburb)}</td><td class="c-act">${esc(c.email)}<div class="meta">${esc(c.phone)}</div></td></tr>`)
        : S.subs.map((s) => `<tr><td class="c-desc"><div class="ldesc">${esc(s.biz)}</div><div class="lsub">${esc(s.contact)}</div></td><td class="c-qty" style="display:table-cell">${s.trades.map((x) => `<span class="tag">${esc(x)}</span>`).join(" ")}</td><td class="c-act">${esc(s.email)}</td></tr>`)).join("")}</tbody></table></section></div>`;
  }

  // ---------- SETTINGS ----------
  function vSettings(tab = "company") {
    const T = [["company", "Business details"], ["quotes", "Quote defaults"], ["branding", "Branding"], ["team", "Team"], ["billing", "Plan & billing"]];
    const c = S.company; let body = "";
    if (tab === "company") body = `<section class="card"><div class="card-head"><h2>Business details</h2><span class="right meta">Shown on quotes and variations</span></div><form class="card-pad form-grid" data-form="company" novalidate>
      <label class="field"><span class="lbl">Trading name</span><input class="inp" name="trading" value="${esc(c.trading)}" required><div class="err" role="alert"></div></label>
      <label class="field"><span class="lbl">Legal name</span><input class="inp" name="legal" value="${esc(c.legal)}"></label>
      <label class="field"><span class="lbl">Email for quotes</span><input class="inp" name="email" type="email" value="${esc(c.email)}" required><div class="err" role="alert"></div></label>
      <label class="field"><span class="lbl">Phone</span><input class="inp" name="phone" value="${esc(c.phone)}"></label>
      <label class="field full"><span class="lbl">Business address</span><input class="inp" name="address" value="${esc(c.address)}"></label>
      <label class="field"><span class="lbl">GST number</span><input class="inp" name="gstNo" value="${esc(c.gstNo)}" required><div class="hint">8 or 9 digits, e.g. 123-456-789</div><div class="err" role="alert"></div></label>
      <label class="field"><span class="lbl">GST rate</span><input class="inp" value="15%" disabled><div class="hint">New Zealand standard rate</div></label>
      <div class="full row"><button class="btn primary" type="submit">Save changes</button><span class="meta">Issued quotes keep the details they were sent with.</span></div></form></section>`;
    if (tab === "quotes") body = `<section class="card"><div class="card-head"><h2>Quote defaults</h2></div><div class="card-pad stack">
      <label class="field"><span class="lbl">Quotes valid for (days)</span><input class="inp" style="max-width:140px" value="${c.validity}"></label>
      <label class="field"><span class="lbl">Payment terms</span><textarea class="inp">${esc(c.terms)}</textarea></label>
      <label class="field"><span class="lbl">Standard exclusions</span><textarea class="inp">${esc(c.exclusions)}</textarea><div class="hint">One per line. Added to every new quote.</div></label>
      <button class="btn primary" style="align-self:flex-start" data-a="toast" data-m="Quote defaults saved">Save</button></div></section>`;
    if (tab === "branding") body = `<section class="card"><div class="card-head"><h2>Branding</h2></div><div class="card-pad stack"><div class="row"><div style="width:72px;height:72px;border-radius:14px;background:var(--inset);display:grid;place-items:center" class="meta">No logo</div><div><button class="btn" data-a="toast" data-m="Prototype: upload not built">Upload logo</button><div class="hint meta">PNG or JPG, up to 2 MB. Appears on quotes.</div></div></div>
      <label class="field"><span class="lbl">Quote accent colour</span><input class="inp" type="color" value="${esc(c.brand)}" style="max-width:120px;padding:4px" data-a="brand"></label></div></section>`;
    if (tab === "team") body = `<section class="card"><div class="card-head"><h2>Team</h2><span class="right meta">${S.team.length} of ${S.plan.seats} seats · extra users $${S.plan.extra} + GST/month</span></div>
      <table class="lines"><thead><tr><th>Person</th><th>Role</th><th>Status</th></tr></thead><tbody>${S.team.map((p) => `<tr><td class="c-desc"><div class="ldesc">${esc(p.name)}</div><div class="lsub">${esc(p.email)}</div></td><td class="c-qty" style="display:table-cell">${esc(p.role)}</td><td class="c-act">${p.status === "Invited" ? '<span class="pill sent">Invited</span>' : '<span class="pill won">Active</span>'}</td></tr>`).join("")}</tbody></table>
      <div class="card-pad"><button class="btn primary" data-a="invite">${ic("plus", 18)} Invite someone</button><p class="meta" style="margin-top:8px">Team members share company rates and margin. Only Owners see billing.</p></div></section>`;
    if (tab === "billing") body = `<section class="card card-pad stack"><div class="row"><div><div class="eyebrow">Current plan</div><h2 style="font-size:21px;margin-top:4px">${esc(S.plan.name)}</h2><p class="meta">$${S.plan.price} + GST/month · first user · up to ${S.plan.seats} users</p></div><span class="pill won" style="margin-left:auto">Active</span></div>
      <div class="banner info">Next invoice 1 Dec 2026: $${S.plan.price + S.plan.extra * (S.team.length - 1)}.00 + GST (${S.team.length} users).</div><div class="row"><button class="btn" data-a="toast" data-m="Prototype: plan change not built">Change plan</button><button class="btn quiet" data-a="toast" data-m="Prototype: invoices not built">Invoices</button></div></section>`;
    return `<div class="page"><div class="page-head"><div><h1>Settings</h1><p class="sub">${esc(c.trading)}</p></div></div><div class="settings"><nav class="subnav" aria-label="Settings">${T.map(([k, l]) => `<a href="#/settings/${k}" ${tab === k ? 'aria-current="page"' : ""}>${l}</a>`).join("")}</nav><div>${body}</div></div></div>`;
  }

  function vMore() {
    const L = [["#/analytics", "Analytics", "chart"], ["#/contacts", "Contacts", "people"], ["#/settings/company", "Settings", "gear"], ["#/settings/team", "Team", "people"], ["#/settings/billing", "Plan & billing", "rates"], ["#/system", "Design system", "rates"]];
    return `<div class="page"><div class="page-head"><h1>More</h1></div><section class="card"><ul class="moves">${L.map(([h, l, i]) => `<li><a class="move" href="${h}" style="text-decoration:none;color:inherit;grid-template-columns:auto 1fr auto">${ic(i)}<b>${l}</b>${ic("chev", 16)}</a></li>`).join("")}</ul></section>
      <div class="who" style="margin-top:16px"><span class="avatar">SW</span><div><b>${esc(S.user.name)}</b><small>${esc(S.user.email)}</small></div><button class="btn sm quiet" style="margin-left:auto" data-a="toast" data-m="Prototype: sign out disabled">Sign out</button></div>
      <div class="proto-tools" role="group" aria-label="Prototype tools"><span class="meta" style="width:100%">Prototype tools · sample data</span><button class="btn sm" data-a="toggle-fail">${ui.failNext ? "Next action fails: on" : "Simulate failure"}</button><button class="btn sm" data-a="reset">Reset sample data</button></div></div>`;
  }

  function vSystem() {
    const sw = [["--paper", "Paper · canvas"], ["--sheet", "Sheet · cards"], ["--inset", "Inset · inputs"], ["--ink", "Ink · text"], ["--ink-3", "Ink 3 · meta"], ["--hivis", "Hi-vis · action"], ["--hivis-ink", "Hi-vis ink · links"], ["--ok", "Accepted"], ["--warn", "Needs a price"], ["--bad", "Error"], ["--info", "Info / sent"]];
    const demo = S.jobs[0];
    return `<div class="page stack"><div class="page-head"><div><h1>Quotr design system</h1><p class="sub">Tokens from get-quotr.com: DM Sans, plywood-cream paper, ink and safety-orange hi-vis.</p></div></div>
      <section class="card card-pad"><h2 style="font-size:17px;margin-bottom:12px">Colour</h2><div class="sw">${sw.map(([v, n]) => `<div><i style="background:var(${v})"></i><span><b>${n}</b><br><code class="meta">${v}</code></span></div>`).join("")}</div>
        <p class="meta" style="margin-top:12px">Hi-vis orange is for the single primary action and current stage only (~10% of any screen). Text on light backgrounds uses hi-vis ink (#9a4100, 7.1:1). Status always pairs colour with a label.</p></section>
      <section class="card card-pad"><h2 style="font-size:17px;margin-bottom:12px">Type · DM Sans · 1.25 ratio from 15px</h2>
        <div style="font-size:36px;font-weight:600;letter-spacing:-.025em" class="num">$18,734.50</div><div class="meta">Figure 36/600 tabular — ledger total</div>
        <div style="font-size:29px;font-weight:600;letter-spacing:-.02em;margin-top:10px">Page title 29/600</div><div style="font-size:23px;font-weight:600">Job title 23/600</div><div style="font-size:17px;font-weight:600">Section 17/600</div><div>Body 15/400 — Remove existing deck and build new kwila deck.</div><div class="meta">Meta 13/400 — Quotr benchmark · 290 lm</div><div class="eyebrow" style="margin-top:4px">Eyebrow 12/600 caps</div></section>
      <section class="card card-pad"><h2 style="font-size:17px;margin-bottom:12px">Space, radius, depth</h2><p class="meta">4px base: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48. Radius: 8 controls · 12 panels · 16 cards · 22 sheets. Depth: one strategy — hairline ring + soft shadow. Inputs are inset (darker), never lighter.</p></section>
      <section class="card card-pad"><h2 style="font-size:17px;margin-bottom:12px">Buttons &amp; states</h2><div class="row" style="flex-wrap:wrap"><button class="btn primary">Primary</button><button class="btn">Secondary</button><button class="btn quiet">Quiet</button><button class="btn danger">Destructive</button><button class="btn" disabled>Disabled</button><button class="btn primary" aria-busy="true"><span class="spin"></span> Sending…</button><button class="linkbtn">Text link</button></div>
        <p class="meta" style="margin-top:10px">Min target 40px (44px on phone). Focus: 2px burnt-orange ring with 2px offset. Press: scale .97.</p></section>
      <section class="card card-pad"><h2 style="font-size:17px;margin-bottom:12px">Status &amp; tags</h2><div class="row" style="flex-wrap:wrap">${Object.keys(STATUS).map(pill).join("")}</div><div class="row" style="flex-wrap:wrap;margin-top:10px">${Object.values(SRC).map(([l, c]) => `<span class="tag ${c}">${l}</span>`).join("")}<span class="tag internal">Internal</span></div></section>
      <section class="card card-pad"><h2 style="font-size:17px;margin-bottom:12px">Inputs &amp; validation</h2><div class="form-grid"><label class="field"><span class="lbl">Default</span><input class="inp" placeholder="e.g. Smith deck"></label><label class="field"><span class="lbl">Error</span><input class="inp" aria-invalid="true" value="abc"><div class="err">${ic("alert", 14)} Enter a number, like 48.50</div></label></div></section>
      <section class="card card-pad"><h2 style="font-size:17px;margin-bottom:12px">Feedback</h2><div class="stack"><div class="banner warn">${ic("alert", 18)}<div><b>2 lines need a price.</b> Warning</div></div><div class="banner bad">${ic("alert", 18)}<div><b>Not sent.</b> Error with recovery</div><button class="btn sm act">Try again</button></div><div class="banner ok">${ic("check", 18)} Accepted</div><div class="banner info">Info</div><div class="skel" style="width:60%"></div></div></section>
      <section class="card card-pad"><h2 style="font-size:17px;margin-bottom:12px">Signature: the job ledger</h2><p class="meta" style="margin-bottom:12px">One calculation — cost → margin → price ex GST → GST → total — rendered identically on every stage. Collapses to a sticky ink bar on phones.</p><div style="max-width:340px">${ledgerCard(demo).replace("ledger-mobile", "ledger-mobile hidden-demo")}</div></section></div>`;
  }

  // ---------- dialogs ----------
  const dlg = () => $("#dlg");
  function openSheet(html, side) { const d = dlg(); d.className = "sheet" + (side ? " side" : ""); d.innerHTML = html; d.showModal(); const f = d.querySelector("[autofocus],input,select,textarea,button.primary"); f && f.focus(); }
  function closeSheet() { dlg().open && dlg().close(); }
  const head = (t, sub) => `<div class="sheet-head"><div><h2>${t}</h2>${sub ? `<p class="meta" style="margin-top:4px">${sub}</p>` : ""}</div><button class="iconbtn" data-a="close" aria-label="Close">${ic("x", 18)}</button></div>`;

  function readLineForm(f, l) {
    const v = Object.fromEntries(new FormData(f)), x = { ...l }, err = {};
    const n = (k, req) => { if (!(k in v)) return; const val = num(v[k]); if ((val == null && req) || (val != null && (isNaN(val) || val < 0))) err[k] = "Enter a number of 0 or more."; else x[k] = val; };
    n("qty", true); n("scope", true); n("prod", true); n("rate", false);
    if (v.sellmode === "set") { const s = num(v.sellRate); if (s == null || isNaN(s) || s < 0) err.sellRate = "Enter your sell rate, e.g. 75"; else { x.sellRate = s; x.useMargin = false; } }
    else { x.sellRate = null; x.useMargin = v.sellmode === "margin"; }
    if ("clientLabel" in v) x.clientLabel = v.clientLabel.trim() || null;
    x.optional = !!v.optional; x.excluded = !!v.excluded;
    return { x, err };
  }
  function liveLine() {
    const f = dlg().querySelector('form[data-form="line"]'); if (!f) return;
    const j = job(f.dataset.j), l = j.areas.flatMap((a) => a.lines).find((y) => y.id === f.dataset.l), { x } = readLineForm(f, l);
    const c = lineCost({ ...x, excluded: false }), s = lineSell({ ...x, excluded: false }, j.margin);
    $("#lw-cost").textContent = c == null ? "Needs a cost" : $$(c);
    $("#lw-sell").textContent = s == null ? "—" : $$(s);
    const m = s ? (s - c) / s : null; const el = $("#lw-m"); el.textContent = m == null ? "—" : `${pct(m)} · ${$$(s - c)}`; el.style.color = m != null && m < 0 ? "var(--bad)" : "";
    const tg = S.company.margin, w = $("#lw-warn");
    w.className = "margin-guard " + (m == null ? "" : m < 0 ? "bad" : m < tg - 0.0005 ? "warn" : "ok");
    w.innerHTML = m == null ? "" : m < 0 ? `${ic("alert", 16)} <span><b>Below cost.</b> You lose ${$$(c - s)} on this line. Saving needs a second confirm.</span>`
      : m < tg - 0.0005 ? `${ic("alert", 16)} <span><b>Below your ${pct(tg)} target.</b> ${$$(+(s * tg - (s - c)).toFixed(2))} less margin than at target.</span>`
      : `${ic("check", 16)} <span>At or above your ${pct(tg)} target margin.</span>`;
    const sb = dlg().querySelector('[data-a="save-line"]'); if (sb && !(m != null && m < 0)) { sb.dataset.confirm = ""; sb.classList.remove("danger-solid"); sb.textContent = "Save line"; }
    f.querySelector("[name=sellRate]").disabled = f.querySelector("[name=sellmode]:checked")?.value !== "set";
  }
  function sheetWork(j, l) {
    const ro = stageInfo(j).locked, isL = l.kind === "labour", a = j.areas.find((x) => x.lines.includes(l)), role = S.labour.find((r) => r.id === l.role), b = sellBasis(l);
    const costChain = isL ? [[`${l.scope} ${l.scopeUnit}`, "Scope from job details"], [`× ${l.prod} h/${l.scopeUnit}`, "Productivity (Rates → Productivity)"], ...(l.cf && l.cf !== 1 ? [[`× ${l.cf}`, "Site conditions (Estimate → Site conditions)"]] : []), [`= ${lineQty(l)} h`, "Labour hours"], [`× ${l.rate == null ? "?" : $$(l.rate)}/h`, `${role ? role.role : "Labour"} cost`]]
      : [[`${l.qty} ${l.unit}`, l.note || "Quantity"], [`× ${l.rate == null ? "?" : $$(l.rate)}/${l.unit}`, SRC[l.src][0] + " (cost)"]];
    const sellRow = b.how === "margin" ? [`÷ (1 − ${pct(j.margin)})`, "Job margin"] : [`${lineQty(l)} ${lineUnit(l)} × ${$$(b.rate)}`, b.label];
    const kind = l.kind === "sub" ? "Subcontract" : l.kind[0].toUpperCase() + l.kind.slice(1);
    openSheet(`${head(esc(l.desc), `${esc(a.name)} · ${kind}`)}
      <div class="sheet-body stack"><div><div class="eyebrow">How this line is priced</div><ul class="chain">${costChain.map(([k, op]) => `<li><span class="k">${esc(k)}</span><span class="op">${esc(op)}</span></li>`).join("")}
        <li class="res"><span>Cost to you <span class="tag internal">Internal</span></span><span class="num" id="lw-cost">${lineCost(l) == null ? "Needs a cost" : $$(lineCost(l))}</span></li>
        <li><span class="k">${esc(sellRow[0])}</span><span class="op">${esc(sellRow[1])}</span></li>
        <li class="res"><span>Client price ex GST</span><span class="num" id="lw-sell">${lineSell(l, j.margin) == null ? "—" : $$(lineSell(l, j.margin))}</span></li>
        <li><span class="k">Margin on this line</span><span class="num" id="lw-m">${lineSell(l, j.margin) ? `${pct(lineMargin(l, j.margin))} · ${$$(lineSell(l, j.margin) - lineCost(l))}` : "—"}</span></li></ul><div class="meta" id="lw-warn" role="status" style="color:var(--bad)"></div></div>
      ${ro ? `<div class="banner info">${ic("lock", 18)} Locked to the ${j.status === "won" ? "accepted" : "sent"} quote.</div>` : `<form class="stack" data-form="line" data-j="${j.id}" data-l="${l.id}" novalidate>
        <div class="eyebrow">Cost</div><div class="split">
        ${isL ? `<label class="field"><span class="lbl">Scope (${esc(l.scopeUnit)})</span><input class="inp num" name="scope" inputmode="decimal" value="${l.scope}"><div class="err" role="alert"></div></label><label class="field"><span class="lbl">Hours per ${esc(l.scopeUnit)}</span><input class="inp num" name="prod" inputmode="decimal" value="${l.prod}"><div class="err" role="alert"></div></label>`
          : `<label class="field"><span class="lbl">Quantity (${esc(l.unit)})</span><input class="inp num" name="qty" inputmode="decimal" value="${l.qty}"><div class="err" role="alert"></div></label>`}
        <label class="field"><span class="lbl">Cost rate ($ per ${esc(lineUnit(l))})</span><span class="prefix"><em>$</em><input class="inp num" name="rate" inputmode="decimal" value="${l.rate ?? ""}" placeholder="Needs a cost"></span><div class="err" role="alert"></div></label></div>
        <div class="eyebrow">Client price</div><div class="radio-cards" role="radiogroup" aria-label="How the client price is set">
          <label class="radio-card"><input type="radio" name="sellmode" value="margin" ${b.how === "margin" ? "checked" : ""}><div><b>Use the job margin</b><div class="meta">${pct(j.margin)} — moves when you change the job’s margin</div></div></label>
          ${isL && role && role.charge != null ? `<label class="radio-card"><input type="radio" name="sellmode" value="charge" ${b.how === "charge" ? "checked" : ""}><div><b>Use ${esc(role.role)} charge-out</b><div class="meta">${$$(role.charge)}/h from your labour rates</div></div></label>` : ""}
          <label class="radio-card"><input type="radio" name="sellmode" value="set" ${b.how === "set" ? "checked" : ""}><div class="grow"><b>Set my own price</b><div class="meta" style="margin-bottom:8px">A fixed client price per ${esc(lineUnit(l))}, separate from your cost</div>
            <span class="prefix" style="display:block;max-width:180px"><em>$</em><input class="inp num" name="sellRate" inputmode="decimal" value="${l.sellRate ?? ""}" placeholder="e.g. ${l.rate ? Math.ceil(l.rate * 1.3) : 75}" aria-label="Sell rate per ${esc(lineUnit(l))}" ${b.how === "set" ? "" : "disabled"}></span><div class="err" role="alert"></div></div></label></div>
        <div class="eyebrow">On the quote</div>
        <label class="field"><span class="lbl">Client label <span class="meta" style="font-weight:400">optional</span></span><input class="inp" name="clientLabel" value="${esc(l.clientLabel || "")}" placeholder="${esc(l.desc)}"><div class="hint">What the client reads instead of your internal name.</div></label>
        <label class="row" style="gap:10px"><input type="checkbox" name="optional" ${l.optional ? "checked" : ""} style="width:20px;height:20px;accent-color:#d45600"> Optional extra — priced on the quote, not in the total</label>
        <label class="row" style="gap:10px"><input type="checkbox" name="excluded" ${l.excluded ? "checked" : ""} style="width:20px;height:20px;accent-color:#d45600"> Leave out of this quote (listed as “Not included”)</label></form>`}
      </div>${ro ? "" : `<div class="sheet-foot"><button class="btn danger quiet" data-a="del-line" data-j="${j.id}" data-l="${l.id}" style="margin-right:auto">Delete</button><button class="btn" data-a="dup-line" data-j="${j.id}" data-l="${l.id}">Duplicate</button><button class="btn primary" data-a="save-line">Save line</button></div>`}`, true);
    if (!ro) { dlg().querySelector("form").addEventListener("input", liveLine); liveLine(); }
  }

  function rateBookOptions() {
    const g = (label, arr, kind, nm) => `<optgroup label="${label}">${arr.map((x) => `<option value="${kind}:${x.id}">${esc(x[nm])}${x.rate == null ? " — needs a price" : ` — ${$$(x.rate)}/${esc(x.unit)}`}</option>`).join("")}</optgroup>`;
    return `<option value="">Type my own</option>${g("Materials", S.materials, "material", "name")}${g("Subcontract", S.subRates, "sub", "desc")}${g("Plant & hire", S.plant, "plant", "item")}`;
  }
  function sheetAddLine(j, a) {
    openSheet(`${head("Add line", esc(a.name))}<form class="sheet-body stack" data-form="newline" data-j="${j.id}" data-ar="${a.id}" novalidate>
      <label class="field"><span class="lbl">Type</span><select class="inp" name="kind"><option value="material">Material</option><option value="labour">Labour</option><option value="sub">Subcontract</option><option value="plant">Plant & hire</option></select></label>
      <label class="field" data-show="other"><span class="lbl">From your rate book</span><select class="inp" name="pick">${rateBookOptions()}</select><div class="hint">Fills cost and sell from Rates. You can still change them for this job.</div></label>
      <label class="field"><span class="lbl">Description</span><input class="inp" name="desc" placeholder="e.g. H3.2 joists 190 × 45"><div class="err" role="alert"></div></label>
      <div class="split" data-show="other"><label class="field"><span class="lbl">Quantity</span><input class="inp num" name="qty" inputmode="decimal" placeholder="0"><div class="err" role="alert"></div></label><label class="field"><span class="lbl">Unit</span><input class="inp" name="unit" placeholder="lm, m², each"></label></div>
      <div data-show="labour" hidden class="stack"><label class="field"><span class="lbl">Who does it</span><select class="inp" name="role">${S.labour.map((r) => `<option value="${r.id}">${esc(r.role)} — ${$$(r.cost)}/h cost${r.charge ? `, ${$$(r.charge)}/h charge-out` : ""}</option>`).join("")}</select></label>
        <div class="split"><label class="field"><span class="lbl">Scope</span><input class="inp num" name="scope" inputmode="decimal" placeholder="e.g. 12"><div class="err" role="alert"></div></label><label class="field"><span class="lbl">Scope unit</span><input class="inp" name="scopeUnit" placeholder="m², lm, each" value="m²"></label></div>
        <label class="field"><span class="lbl">Hours per unit</span><input class="inp num" name="prod" inputmode="decimal" placeholder="e.g. 0.8"><div class="err" role="alert"></div></label></div>
      <div class="split"><label class="field" data-show="other"><span class="lbl">Cost rate</span><span class="prefix"><em>$</em><input class="inp num" name="rate" inputmode="decimal" placeholder="Leave blank if unknown"></span><div class="err" role="alert"></div></label>
        <label class="field"><span class="lbl">Sell rate <span class="meta" style="font-weight:400">optional</span></span><span class="prefix"><em>$</em><input class="inp num" name="sellRate" inputmode="decimal" placeholder="Job margin"></span><div class="hint">Blank = cost ÷ (1 − ${pct(j.margin)})</div><div class="err" role="alert"></div></label></div>
    </form><div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="save-new-line">Add line</button></div>`);
  }

  function sheetRate(kind, id) {
    const list = { material: S.materials, labour: S.labour, sub: S.subRates, plant: S.plant, prod: S.productivity }[kind], r = list.find((x) => x.id === id);
    const name = r.name || r.role || r.desc || r.item || r.op, unit = kind === "labour" ? "h" : r.unit, cost = kind === "labour" ? r.cost : r.rate, sell = kind === "labour" ? r.charge : r.sell;
    const calc = cost == null ? null : sellOf(cost, S.company.margin);
    if (kind === "prod") return openSheet(`${head(esc(r.op), `${esc(r.area)} · person-hours per ${esc(r.unit)}`)}<form class="sheet-body stack" data-form="rate" data-k="prod" data-id="${r.id}" novalidate>
      <label class="field"><span class="lbl">Hours per ${esc(r.unit)}</span><input class="inp num" name="hrs" inputmode="decimal" value="${r.hrs ?? ""}" placeholder="Needs a rate" autofocus><div class="err" role="alert"></div><div class="hint">Quotr benchmark: ${r.bench == null ? "none" : r.bench + " h/" + esc(r.unit)}. Lower means less labour time.</div></label>
      <div class="banner info">Applies to new estimates. Jobs you’ve already priced keep their hours.</div></form>
      <div class="sheet-foot">${r.bench != null ? `<button class="btn quiet" data-a="rate-bench" data-k="prod" data-id="${r.id}" style="margin-right:auto">Use benchmark</button>` : ""}<button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="save-rate">Save</button></div>`);
    openSheet(`${head(esc(name), `${kind === "labour" ? "Labour" : kind === "sub" ? "Subcontract" : kind === "plant" ? "Plant & hire" : esc(r.cat + " · " + r.fam)} · per ${esc(unit)}`)}<form class="sheet-body stack" data-form="rate" data-k="${kind}" data-id="${r.id}" novalidate>
      <label class="field"><span class="lbl">Your cost per ${esc(unit)}</span><span class="prefix"><em>$</em><input class="inp num" name="cost" inputmode="decimal" value="${cost ?? ""}" placeholder="What you pay" autofocus></span><div class="err" role="alert"></div>${r.bench != null ? `<div class="hint">Quotr benchmark ${$$(r.bench)}/${esc(unit)}</div>` : ""}</label>
      ${kind === "material" ? `<label class="field"><span class="lbl">Supplier <span class="meta" style="font-weight:400">optional</span></span><input class="inp" name="supplier" value="${esc(r.supplier || "")}" placeholder="e.g. Carters Silverdale"></label>` : ""}
      <div class="eyebrow">${kind === "labour" ? "Charge-out to clients" : "Sell price to clients"}</div><div class="radio-cards">
        <label class="radio-card"><input type="radio" name="sellmode" value="margin" ${sell == null ? "checked" : ""}><div><b>Calculate from margin</b><div class="meta">${pct(S.company.margin)} company margin${calc != null ? ` → ${$$(calc)}/${esc(unit)}` : ""}</div></div></label>
        <label class="radio-card"><input type="radio" name="sellmode" value="set" ${sell != null ? "checked" : ""}><div class="grow"><b>${kind === "labour" ? "Set my own charge-out" : "Set my own sell price"}</b><div class="meta" style="margin-bottom:8px">Used on every new estimate instead of the margin</div><span class="prefix" style="display:block;max-width:180px"><em>$</em><input class="inp num" name="sell" inputmode="decimal" value="${sell ?? ""}" aria-label="Sell per ${esc(unit)}"></span><div class="err" role="alert"></div></div></label></div>
      <div class="banner info">Changes apply to new estimates. Jobs you’ve already priced keep their prices.</div></form>
      <div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="save-rate">Save rate</button></div>`);
  }

  function sheetNewRate(kind) {
    const groups = [...new Set((kind === "sub" ? S.subRates.map((x) => x.group) : S.materials.map((x) => x.cat)))];
    openSheet(`${head(kind === "sub" ? "Add subcontract rate" : kind === "plant" ? "Add plant or hire rate" : "Add material")}<form class="sheet-body stack" data-form="newrate" data-k="${kind}" novalidate>
      ${kind !== "plant" ? `<label class="field"><span class="lbl">${kind === "sub" ? "Group" : "Category"}</span><input class="inp" name="group" list="rgroups" placeholder="${kind === "sub" ? "e.g. Electrical" : "e.g. Framing"}"><datalist id="rgroups">${groups.map((g) => `<option value="${esc(g)}">`).join("")}</datalist></label>` : ""}
      <label class="field"><span class="lbl">Name</span><input class="inp" name="name" placeholder="${kind === "sub" ? "e.g. Install exterior downlight" : kind === "plant" ? "e.g. Scissor lift" : "e.g. H3.2 radiata 190 × 45"}" autofocus><div class="err" role="alert"></div></label>
      <div class="split"><label class="field"><span class="lbl">Unit</span><input class="inp" name="unit" placeholder="each, m², day"><div class="err" role="alert"></div></label><label class="field"><span class="lbl">Your cost</span><span class="prefix"><em>$</em><input class="inp num" name="cost" inputmode="decimal" placeholder="Blank if unknown"></span><div class="err" role="alert"></div></label></div>
      <label class="field"><span class="lbl">Sell price <span class="meta" style="font-weight:400">optional</span></span><span class="prefix"><em>$</em><input class="inp num" name="sell" inputmode="decimal" placeholder="Blank = use margin"></span><div class="err" role="alert"></div></label></form>
      <div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="save-new-rate">Add rate</button></div>`);
  }

  function suggestDesc(a) {
    const items = a.lines.filter((l) => !l.excluded && !l.optional && l.kind !== "labour").map((l) => (l.clientLabel || l.desc).replace(/^./, (c) => c.toLowerCase()));
    const hasLab = a.lines.some((l) => l.kind === "labour" && !l.excluded);
    return `Supply and install ${items.length > 1 ? items.slice(0, -1).join(", ") + " and " + items.slice(-1) : items[0] || "the work described"}.${hasLab ? " Includes all labour for this area." : ""}`;
  }
  function sheetAreaDesc(j, a) {
    openSheet(`${head("Work area description", esc(a.name))}<form class="sheet-body stack" data-form="areadesc" data-j="${j.id}" data-ar="${a.id}" novalidate>
      <p class="meta">Shown on the quote under “${esc(a.name)}”. Write it for the client: what’s included, in plain words. Costs, margins and internal notes never appear.</p>
      <label class="field"><span class="lbl">Description</span><textarea class="inp" name="desc" maxlength="600" rows="5" placeholder="e.g. Remove the existing deck and build a new 24 m² kwila deck on treated framing.">${esc(a.clientDesc || "")}</textarea><div class="hint"><span id="dcount">${(a.clientDesc || "").length}</span>/600 · one to three sentences reads best</div></label>
      <div class="row" style="flex-wrap:wrap"><button type="button" class="btn sm" data-a="desc-suggest" data-j="${j.id}" data-ar="${a.id}">Use suggested wording</button><span class="meta">Built from this work area’s lines</span></div>
      <div><div class="eyebrow">Preview on the quote</div><div class="doc-mini"><b>${esc(a.name)}</b><p id="dprev">${esc(a.clientDesc || "") || '<span class="muted">No description — the client sees only the name.</span>'}</p></div></div>
      ${j.status === "quote" ? `<div class="banner info">Updates the draft quote straight away.</div>` : ""}</form>
      <div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="save-area-desc">Save description</button></div>`);
    const f = dlg().querySelector("form"); f.addEventListener("input", () => { const v = f.elements.desc.value; $("#dcount").textContent = v.length; $("#dprev").innerHTML = esc(v) || '<span class="muted">No description — the client sees only the name.</span>'; });
  }
  function sheetCond(j) {
    const pct0 = (f) => (f ? `+${Math.round(f * 100)}%` : "no change");
    openSheet(`${head("Site conditions", "These adjust labour hours on this job")}<form class="sheet-body stack" data-form="cond" data-j="${j.id}" novalidate>
      ${Object.entries(COND).map(([k, [lbl, opts]]) => `<fieldset class="cond-set"><legend class="lbl">${lbl}</legend><div class="seg" role="radiogroup">${opts.map(([o, f]) => `<button type="button" role="radio" data-a="cond-pick" data-k="${k}" data-v="${esc(o)}" aria-checked="${j.cond[k] === o}" aria-pressed="${j.cond[k] === o}">${esc(o)} <span class="meta">${k === "hazard" ? (o === "Suspected" ? "flag" : "") : pct0(f)}</span></button>`).join("")}</div><input type="hidden" name="${k}" value="${esc(j.cond[k] || "")}"></fieldset>`).join("")}
      <div class="banner info" id="condsum">Labour adjustment on this job: <b>${pct0(condFactor(j) - 1)}</b></div></form>
      <div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="save-cond">Save conditions</button></div>`);
  }
  function sheetVarDetails(j, v) {
    const R = ["Client request", "Site condition", "Design change", "Omission (credit)"];
    openSheet(`${head(v ? "Edit variation" : "New variation", "Priced change to the accepted contract")}<form class="sheet-body stack" data-form="vardetails" data-j="${j.id}" data-v="${v ? v.id : ""}" novalidate>
      <label class="field"><span class="lbl">What’s changing?</span><input class="inp" name="title" value="${esc(v ? v.title : "")}" placeholder="e.g. Extra step at deck edge" autofocus><div class="err" role="alert"></div></label>
      ${v ? `<label class="field"><span class="lbl">Description for the client</span><textarea class="inp" name="desc" rows="4" placeholder="What’s changing and why, in plain words.">${esc(v.desc || "")}</textarea><div class="err" role="alert"></div></label>
      <label class="field"><span class="lbl">Time impact (working days)</span><input class="inp num" name="days" inputmode="numeric" value="${v.days || 0}" style="max-width:120px"><div class="hint">0 if it doesn’t change the programme</div><div class="err" role="alert"></div></label>
      <label class="field"><span class="lbl">Internal notes <span class="meta" style="font-weight:400">never shown to the client</span></span><textarea class="inp" name="notes" rows="2" placeholder="Who asked, photos taken, anything to remember">${esc(v.notes || "")}</textarea></label>` : `<p class="meta">Next you’ll add the description and lines.</p>`}</form>
      <div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="save-var-details">${v ? "Save" : "Create draft"}</button></div>`);
  }
  function sheetVarLine(j, v, l) {
    const isL = l && l.kind === "labour", credit = l && (l.qty < 0 || l.scope < 0);
    openSheet(`${head(l ? "Edit line" : "Add line", `V${v.no} · ${esc(v.title)}`)}<form class="sheet-body stack" data-form="varline" data-j="${j.id}" data-v="${v.id}" data-l="${l ? l.id : ""}" novalidate>
      <label class="field"><span class="lbl">Type</span><select class="inp" name="kind"><option value="material" ${l && l.kind === "material" ? "selected" : ""}>Material</option><option value="labour" ${isL ? "selected" : ""}>Labour</option><option value="sub" ${l && l.kind === "sub" ? "selected" : ""}>Subcontract</option></select></label>
      <label class="field"><span class="lbl">Description</span><input class="inp" name="desc" value="${esc(l ? l.desc : "")}" placeholder="e.g. Extra 2 m² decking"><div class="err" role="alert"></div></label>
      <div class="split"><label class="field"><span class="lbl">Quantity <span class="meta" style="font-weight:400">(hours for labour)</span></span><input class="inp num" name="qty" inputmode="decimal" value="${l ? Math.abs(isL ? l.scope : l.qty) : ""}"><div class="err" role="alert"></div></label><label class="field"><span class="lbl">Unit</span><input class="inp" name="unit" value="${esc(l ? lineUnit(l) : "each")}"></label></div>
      <label class="field"><span class="lbl">Who does it <span class="meta" style="font-weight:400">labour only</span></span><select class="inp" name="role">${S.labour.map((r) => `<option value="${r.id}" ${l && l.role === r.id ? "selected" : ""}>${esc(r.role)} — ${$$(r.cost)}/h${r.charge ? ` · charge-out ${$$(r.charge)}` : ""}</option>`).join("")}</select></label>
      <div class="split"><label class="field"><span class="lbl">Cost rate</span><span class="prefix"><em>$</em><input class="inp num" name="rate" inputmode="decimal" value="${l && l.rate != null && !isL ? l.rate : ""}" placeholder="${isL ? "From role" : "Blank if unknown"}"></span><div class="err" role="alert"></div></label>
        <label class="field"><span class="lbl">Sell rate <span class="meta" style="font-weight:400">optional</span></span><span class="prefix"><em>$</em><input class="inp num" name="sellRate" inputmode="decimal" value="${l && l.sellRate != null ? l.sellRate : ""}" placeholder="Job margin"></span><div class="err" role="alert"></div></label></div>
      <label class="row" style="gap:10px"><input type="checkbox" name="credit" ${credit ? "checked" : ""} style="width:20px;height:20px;accent-color:#d45600"> This is a credit (work removed from the contract)</label></form>
      <div class="sheet-foot">${l ? `<button class="btn danger quiet" data-a="var-line-del" data-j="${j.id}" data-v="${v.id}" data-l="${l.id}" style="margin-right:auto">Remove</button>` : ""}<button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="save-var-line">${l ? "Save line" : "Add line"}</button></div>`);
  }

  function sheetNewJob() {
    openSheet(`${head("New job", "Name it now. Details and questions come next.")}<form class="sheet-body stack" data-form="newjob" novalidate>
      <label class="field"><span class="lbl">What’s the job?</span><input class="inp" name="name" placeholder="e.g. Deck & pergola" autofocus required><div class="err" role="alert"></div></label>
      <label class="field"><span class="lbl">Client</span><input class="inp" name="client" list="custs" placeholder="Start typing a name, or leave blank"><datalist id="custs">${S.customers.map((c) => `<option value="${esc(c.name)}">`).join("")}</datalist><div class="hint">Pick a saved client or type a new one.</div></label>
      <label class="field"><span class="lbl">Site address <span class="meta" style="font-weight:400">optional</span></span><input class="inp" name="site" placeholder="e.g. 12 Example Rd, Ōrewa"></label>
      <label class="field"><span class="lbl">Describe the work</span><textarea class="inp" name="brief" placeholder="Sizes, materials, access, what’s included and what isn’t. Write it like you’d tell your leading hand."></textarea><div class="err" role="alert"></div></label>
    </form><div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="create-job">Create job</button></div>`);
  }

  function setErr(form, name, msg) { const i = form.querySelector(`[name="${name}"]`); if (!i) return; const e = i.closest(".field, .radio-card")?.querySelector(".err"); i.setAttribute("aria-invalid", msg ? "true" : "false"); if (e) e.innerHTML = msg ? `${ic("alert", 14)} ${msg}` : ""; }
  const num = (v) => (v === "" || v == null ? null : Number(String(v).replace(/[$,\s]/g, "")));

  function toast(msg, undo) { document.querySelectorAll(".toast").forEach((t) => t.remove()); const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.innerHTML = `<span>${msg}</span>${undo ? '<button data-a="undo">Undo</button>' : ""}`; document.body.appendChild(t); setTimeout(() => t.remove(), 4200); }
  let undoStack = null;
  const snapshot = () => JSON.stringify(S);
  function fails() { if (ui.failNext) { ui.failNext = false; return true; } return false; }

  // ---------- router ----------
  function parse() { const h = location.hash.replace(/^#\/?/, ""); const [path, qs] = h.split("?"); const params = Object.fromEntries(new URLSearchParams(qs || "")); return { parts: path.split("/").filter(Boolean), params }; }
  function render(keepScroll) {
    const { parts, params } = parse(); const sec = parts[0] || "today"; let inner;
    S.jobs.forEach((j) => { if (j.cond && !j._cf) applyCond(j); });
    if (!keepScroll) { if (params.q != null) ui.jobQ = params.q; if (params.view) ui.estView = params.view; if (params.range) ui.range = params.range; if (params.pmode) ui.priceMode = params.pmode; if (params.checks) ui.checksOpen = true; if (params.hide && job(parts[1])) job(parts[1]).show = { qty: !params.hide.includes("qty"), price: !params.hide.includes("price") }; if (parts[2] === "estimate") ui.estArea = params.area || ""; if (params.pres) ui.pres = params.pres;
      if ((params.state || "").includes("ready") && job(parts[1])) { const j = job(parts[1]); j.areas.forEach((a) => a.lines.forEach((l) => { if (l.rate == null && !l.excluded) { l.rate = l.kind === "sub" ? 780 : 62.5; l.src = l.kind === "sub" ? "quote" : "mine"; } })); j.reviewed = true; j.status = "quote"; } }
    if (sec === "jobs" && parts[1]) inner = vJob(parts[1], parts[2], parts[3]);
    else if (sec === "jobs") inner = vJobs(params);
    else if (sec === "rates") { if (params.need) ui.matNeed = true; inner = vRates(parts[1]); }
    else if (sec === "analytics") inner = vAnalytics();
    else if (sec === "contacts") inner = vContacts();
    else if (sec === "settings") inner = vSettings(parts[1]);
    else if (sec === "more") inner = vMore();
    else if (sec === "system") inner = vSystem();
    else inner = vToday();
    const y = window.scrollY;
    $("#root").innerHTML = shell([sec], inner);
    document.title = `${{ today: "Today", jobs: parts[1] ? (job(parts[1]) || {}).name || "Job" : "Jobs", rates: "Rates", analytics: "Analytics", contacts: "Contacts", settings: "Settings", more: "More", system: "Design system" }[sec] || "Today"} · Quotr prototype`;
    if (keepScroll) window.scrollTo(0, y);
    bindInputs();
    // Deep links for review/screenshots, e.g. ?open=work:l5  ?open=newjob  ?state=generating
    if (!keepScroll && (params.open || /gen|send/.test(params.state || ""))) demo(parts, params);
  }
  function demo(parts, p) {
    const j = job(parts[1]);
    const ps = p.state || "";
    if (ps.includes("generating") && j) { ui.generating = j.id; render(true); }
    if (ps.includes("generror") && j) { ui.genError = j.id; render(true); }
    if (ps.includes("senderror") && j) { ui.sendError = j.id; render(true); }
    if (!p.open) return;
    const [k, arg] = p.open.split(":");
    setTimeout(() => {
      if (k === "work" && j) sheetWork(j, j.areas.flatMap((x) => x.lines).find((x) => x.id === arg));
      else if (k === "newjob") { sheetNewJob(); if (arg === "invalid") document.querySelector('[data-a="create-job"]').click(); }
      else document.querySelector(`[data-a="${k}"]${arg ? `[data-id="${arg}"]` : ""}`)?.click();
      if (k === "send" && arg === "go") document.querySelector('[data-a="send"]').click();
    }, 30);
  }
  window.addEventListener("hashchange", () => { closeSheet(); render(); window.scrollTo(0, 0); $("#content") && $("#content").focus({ preventScroll: true }); });

  function bindInputs() {
    const jq = $("#jobq"); if (jq) jq.oninput = () => { ui.jobQ = jq.value; const pos = jq.selectionStart; render(true); const n = $("#jobq"); n.focus(); n.setSelectionRange(pos, pos); };
    const eq = $("#estq"); if (eq) eq.oninput = () => { ui.estQ = eq.value; const pos = eq.selectionStart; render(true); const n = $("#estq"); n.focus(); n.setSelectionRange(pos, pos); };
    const mq = $("#matq"); if (mq) mq.oninput = () => { ui.matQ = mq.value; const pos = mq.selectionStart; render(true); const n = $("#matq"); n.focus(); n.setSelectionRange(pos, pos); };
    const ea = $("#estarea"); if (ea) ea.onchange = () => { ui.estArea = ea.value; render(true); };
    const mc = $("#matcat"); if (mc) mc.onchange = () => { ui.matCat = mc.value; render(true); };
    const mg = $("#mg"), mgr = $("#mgr");
    if (mg) { const j = job(parse().parts[1]); const apply = (v, src) => { const n = num(v); if (n == null || isNaN(n) || n < 0 || n >= 90) { $("#mgerr").textContent = "Enter a margin between 0 and 89%."; mg.setAttribute("aria-invalid", "true"); return; } j.margin = n / 100; j.reviewed = false; save(); render(true); const el = $(src === "r" ? "#mgr" : "#mg"); el && el.focus(); };
      mg.onchange = () => apply(mg.value, "m"); mgr.oninput = () => apply(mgr.value, "r"); }
    document.querySelectorAll('[data-a="answer"]').forEach((inp) => (inp.onchange = () => { const j = job(inp.dataset.id); j.answers[+inp.dataset.i][1] = inp.value.trim() || null; save(); render(true); toast("Answer saved"); }));
    document.querySelectorAll('[data-a="site"]').forEach((inp) => (inp.onchange = () => { const j = job(inp.dataset.id); j.site = inp.value.trim(); save(); render(true); toast("Site address saved"); }));
    document.querySelectorAll('[data-a="lab-cost"]').forEach((inp) => (inp.onchange = () => { const r = S.labour.find((x) => x.id === inp.dataset.id); const n = num(inp.value); if (n == null || isNaN(n) || n <= 0) { inp.setAttribute("aria-invalid", "true"); toast("Enter an hourly cost above $0"); return; } r.cost = n; save(); render(true); toast(`${r.role} cost saved · applies to new estimates`); }));
    const cb = document.querySelector('[data-a="reviewed"]'); if (cb) cb.onchange = () => { const j = job(cb.dataset.id); j.reviewed = cb.checked; if (cb.checked && j.status === "pricing") j.status = "quote"; if (!cb.checked && j.status === "quote") j.status = "pricing"; save(); render(true); toast(cb.checked ? "Price checked — quote unlocked" : "Quote locked until price is checked"); };
    const br = document.querySelector('[data-a="brand"]'); if (br) br.onchange = () => { S.company.brand = br.value; save(); toast("Quote colour saved"); };
  }

  // ---------- actions ----------
  document.addEventListener("change", (e) => { const f = e.target.closest('form[data-form="newline"]'); if (!f) return; const el = f.elements;
    if (e.target.name === "kind") { const isL = e.target.value === "labour"; f.querySelectorAll("[data-show]").forEach((x) => (x.hidden = (x.dataset.show === "labour") !== isL)); }
    if (e.target.name === "pick" && e.target.value) { const [k, id] = e.target.value.split(":"), r = { material: S.materials, sub: S.subRates, plant: S.plant }[k].find((x) => x.id === id);
      el.kind.value = k; el.desc.value = r.name || r.desc || r.item; el.unit.value = r.unit; el.rate.value = r.rate ?? ""; el.sellRate.value = r.sell ?? ""; f.dataset.src = r.src; } });
  document.addEventListener("submit", (e) => { const f = e.target.closest("form[data-form]"); if (!f) return; e.preventDefault();
    if (f.dataset.form === "company") { let ok = true; const v = Object.fromEntries(new FormData(f));
      setErr(f, "trading", v.trading.trim() ? "" : "Add the name clients know you by."); ok = ok && !!v.trading.trim();
      const em = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email); setErr(f, "email", em ? "" : "Enter an email like office@yourbusiness.co.nz"); ok = ok && em;
      const g = /^\d{2,3}-?\d{3}-?\d{3}$/.test(v.gstNo.trim()); setErr(f, "gstNo", g ? "" : "GST numbers have 8 or 9 digits, e.g. 123-456-789"); ok = ok && g;
      if (!ok) { f.querySelector('[aria-invalid="true"]').focus(); return; }
      Object.assign(S.company, { trading: v.trading.trim(), legal: v.legal, email: v.email, phone: v.phone, address: v.address, gstNo: v.gstNo.trim() }); save(); toast("Business details saved"); } });

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-a]"); const row = e.target.closest("tr[data-href]"); const lr = e.target.closest("tr.lrow");
    if (!t && lr && !e.target.closest("a,button,input,label")) { const j = job(lr.dataset.j); sheetWork(j, j.areas.flatMap((x) => x.lines).find((x) => x.id === lr.dataset.l)); return; }
    if (!t && row && !e.target.closest("a,button,input")) { location.hash = row.dataset.href; return; }
    if (!t) return; const a = t.dataset.a, d = t.dataset;
    const keep = () => { save(); render(true); };
    switch (a) {
      case "area-desc": { const j = job(d.j); sheetAreaDesc(j, j.areas.find((a) => a.id === d.ar)); break; }
      case "desc-suggest": { const j = job(d.j), a = j.areas.find((x) => x.id === d.ar), f = dlg().querySelector("form"); f.elements.desc.value = suggestDesc(a); f.dispatchEvent(new Event("input")); f.elements.desc.focus(); break; }
      case "save-area-desc": { const f = dlg().querySelector("form"), j = job(f.dataset.j), a = j.areas.find((x) => x.id === f.dataset.ar); undoStack = snapshot(); a.clientDesc = f.elements.desc.value.trim(); j.history.unshift(["Just now", `Quote wording changed: ${a.name}`]); closeSheet(); keep(); toast(a.clientDesc ? "Description saved · shown on the quote" : "Description removed", true); break; }
      case "cond": sheetCond(job(d.id)); break;
      case "cond-pick": { const f = dlg().querySelector("form"), j = job(f.dataset.j); t.closest(".seg").querySelectorAll("button").forEach((b) => { b.setAttribute("aria-pressed", b === t); b.setAttribute("aria-checked", b === t); }); f.elements[d.k].value = d.v;
        const tmp = { cond: Object.fromEntries(Object.keys(COND).map((k) => [k, f.elements[k].value])) }; const fx = condFactor(tmp) - 1; $("#condsum").innerHTML = `Labour adjustment on this job: <b>${fx ? "+" + Math.round(fx * 100) + "%" : "no change"}</b>`; break; }
      case "save-cond": { const f = dlg().querySelector("form"), j = job(f.dataset.j); undoStack = snapshot(); Object.keys(COND).forEach((k) => (j.cond[k] = f.elements[k].value || null)); applyCond(j); j.reviewed = false;
        if (j.cond.hazard === "Suspected" && !j.assumptions.some((x) => /hazardous/i.test(x))) j.assumptions.push("Testing and removal of hazardous materials (e.g. asbestos) are excluded until confirmed.");
        j.history.unshift(["Just now", `Site conditions changed · labour ${condFactor(j) === 1 ? "no change" : "+" + Math.round((condFactor(j) - 1) * 100) + "%"}`]); closeSheet(); keep(); toast("Site conditions saved · labour hours updated", true); break; }
      case "goto-checks": ui.checksOpen = true; render(true); setTimeout(() => $("#checks")?.scrollIntoView({ block: "start", behavior: "smooth" }), 30); break;
      case "goto-line": { const r = $(`#r-${d.l}`) || $(`#line-${d.l}`); ui.estView = "area"; ui.estArea = ""; if (r) { r.scrollIntoView({ block: "center" }); r.focus?.(); } break; }
      case "clear-est": ui.estView = "area"; ui.estArea = ""; ui.estQ = ""; render(true); break;
      case "new-var": sheetVarDetails(job(d.id)); break;
      case "var-edit": { const j = job(d.j); sheetVarDetails(j, j.variations.find((x) => x.id === d.v)); break; }
      case "save-var-details": { const f = dlg().querySelector("form"), j = job(f.dataset.j), v = j.variations.find((x) => x.id === f.dataset.v), x = Object.fromEntries(new FormData(f)); let ok = !!x.title.trim();
        setErr(f, "title", ok ? "" : "Say what’s changing — the client sees this.");
        if (v) { const dOk = x.desc.trim().split(/\s+/).filter(Boolean).length >= 4; setErr(f, "desc", dOk ? "" : "Describe the change in a sentence or two."); const n = num(x.days); const nOk = Number.isInteger(n) && n >= 0 && n <= 365; setErr(f, "days", nOk ? "" : "Enter whole working days, 0 or more."); ok = ok && dOk && nOk;
          if (!ok) { f.querySelector('[aria-invalid="true"]').focus(); break; } Object.assign(v, { title: x.title.trim(), reason: x.reason, desc: x.desc.trim(), days: n, notes: x.notes.trim() }); closeSheet(); keep(); toast("Variation saved"); break; }
        if (!ok) { f.elements.title.focus(); break; }
        const nv = { id: "v" + Date.now().toString(36), no: j.variations.reduce((m, y) => Math.max(m, y.no || 0), 0) + 1, title: x.title.trim(), reason: x.reason, desc: "", days: 0, notes: "", status: "draft", date: "Today", lines: [] };
        j.variations.push(nv); save(); closeSheet(); location.hash = `#/jobs/${j.id}/variations/${nv.id}`; toast("Draft created — add the description and lines"); break; }
      case "var-line": { const j = job(d.j), v = j.variations.find((x) => x.id === d.v); sheetVarLine(j, v, d.l ? v.lines.find((l) => l.id === d.l) : null); break; }
      case "save-var-line": { const f = dlg().querySelector("form"), j = job(f.dataset.j), v = j.variations.find((x) => x.id === f.dataset.v), x = Object.fromEntries(new FormData(f)); let ok = !!x.desc.trim();
        setErr(f, "desc", ok ? "" : "Describe the line."); const q = num(x.qty), rt = num(x.rate), sr = num(x.sellRate);
        const qb = q == null || isNaN(q) || q <= 0; setErr(f, "qty", qb ? "Enter a quantity above 0." : ""); const rb = rt != null && (isNaN(rt) || rt < 0); setErr(f, "rate", rb ? "Enter a number." : ""); const sb = sr != null && (isNaN(sr) || sr < 0); setErr(f, "sellRate", sb ? "Enter a number." : "");
        if (!ok || qb || rb || sb) { f.querySelector('[aria-invalid="true"]')?.focus(); break; }
        const sign = x.credit ? -1 : 1, role = S.labour.find((r) => r.id === x.role);
        const line = x.kind === "labour" ? { kind: "labour", desc: x.desc.trim(), role: role.id, scope: q * sign, scopeUnit: "h", prod: 1, rate: role.cost, sellRate: sr, src: "mine" } : { kind: x.kind, desc: x.desc.trim(), qty: q * sign, unit: x.unit || "each", rate: rt, sellRate: sr, src: rt == null ? "need" : "mine" };
        if (f.dataset.l) { const i = v.lines.findIndex((l) => l.id === f.dataset.l); v.lines[i] = { ...line, id: f.dataset.l }; } else v.lines.push({ ...line, id: "vl" + Date.now().toString(36) });
        closeSheet(); keep(); toast(f.dataset.l ? "Line saved" : "Line added"); break; }
      case "var-line-del": { const j = job(d.j), v = j.variations.find((x) => x.id === d.v); undoStack = snapshot(); v.lines = v.lines.filter((l) => l.id !== d.l); closeSheet(); keep(); toast("Line removed", true); break; }
      case "var-send": { const j = job(d.j), v = j.variations.find((x) => x.id === d.v); t.disabled = true; t.innerHTML = '<span class="spin"></span> Sending…';
        setTimeout(() => { if (fails()) { ui.varError = v.id; keep(); toast("Not sent — saved as draft"); return; } ui.varError = null; v.status = "sent"; v.sent = "Today"; j.history.unshift(["Just now", `Variation V${v.no} sent`]); keep(); toast(`V${v.no} sent to ${j.client} (prototype)`); }, 900); break; }
      case "var-accept": { const j = job(d.j), v = j.variations.find((x) => x.id === d.v); v.status = "accepted"; v.accepted = "Today"; j.history.unshift(["Just now", `Variation V${v.no} accepted`]); keep(); toast("Accepted — contract updated"); break; }
      case "var-decline": { const j = job(d.j), v = j.variations.find((x) => x.id === d.v); v.status = "declined"; keep(); toast("Marked as declined"); break; }
      case "var-reopen": { const j = job(d.j), v = j.variations.find((x) => x.id === d.v); v.status = "draft"; keep(); toast("Back to draft — change it and send again"); break; }
      case "var-delete": { const j = job(d.j); undoStack = snapshot(); j.variations = j.variations.filter((x) => x.id !== d.v); save(); location.hash = `#/jobs/${j.id}/variations`; toast("Draft deleted", true); break; }
      case "answer-pick": { const j = job(d.id); j.answers[+d.i][1] = d.v; keep(); toast("Answer saved"); break; }
      case "prepare": { const j = job(d.id); j.reviewed = true; if (j.status === "pricing") j.status = "quote"; j.history.unshift(["Just now", "Price checked"]); save(); location.hash = `#/jobs/${j.id}/quote`; toast("Price checked — here’s the quote"); break; }
      case "show-opt": { const j = job(d.id); j.show = { qty: true, price: true, ...(j.show || {}) }; j.show[d.k] = !j.show[d.k]; keep(); toast(`${d.k === "qty" ? "Quantities and units" : "Item prices"} ${j.show[d.k] ? "shown" : "hidden"} on the quote`); break; }
      case "close": closeSheet(); break;
      case "reset": localStorage.removeItem(KEY); S = window.QUOTR_SEED(); ui.failNext = false; location.hash = "#/today"; render(); toast("Prototype data reset"); break;
      case "toggle-fail": ui.failNext = !ui.failNext; render(true); toast(ui.failNext ? "The next generate/send/save will fail" : "Failure simulation off"); break;
      case "toast": toast(d.m); break;
      case "pdf": toast("Prototype: a PDF would download here"); break;
      case "notes": e.preventDefault(); openSheet(`${head("Notifications")}<div class="sheet-body"><ul class="moves">${S.notes.map((n) => `<li class="move" style="grid-template-columns:1fr;padding:12px 0"><div><div>${esc(n.t)}</div><div class="why">${esc(n.when)}</div></div></li>`).join("")}</ul></div>`, true); break;
      case "new-job": sheetNewJob(); break;
      case "create-job": { const f = dlg().querySelector("form"); const v = Object.fromEntries(new FormData(f)); let ok = true;
        setErr(f, "name", v.name.trim() ? "" : "Give the job a name you’ll recognise, like “Smith deck”."); ok = !!v.name.trim();
        const bOk = v.brief.trim().split(/\s+/).filter(Boolean).length >= 4; setErr(f, "brief", bOk ? "" : "Describe the work in a sentence or two so Quotr can ask the right questions."); ok = ok && bOk;
        if (!ok) { f.querySelector('[aria-invalid="true"]').focus(); break; }
        const id = "job" + Date.now().toString(36), n = S.jobs.length + 41;
        S.jobs.unshift({ id, code: `Q-00${n + 4}`, name: v.name.trim(), client: v.client.trim() || "No client yet", email: (S.customers.find((c) => c.name === v.client.trim()) || {}).email || "", site: v.site.trim(), suburb: v.site.split(",")[1]?.trim() || "—", status: "lead", updated: "Just now",
          brief: v.brief.trim(), answers: [["Size (m² or m)", null], ["Access to site", null], ["Anything excluded?", null]], margin: S.company.margin, reviewed: false, quote: null, variations: [], requests: [], areas: [], assumptions: [], history: [["Just now", "Job created"]],
          pendingAreas: [{ id: id + "a", name: v.name.trim(), clientDesc: v.brief.trim(), lines: [
            { id: id + "1", kind: "material", desc: "H3.2 framing timber 140 × 45", qty: 64, unit: "lm", rate: 7.4, src: "mine" },
            { id: id + "2", kind: "material", desc: "Twinwall polycarbonate 10 mm", qty: 18, unit: "m²", rate: 46, src: "bench" },
            { id: id + "3", kind: "material", desc: "Galvanised fixings & brackets", qty: 1, unit: "lot", rate: null, src: "need" },
            { id: id + "4", kind: "labour", desc: "Build & roof", role: "carp", scope: 18, scopeUnit: "m²", prod: 1.2, rate: 48, src: "mine" },
            { id: id + "5", kind: "sub", desc: "Concrete footings", qty: 4, unit: "each", rate: 145, src: "bench" } ] }] });
        save(); closeSheet(); location.hash = `#/jobs/${id}/details`; toast("Job created — answer 3 questions next"); break; }
      case "edit-job": { const j = job(d.id); openSheet(`${head("Edit job")}<form class="sheet-body stack" data-form="editjob" novalidate>
          <label class="field"><span class="lbl">Job name</span><input class="inp" name="name" value="${esc(j.name)}"><div class="err" role="alert"></div></label>
          <label class="field"><span class="lbl">Client</span><input class="inp" name="client" value="${esc(j.client)}"></label>
          <label class="field"><span class="lbl">Client email</span><input class="inp" name="email" type="email" value="${esc(j.email)}"><div class="err" role="alert"></div></label>
          <label class="field"><span class="lbl">Site address</span><input class="inp" name="site" value="${esc(j.site)}" placeholder="e.g. 12 Example Rd, Bethlehem"></label>
          <div class="split"><label class="field"><span class="lbl">Priority</span><select class="inp" name="priority">${["Low", "Normal", "High", "Urgent"].map((p) => `<option ${(j.priority || "Normal") === p ? "selected" : ""}>${p}</option>`).join("")}</select></label><label class="field"><span class="lbl">Quote due by</span><input class="inp" type="date" name="due" value="${esc(j.due || "")}"></label></div>
          <label class="field"><span class="lbl">Internal notes <span class="meta" style="font-weight:400">never on the quote</span></span><textarea class="inp" name="notes" placeholder="Access, client preferences, things to check">${esc(j.notes || "")}</textarea></label></form>
          <div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="save-job" data-id="${j.id}">Save</button></div>`); break; }
      case "save-job": { const j = job(d.id), f = dlg().querySelector("form"), v = Object.fromEntries(new FormData(f)); let ok = !!v.name.trim(); setErr(f, "name", ok ? "" : "Job name can’t be empty.");
        const em = !v.email || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email); setErr(f, "email", em ? "" : "Check the email address — it needs an @ and a domain."); if (!ok || !em) break;
        Object.assign(j, { priority: v.priority, due: v.due, notes: v.notes.trim(), name: v.name.trim(), client: v.client.trim(), email: v.email.trim(), site: v.site.trim(), suburb: v.site.split(",")[1]?.trim() || j.suburb }); save(); closeSheet(); render(true); toast("Job details saved"); break; }
      case "job-more": { const j = job(d.id); openSheet(`${head(esc(j.name), esc(j.client))}<div class="sheet-body"><ul class="menu-list"><li><a href="#/jobs/${j.id}/requests">${ic("people")}<span class="grow"><b>Subbie prices</b><small>${j.requests.length ? `${j.requests.length} request${j.requests.length > 1 ? "s" : ""} · ${j.requests.filter((r) => r.status === "awaiting").length} awaiting` : "Ask a subbie to price part of the job"}</small></span>${ic("chev", 16)}</a></li><li><a href="#/jobs/${j.id}/variations">${ic("jobs")}<span class="grow"><b>Variations</b><small>${j.status === "won" ? `${j.variations.length} variation${j.variations.length === 1 ? "" : "s"}` : "Available once the quote is accepted"}</small></span>${ic("chev", 16)}</a></li><li><button data-a="edit-job" data-id="${j.id}">${ic("gear")}<span class="grow"><b>Edit job details</b><small>Client, site, priority, due date, notes</small></span></button></li><li><button data-a="toast" data-m="Job duplicated (prototype)">${ic("plus")}<span class="grow"><b>Duplicate job</b></span></button></li><li><button data-a="lost" data-id="${j.id}" class="danger">${ic("x")}<span class="grow"><b>Mark as lost</b></span></button></li></ul></div>`); break; }
      case "jf": ui.jobFilter = d.k; history.replaceState(null, "", "#/jobs"); render(true); break;
      case "clear-search": ui.jobQ = ""; render(true); break;
      case "ev": ui.estView = d.k; render(true); break;
      case "toggle-area": ui.open[d.k] = d.k.startsWith("p-") ? !ui.open[d.k] : ui.open[d.k] === false; render(true); break;
      case "goto-need": { e.preventDefault(); const j = job(parse().parts[1]); ui.estView = "area"; location.hash = `#/jobs/${j.id}/estimate`; setTimeout(() => { const r = document.querySelector("tr.needs input"); r && (r.scrollIntoView({ block: "center" }), r.focus()); }, 60); closeSheet(); break; }
      case "set-rate": { const j = job(d.j), l = j.areas.flatMap((x) => x.lines).find((x) => x.id === d.l), inp = $(`#r-${l.id}`), n = num(inp.value);
        if (n == null || isNaN(n) || n < 0) { inp.setAttribute("aria-invalid", "true"); $(`#re-${l.id}`).innerHTML = `<span style="color:var(--bad)">Enter a rate in dollars, like 64.50</span>`; inp.focus(); break; }
        undoStack = snapshot(); l.rate = n; l.src = "mine"; j.history.unshift(["Just now", `Price added: ${l.desc} at ${$$(n)}/${lineUnit(l)}`]); keep(); toast(`Saved · ${l.desc} now ${$$(lineCost(l))}`, true); break; }
      case "undo": if (undoStack) { S = JSON.parse(undoStack); undoStack = null; keep(); toast("Undone"); } break;
      case "work": { const j = job(d.j); sheetWork(j, j.areas.flatMap((x) => x.lines).find((x) => x.id === d.l)); break; }
      case "save-line": { const f = dlg().querySelector("form"), j = job(f.dataset.j), l = j.areas.flatMap((x) => x.lines).find((x) => x.id === f.dataset.l);
        const { x, err } = readLineForm(f, l); ["qty", "scope", "prod", "rate", "sellRate"].forEach((k) => f.querySelector(`[name=${k}]`) && setErr(f, k, err[k] || ""));
        if (Object.keys(err).length) { f.querySelector('[aria-invalid="true"]')?.focus(); break; }
        { const c = lineCost({ ...x, excluded: false }), s = lineSell({ ...x, excluded: false }, j.margin);
          if (c != null && s != null && s < c && t.dataset.confirm !== "1") { t.dataset.confirm = "1"; t.classList.add("danger-solid"); t.textContent = "Sell below cost — confirm"; $("#lw-warn").focus?.(); break; } }
        undoStack = snapshot(); if (x.rate !== l.rate) x.src = x.rate == null ? "need" : "mine"; Object.assign(l, x); j.reviewed = false;
        j.history.unshift(["Just now", `Line changed: ${l.desc}`]); closeSheet(); keep(); toast("Line saved · price needs re-checking", true); break; }
      case "dup-line": { const j = job(d.j); undoStack = snapshot(); j.areas.forEach((a) => { const i = a.lines.findIndex((x) => x.id === d.l); if (i >= 0) a.lines.splice(i + 1, 0, { ...a.lines[i], id: a.lines[i].id + "c" + Date.now().toString(36), desc: a.lines[i].desc + " (copy)" }); }); j.reviewed = false; closeSheet(); keep(); toast("Line duplicated", true); break; }
      case "add-line": { const j = job(d.j); sheetAddLine(j, j.areas.find((a) => a.id === d.ar)); break; }
      case "save-new-line": { const f = dlg().querySelector("form"), j = job(f.dataset.j), a = j.areas.find((x) => x.id === f.dataset.ar), v = Object.fromEntries(new FormData(f)); let ok = !!v.desc.trim();
        setErr(f, "desc", ok ? "" : "Describe the line, e.g. “H3.2 joists 190 × 45”.");
        const chk = (k, req) => { const n = num(v[k]); const bad = (req && n == null) || (n != null && (isNaN(n) || n < 0)); setErr(f, k, bad ? "Enter a number of 0 or more." : ""); if (bad) ok = false; return n; };
        let line;
        if (v.kind === "labour") { const sc = chk("scope", true), pr = chk("prod", true), sr = chk("sellRate"); const r = S.labour.find((x) => x.id === v.role); line = { kind: "labour", desc: v.desc.trim(), role: r.id, scope: sc, scopeUnit: v.scopeUnit || "m²", prod: pr, rate: r.cost, sellRate: sr, src: "mine" }; }
        else { const q = chk("qty", true), rt = chk("rate"), sr = chk("sellRate"); line = { kind: v.kind, desc: v.desc.trim(), qty: q, unit: v.unit || "each", rate: rt, sellRate: sr, src: rt == null ? "need" : f.dataset.src || "mine" }; }
        if (!ok) { f.querySelector('[aria-invalid="true"]')?.focus(); break; }
        line.id = "n" + Date.now().toString(36); a.lines.push(line); j.reviewed = false; j.history.unshift(["Just now", `Line added: ${line.desc}`]); closeSheet(); keep(); toast(`Added to ${a.name}`); break; }
      case "pmode": ui.priceMode = d.k; render(true); break;
      case "apply-target": { const j = job(d.id), t = num($("#tp").value), sp = marginSplit(j), err = $("#mgerr");
        if (t == null || isNaN(t) || t <= 0) { err.textContent = "Enter the job price ex GST, e.g. 15000"; $("#tp").setAttribute("aria-invalid", "true"); break; }
        if (!sp.nM) { err.textContent = "Every line has its own sell price. Change lines individually."; break; }
        const avail = t - sp.fixed, mm = avail > 0 ? 1 - sp.costM / avail : -1;
        if (mm < 0) { err.textContent = `That’s below your cost. The lowest price that covers cost is ${$$(sp.costM + sp.fixed)} ex GST.`; $("#tp").setAttribute("aria-invalid", "true"); break; }
        if (mm >= 0.9) { err.textContent = "That needs a margin over 89%. Check the figure."; break; }
        let lo = Math.max(0, mm - 0.05), hi = Math.min(0.89, mm + 0.05); for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; j.margin = mid; if (ledger(j).ex < t) lo = mid; else hi = mid; }
        j.margin = lo; const eLo = Math.abs(ledger(j).ex - t); j.margin = hi; if (Math.abs(ledger(j).ex - t) > eLo) j.margin = lo;
        j.reviewed = false; keep(); toast(`Margin set to ${pct(j.margin)} · job is ${$$(ledger(j).ex)} ex GST`); break; }
      case "edit-rate": sheetRate(d.k, d.id); break;
      case "rate-bench": { const r = S.productivity.find((x) => x.id === d.id); r.hrs = r.bench; r.src = "bench"; closeSheet(); keep(); toast("Using the Quotr benchmark"); break; }
      case "save-rate": { const f = dlg().querySelector("form"), k = f.dataset.k, v = Object.fromEntries(new FormData(f));
        const r = { material: S.materials, labour: S.labour, sub: S.subRates, plant: S.plant, prod: S.productivity }[k].find((x) => x.id === f.dataset.id);
        if (k === "prod") { const h = num(v.hrs); if (h == null || isNaN(h) || h <= 0) { setErr(f, "hrs", "Enter hours per unit, e.g. 0.8"); break; } r.hrs = h; r.src = "mine"; closeSheet(); keep(); toast(`${r.op}: ${h} h/${r.unit} · applies to new estimates`); break; }
        if (fails()) { setErr(f, "cost", "Couldn’t save. Your entry is kept — try again."); break; }
        const c = num(v.cost), cbad = k === "labour" ? c == null || isNaN(c) || c <= 0 : c != null && (isNaN(c) || c < 0); setErr(f, "cost", cbad ? "Enter your cost, e.g. 48.50" : "");
        let s = null, sbad = false; if (v.sellmode === "set") { s = num(v.sell); sbad = s == null || isNaN(s) || s < 0; } setErr(f, "sell", sbad ? "Enter your sell price, or choose “Calculate from margin”." : "");
        if (cbad || sbad) { f.querySelector('[aria-invalid="true"]')?.focus(); break; }
        if (k === "labour") { r.cost = c; r.charge = s; } else { r.rate = c; r.sell = s; r.src = c == null ? "need" : r.src === "quote" ? "quote" : "mine"; if ("supplier" in v) r.supplier = v.supplier.trim(); }
        if (k === "material" && !S.materials.some((x) => x.rate == null)) S.setup.materials = true;
        closeSheet(); keep(); toast("Rate saved · applies to new estimates"); break; }
      case "new-rate": sheetNewRate(d.k); break;
      case "save-new-rate": { const f = dlg().querySelector("form"), k = f.dataset.k, v = Object.fromEntries(new FormData(f)); let ok = !!v.name.trim(); setErr(f, "name", ok ? "" : "Give the rate a name.");
        const u = !!(v.unit || "").trim(); setErr(f, "unit", u ? "" : "Add a unit, e.g. each or m²."); ok = ok && u;
        const c = num(v.cost), s = num(v.sell), cb = c != null && (isNaN(c) || c < 0), sb = s != null && (isNaN(s) || s < 0); setErr(f, "cost", cb ? "Enter a number." : ""); setErr(f, "sell", sb ? "Enter a number." : ""); if (!ok || cb || sb) break;
        const id = "r" + Date.now().toString(36), src = c == null ? "need" : "mine", g = (v.group || "").trim() || "Other";
        if (k === "sub") S.subRates.push({ id, group: g, desc: v.name.trim(), unit: v.unit.trim(), rate: c, sell: s, src, from: "" });
        else if (k === "plant") S.plant.push({ id, item: v.name.trim(), unit: v.unit.trim(), rate: c, sell: s, src });
        else S.materials.push({ id, cat: g, fam: g, name: v.name.trim(), unit: v.unit.trim(), rate: c, sell: s, src, bench: null, supplier: "" });
        closeSheet(); keep(); toast("Rate added"); break; }
      case "cal-apply": { const c = S.calibration.find((x) => x.area === d.k), op = S.productivity.find((x) => x.id === c.op); op.hrs = +d.v; op.src = "mine"; c.applied = true; keep(); toast(`${op.op} now ${op.hrs} h/${op.unit} · new estimates only`); break; }
      case "cal-ignore": toast("Kept your current rate"); break;
      case "edit-quote": { const j = job(d.id); openSheet(`${head("Quote details", "Shown on the client document")}<form class="sheet-body stack" novalidate>
          <label class="field"><span class="lbl">Quote title</span><input class="inp" name="title" value="${esc(j.quoteTitle || j.name)}"></label>
          <label class="field"><span class="lbl">Valid for (days)</span><input class="inp num" name="valid" inputmode="numeric" value="${j.validDays || S.company.validity}" style="max-width:140px"><div class="err" role="alert"></div></label>
          <label class="field"><span class="lbl">Scope summary <span class="meta" style="font-weight:400">optional</span></span><textarea class="inp" name="scope" placeholder="One or two sentences about the work, in the client’s words.">${esc(j.scopeSummary || "")}</textarea></label></form>
          <div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="save-quote" data-id="${j.id}">Save</button></div>`); break; }
      case "save-quote": { const j = job(d.id), f = dlg().querySelector("form"), v = Object.fromEntries(new FormData(f)), n = num(v.valid); const bad = !Number.isInteger(n) || n < 1 || n > 365; setErr(f, "valid", bad ? "Enter whole days from 1 to 365." : ""); if (bad) break;
        j.quoteTitle = v.title.trim() || j.name; j.validDays = n; j.scopeSummary = v.scope.trim(); closeSheet(); keep(); toast("Quote details saved"); break; }
      case "del-line": { const j = job(d.j); undoStack = snapshot(); j.areas.forEach((ar) => (ar.lines = ar.lines.filter((x) => x.id !== d.l))); j.reviewed = false; closeSheet(); keep(); toast("Line deleted", true); break; }
      case "generate": { const j = job(d.id); ui.genError = null; ui.generating = j.id; render(true);
        setTimeout(() => { ui.generating = null; if (fails()) { ui.genError = j.id; render(true); return; } j.areas = JSON.parse(JSON.stringify(j.pendingAreas || [])); j.status = "pricing"; j.assumptions = j.id === "ngata" ? ["Existing framing is sound.", "Kitchen supplied and installed by others."] : ["Ground is firm enough for standard footings.", "No building consent costs included."]; j.history.unshift(["Just now", "Estimate generated"]); keep(); toast("Estimate ready — check quantities and labour"); }, 1600); break; }
      case "mg-default": { const j = job(d.id); j.margin = S.company.margin; j.reviewed = false; keep(); break; }
      case "pres": { const j = job(d.id); ui.pres = d.k; if (j.quote) j.quote.presentation = d.k; keep(); break; }
      case "send": { const j = job(d.id); openSheet(`${head("Send quote " + j.code, `To ${esc(j.client)} · ${esc(j.email)}`)}<div class="sheet-body stack"><label class="field"><span class="lbl">Message</span><textarea class="inp" id="msg">Kia ora ${esc(j.client.split(" ")[0])},\n\nThanks for having us round. Here’s our quote for the ${esc(j.name.toLowerCase())}. You can accept it online from the link.\n\nCheers,\n${esc(S.user.name.split(" ")[0])}</textarea></label>
          <div class="banner info">Total ${$$(ledger(j).inc)} incl GST · ${S.company.validity}-day validity · clients can accept online.</div><p class="meta">Prototype: nothing is emailed.</p></div>
          <div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="do-send" data-id="${j.id}">Send quote</button></div>`); break; }
      case "do-send": { const j = job(d.id); t.disabled = true; t.innerHTML = '<span class="spin"></span> Sending…';
        setTimeout(() => { closeSheet(); if (fails()) { ui.sendError = j.id; render(true); toast("Not sent — saved as draft"); return; } ui.sendError = null; j.status = "sent"; j.sentDays = 0; j.quote = { presentation: ui.pres || "area", sent: "Today", rev: 1 }; j.history.unshift(["Just now", "Quote sent"]); keep(); toast(`Quote sent to ${j.client}`); }, 1100); break; }
      case "follow-up": toast("Follow-up sent (prototype)"); break;
      case "accept": { const j = job(d.id); j.status = "won"; j.quote.accepted = "Today"; j.history.unshift(["Just now", "Quote accepted"]); keep(); toast("Marked as accepted — variations unlocked"); break; }
      case "lost": { const j = job(d.id); undoStack = snapshot(); j.status = "lost"; closeSheet(); keep(); toast("Marked as lost", true); break; }
      case "revise": { const j = job(d.id); j.status = "pricing"; j.reviewed = false; j.quote = null; j.code = j.code.replace(/(-R\d+)?$/, "-R2"); keep(); location.hash = `#/jobs/${j.id}/price`; toast("Revision R2 created — the sent quote is kept in history"); break; }
      case "ledger-sheet": { const j = job(d.id), L = ledger(j); openSheet(`${head("Job ledger", esc(j.name))}<div class="sheet-body"><ul class="chain">
          <li><span class="k">Cost to you <small>Internal — never on the quote</small></span><span class="num">${$$(L.cost)}</span></li><li><span class="k">Margin ${pct(L.m)}</span><span class="num">+${$$(L.profit)}</span></li>
          <li class="res"><span>Price ex GST</span><span class="num">${$$(L.ex)}</span></li><li><span class="k">GST 15%</span><span class="num">${$$(L.gst)}</span></li><li class="res"><span>Total incl GST</span><span class="num">${$$(L.inc)}</span></li></ul>
          <div class="split" style="margin-top:12px"><div class="meta">Materials<br><b class="num" style="color:var(--ink)">${$$(L.mat)}</b></div><div class="meta">Labour (${L.hrs.toFixed(1)} h)<br><b class="num" style="color:var(--ink)">${$$(L.lab)}</b></div><div class="meta">Subbies<br><b class="num" style="color:var(--ink)">${$$(L.sub)}</b></div></div>
          ${L.need ? `<div class="banner warn" style="margin-top:14px">${ic("alert", 18)}<div><b>${L.need} line${L.need > 1 ? "s" : ""} need${L.need > 1 ? "" : "s"} a price.</b> Totals cover priced lines only.</div><a class="btn sm act" href="#/jobs/${j.id}/estimate" data-a="goto-need">Show me</a></div>` : ""}</div>`); break; }
      case "new-var": { const j = job(d.id); openSheet(`${head("New variation", "Priced change to the accepted contract. Amount ex GST.")}<form class="sheet-body stack" data-form="var" novalidate>
          <label class="field"><span class="lbl">What’s changing?</span><input class="inp" name="title" placeholder="e.g. Extra 2 m of decking at stairs"><div class="err" role="alert"></div></label>
          <label class="field"><span class="lbl">Why</span><input class="inp" name="reason" placeholder="e.g. Client request on site"></label>
          <label class="field"><span class="lbl">Price change ex GST</span><span class="prefix"><em>$</em><input class="inp num" name="amount" inputmode="decimal" placeholder="Use − for a credit"></span><div class="err" role="alert"></div></label></form>
          <div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="save-var" data-id="${j.id}">Save draft</button></div>`); break; }
      case "save-var": { const j = job(d.id), f = dlg().querySelector("form"), v = Object.fromEntries(new FormData(f)); const n = num(v.amount); let ok = true;
        setErr(f, "title", v.title.trim() ? "" : "Say what’s changing — the client sees this."); ok = !!v.title.trim(); const nb = n == null || isNaN(n) || n === 0; setErr(f, "amount", nb ? "Enter the price change, e.g. 850 or −200." : ""); ok = ok && !nb;
        if (!ok) { f.querySelector('[aria-invalid="true"]').focus(); break; } j.variations.push({ id: "v" + Date.now(), title: v.title.trim(), reason: v.reason.trim() || "—", amount: n, status: "draft", date: "Today" }); closeSheet(); keep(); toast("Variation saved as draft"); break; }
      case "var-send": { const j = job(d.j), v = j.variations.find((x) => x.id === d.v); if (fails()) { toast("Not sent — check your connection and try again"); break; } v.status = "sent"; keep(); toast("Variation sent to client (prototype)"); break; }
      case "var-accept": { const j = job(d.j), v = j.variations.find((x) => x.id === d.v); v.status = "accepted"; keep(); toast("Variation accepted — contract updated"); break; }
      case "new-req": { const j = job(d.id); openSheet(`${head("Request a subbie price")}<form class="sheet-body stack" data-form="req" novalidate>
          <label class="field"><span class="lbl">Work area</span><select class="inp" name="area">${j.areas.map((x) => `<option>${esc(x.name)}</option>`).join("")}</select></label>
          <label class="field"><span class="lbl">Subbie</span><select class="inp" name="sub">${S.subs.map((s) => `<option value="${s.id}">${esc(s.biz)} — ${s.trades.join(", ")}</option>`).join("")}</select></label>
          <label class="field"><span class="lbl">What should they price?</span><textarea class="inp" name="scope" placeholder="Describe the work, quantities and anything they need to know about access."></textarea><div class="err" role="alert"></div></label>
          <label class="field"><span class="lbl">Price needed by</span><input class="inp" type="date" name="due" value="2026-12-01"></label><p class="meta">They get a link to reply with a price. Prototype: nothing is sent.</p></form>
          <div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="send-req" data-id="${j.id}">Send request</button></div>`); break; }
      case "send-req": { const j = job(d.id), f = dlg().querySelector("form"), v = Object.fromEntries(new FormData(f)); const ok = v.scope.trim().split(/\s+/).filter(Boolean).length >= 4;
        setErr(f, "scope", ok ? "" : "Describe the work in at least a sentence so they can price it."); if (!ok) { f.querySelector("[name=scope]").focus(); break; }
        j.requests.push({ id: "r" + Date.now(), area: v.area, scope: v.scope.trim(), sub: v.sub, due: v.due, status: "awaiting", price: null }); closeSheet(); keep(); toast("Request sent (prototype)"); break; }
      case "req-record": { const j = job(d.j), r = j.requests.find((x) => x.id === d.r); openSheet(`${head("Record subbie price", esc(S.subs.find((s) => s.id === r.sub).biz))}<div class="sheet-body stack"><label class="field"><span class="lbl">Their price ex GST</span><span class="prefix"><em>$</em><input class="inp num" id="rp" inputmode="decimal" autofocus></span><div class="err" id="rperr" role="alert"></div></label>
          <p class="meta">This fills the matching “Needs a price” line in ${esc(r.area)}.</p></div><div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="req-save" data-j="${j.id}" data-r="${r.id}">Use this price</button></div>`); break; }
      case "req-save": { const j = job(d.j), r = j.requests.find((x) => x.id === d.r), n = num($("#rp").value); if (n == null || isNaN(n) || n <= 0) { $("#rperr").innerHTML = `${ic("alert", 14)} Enter the amount from their quote, e.g. 640`; $("#rp").setAttribute("aria-invalid", "true"); break; }
        r.status = "received"; r.price = n; const area = j.areas.find((x) => x.name === r.area); const line = area && area.lines.find((l) => l.kind === "sub" && l.rate == null);
        if (line) { line.rate = n; line.src = "quote"; line.desc = line.desc.replace(/ –.*$/, "") + " – " + S.subs.find((s) => s.id === r.sub).biz; } j.reviewed = false; closeSheet(); keep(); toast(line ? "Price added to the estimate" : "Price recorded"); break; }
      case "rtab": location.hash = `#/rates/${d.k}`; break;
      case "mat-need": ui.matNeed = !ui.matNeed; render(true); break;
      case "mat-save": { const m = S.materials.find((x) => x.id === d.id), inp = $(`#mr-${m.id}`), n = num(inp.value); if (n == null || isNaN(n) || n <= 0) { inp.setAttribute("aria-invalid", "true"); $(`#me-${m.id}`).innerHTML = `<span style="color:var(--bad)">Enter a price above $0</span>`; inp.focus(); break; }
        if (fails()) { $(`#me-${m.id}`).innerHTML = `<span style="color:var(--bad)">Couldn’t save. Your entry is kept — try again.</span>`; break; }
        m.rate = n; m.src = "mine"; if (!S.materials.some((x) => x.rate == null)) S.setup.materials = true; keep(); toast(`${m.name} saved · used on new estimates`); break; }
      case "save-margin": { const n = num($("#cm").value); if (n == null || isNaN(n) || n < 0 || n >= 90) { $("#cmerr").innerHTML = `${ic("alert", 14)} Enter a margin between 0 and 89%.`; $("#cm").setAttribute("aria-invalid", "true"); break; } S.company.margin = n / 100; keep(); toast("Default margin saved"); break; }
      case "range": ui.range = d.k; render(true); break;
      case "ctab": ui.contactsTab = d.k; render(true); break;
      case "invite": openSheet(`${head("Invite to " + esc(S.company.trading))}<form class="sheet-body stack" novalidate><label class="field"><span class="lbl">Email</span><input class="inp" name="email" type="email" placeholder="name@business.co.nz" autofocus><div class="err" role="alert"></div></label>
          <label class="field"><span class="lbl">Role</span><select class="inp" name="role"><option>Estimator</option><option>Admin</option></select></label><div class="banner info">Adds $${S.plan.extra} + GST/month from their first sign-in.</div></form>
          <div class="sheet-foot"><button class="btn" data-a="close">Cancel</button><button class="btn primary" data-a="do-invite">Send invite</button></div>`); break;
      case "do-invite": { const f = dlg().querySelector("form"), v = Object.fromEntries(new FormData(f)); const ok = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email); setErr(f, "email", ok ? "" : "Enter their work email, like name@business.co.nz"); if (!ok) break;
        if (S.team.length >= S.plan.seats) { setErr(f, "email", "All 5 seats are used. Remove someone first."); break; } S.team.push({ name: v.email.split("@")[0], email: v.email, role: v.role, status: "Invited" }); closeSheet(); keep(); toast("Invite sent (prototype)"); break; }
    }
  });
  dlg().addEventListener("click", (e) => { if (e.target === dlg()) closeSheet(); });
  render();
})();
