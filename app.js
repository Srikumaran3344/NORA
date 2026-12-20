import {
  collectionHours,
  validateCollection,
  highestPriority,
} from "./core.js";
import {
  suggestedField,
  bindSuggestions,
  rememberAnswers,
} from "./suggestions.js";
import {
  seed,
  categories,
  isoDay,
  available,
  match,
  record,
  act,
  upgrade,
  principal,
  visible,
  related,
  participants,
  activeListing,
  maintain,
  demandRanking,
  expTotal,
  progression,
  supplierScore,
  transporterScore,
  cargoSizes,
  careTypes,
  report,
  reviewReport,
  reverseSanction,
  transportMatch,
  deliveryGroups,
  deadline,
  earliestFirst,
  groupRecommendations,
  assignGroup,
  communityImpact,
  defaultDropoff,
} from "./core.js";
const $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
let state;
try {
  state = JSON.parse(localStorage.getItem("nora-v2"));
  if (!state || ![2, 3, 4, 5].includes(state.version)) state = seed();
  else state = upgrade(state);
} catch {
  state = seed();
}
let page = "Discover",
  search = "",
  category = "All categories",
  onlyMatch = false;
let leaderboardRole = "Supplier",
  deliveryTab = "New";
const icons = {
  Discover: "◈",
  Dashboard: "▦",
  Requests: "⇄",
  Deliveries: "↗",
  Inventory: "▤",
  Demand: "◎",
  Community: "✧",
  Leaderboard: "♜",
  Notifications: "♧",
  Profile: "◎",
  Activity: "◷",
  Admin: "⚙",
};
const navs = {
  Recipient: [
    "Discover",
    "Requests",
    "Inventory",
    "Demand",
    "Community",
    "Notifications",
    "Profile",
    "Activity",
  ],
  Supplier: [
    "Dashboard",
    "Requests",
    "Demand",
    "Community",
    "Leaderboard",
    "Notifications",
    "Profile",
    "Activity",
  ],
  Transporter: [
    "Deliveries",
    "Community",
    "Leaderboard",
    "Notifications",
    "Profile",
    "Activity",
  ],
  Admin: [
    "Admin",
    "Community",
    "Notifications",
    "Profile",
    "Activity",
    "Leaderboard",
  ],
};
page = navs[state.role]?.[0] || "Discover";
function save() {
  try {
    localStorage.setItem("nora-v2", JSON.stringify(state));
  } catch {
    toast(
      "Browser storage is full or disabled; changes last only this session.",
    );
  }
}
function toast(t) {
  $("#toast").textContent = t;
  $("#toast").classList.add("show");
  setTimeout(() => $("#toast").classList.remove("show"), 4000);
}
const button = (t, a, id = "", cls = "") =>
  `<button class="${cls}" data-action="${a}" data-id="${esc(id)}">${t}</button>`;
const pill = (s) =>
  `<span class="pill ${s === "Requested" ? "amber" : ""}">${esc(s)}</span>`;
const field = (label, name, type = "text", value = "", extra = "") =>
  type === "text" && !["code", "username"].includes(name)
    ? suggestedField(label, name, value, extra)
    : `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
const customValue = "__nora_other__";
const categoryOptions = () => [
  ...new Set([
    ...categories,
    ...state.listings.map((l) => l.category),
    ...state.demands.map((d) => d.category),
    ...state.preferences.categories,
  ]),
];
const areaOptions = () => [
  ...new Set([
    "Willowbrook",
    "Cedar Vale",
    "Maple Hollow",
    ...state.listings.map((l) => l.area),
  ]),
];
const select = (label, name, values, current) => {
  const options = [...new Set(values)].filter((v) => v !== "Other");
  const custom = current && !options.includes(current);
  return `<label class="custom-select">${label}<select name="${name}" data-custom-select>${options.map((v) => `<option value="${esc(v)}" ${v === current ? "selected" : ""}>${esc(v)}</option>`).join("")}<option value="${customValue}" ${custom ? "selected" : ""}>Other</option></select><input aria-label="Custom ${label.toLowerCase()}" name="${name}Custom" placeholder="type here" maxlength="100" value="${custom ? esc(current) : ""}" ${custom ? "required" : "hidden disabled"}></label>`;
};
const choices = (label, name, values, current = values[0]) =>
  `<fieldset class="choice-group"><legend>${label}</legend>${values.map((v) => `<label class="check"><input type="radio" name="${name}" value="${esc(v)}" ${v === current ? "checked" : ""} required>${esc(v)}</label>`).join("")}</fieldset>`;
function bindCustom(container, onChange) {
  container.querySelectorAll("[data-custom-select]").forEach((el) => {
    const input = el.nextElementSibling;
    const update = () => {
      const custom = el.value === customValue;
      input.hidden = !custom;
      input.disabled = !custom;
      input.required = custom;
      onChange?.(custom ? input.value.trim() : el.value);
    };
    el.addEventListener("change", () => {
      update();
      if (!input.hidden) input.focus();
    });
    input.addEventListener("input", update);
  });
}
function formValues(form) {
  const d = Object.fromEntries(new FormData(form));
  form.querySelectorAll("[data-custom-select]").forEach((el) => {
    if (d[el.name] === customValue) {
      const value = d[el.name + "Custom"]?.trim();
      if (!value) throw Error("Please enter your custom " + el.name + ".");
      d[el.name] = value;
    }
    delete d[el.name + "Custom"];
  });
  return d;
}
const empty = (title, body) =>
  `<div class="empty"><span>◎</span><h3>${title}</h3><p>${body}</p></div>`;
function modal(title, body, submit, onSubmit) {
  const d = $("#dialog");
  d.innerHTML = `<form><div class="modal-head"><h2>${title}</h2><button type="button" data-close aria-label="Close dialog">×</button></div>${body}<p id="form-error" role="alert"></p><div class="modal-foot"><button type="button" data-close>Cancel</button><button class="primary">${submit}</button></div></form>`;
  d.querySelectorAll("[data-close]").forEach(
    (b) => (b.onclick = () => d.close()),
  );
  d.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const result = await onSubmit(formValues(e.target));
      if (result === false) return;
      rememberAnswers(e.target, state, principal(state));
      save();
      d.close();
      render();
      toast("Saved to your demo workspace");
    } catch (err) {
      $("#form-error").textContent = err.message;
    }
  };
  bindCustom(d);
  bindSuggestions(d, state, principal(state));
  d.showModal();
}
function points(role) {
  return expTotal(state, role);
}
function render() {
  maintain(state);
  save();
  const account = state.accounts.find((a) => a.role === state.role);
  $("#app").innerHTML =
    `<aside><a class="brand" href="#"><img class="brand-icon" src="app-icon.png" alt="" width="40" height="40">NORA<span class="brand-dot">.</span></a><p class="brand-sub">A little surplus. A lot of good.</p><div class="workspace-label">YOUR WORKSPACE</div><nav>${navs[state.role].map((n) => `<button class="nav-item ${page === n ? "active" : ""}" data-page="${n}"><span>${icons[n]}</span>${n}${n === "Requests" ? `<small>${state.requests.filter((r) => related(state, r) && r.status === "Requested").length}</small>` : ""}</button>`).join("")}</nav><div class="side-bottom"><div class="pilot"><span>✳</span><b>Small actions.<br>Shared impact.</b><p>Giving good resources<br>a second destination.</p></div><div class="account"><span class="avatar">${state.role === "Admin" ? "NA" : state.role === "Supplier" ? "GB" : state.role === "Transporter" ? "AM" : "CG"}</span><div><b>${esc(account?.name || "NORA Operations")}</b><small>${esc(account?.status || "Demo administrator")}</small></div></div></div></aside><main><header><span>Workspace <i>/</i> <b>${page}</b></span><div class="top-actions"><span class="demo-dot">● Demo mode</span><div class="role-switch" role="group" aria-label="Demo role">${["Recipient", "Supplier", "Transporter", "Admin"].map((r) => `<button data-role="${r}" aria-pressed="${r === state.role}">${r}</button>`).join("")}</div><button class="icon-btn notification-bell" data-action="notifications" aria-label="Notifications"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 20c1 2 5 2 6 0"/></svg><span>${state.notifications.filter((n) => visible(state, n) && !n.readBy?.includes(principal(state))).length}</span></button></div></header><div class="content"><div class="demo-banner">PROTOTYPE <span>Fictional organisations · data saved in this browser · verification and handovers are simulated.</span></div>${content()}</div><footer>NORA · Network for Organised Resource Allocation <span>Community redistribution demo</span></footer></main>`;
  document.querySelectorAll("[data-role]").forEach(
    (b) =>
      (b.onclick = () => {
        state.role = b.dataset.role;
        page = navs[state.role][0];
        save();
        render();
      }),
  );
  document.querySelectorAll("[data-page]").forEach(
    (b) =>
      (b.onclick = () => {
        page = b.dataset.page;
        render();
      }),
  );
  document
    .querySelectorAll("[data-action]")
    .forEach((b) => (b.onclick = () => handle(b.dataset.action, b.dataset.id)));
  if ($("#search")) {
    $("#search").oninput = (e) => {
      search = e.target.value;
      renderCards();
    };
    bindCustom($(".filters"), (value) => {
      category = value;
      renderCards();
    });
    $("#matched").onchange = (e) => {
      onlyMatch = e.target.checked;
      renderCards();
    };
    renderCards();
  }
}
function heading(kicker, title, desc, action = "") {
  return `<div class="page-heading"><div><p class="eyebrow">${kicker}</p><h1>${title}</h1><p>${desc}</p></div>${action}</div>`;
}
function stats() {
  const accepted = state.requests
      .filter((r) => related(state, r))
      .reduce((n, r) => n + (r.accepted || 0), 0),
    used = state.inventory
      .filter((i) =>
        state.role === "Recipient"
          ? i.recipientId === principal(state)
          : state.listings.some(
              (l) =>
                l.id === i.listingId &&
                "Supplier:" + l.supplier === principal(state),
            ),
      )
      .reduce((n, i) => n + i.used, 0);
  return `<div class="stats"><div><span>Available listings</span><strong>${state.listings.filter((l) => activeListing(state, l) && (state.role !== "Supplier" || "Supplier:" + l.supplier === principal(state))).length}<small>↗ ready for a new purpose</small></strong></div><div><span>Accepted units <i>DEMO</i></span><strong>${accepted}<small>across packs, boxes & other units</small></strong></div><div><span>Units reported used <i>DEMO</i></span><strong>${used}<small>recorded through inventory</small></strong></div>${state.role === "Supplier" ? `<div><span>Supplier EXP</span><strong>${points("Supplier")}<small>${progression("Supplier", points("Supplier")).title}</small></strong></div>` : `<div><span>In-stock batches</span><strong>${state.inventory.filter((i) => i.quantity > 0 && i.recipientId === principal(state)).length}<small>ready for community use</small></strong></div>`}</div>`;
}
function content() {
  const extra = featureContent();
  if (extra !== null) return extra;
  if (page === "Discover")
    return (
      heading(
        "THE RESOURCE NETWORK",
        "Good resources. Better places.",
        "Find surplus your community can put to good use.",
        button("⚙  Your preferences", "preferences"),
      ) +
      `<section class="hero"><div><span class="hero-label">LESS WASTE. MORE POSSIBILITY.</span><h2>Surplus for one.<br>A fresh start for another.</h2><p>Connect with local businesses, request what you need,<br>and help useful goods reach the right hands.</p><a href="#available">Explore available goods <span>↗</span></a></div><div class="hero-art" aria-hidden="true"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="art-leaf">✳</div><div class="art-box"><span>NORA</span><div>↗</div></div><div class="art-tag">✧ Made to be shared</div></div></section>` +
      stats() +
      `<section id="available"><div class="section-heading"><h2>Find your next good match <span id="count"></span></h2><span>Urgent listings first, then earliest deadline</span></div><div class="filters"><label class="search"><span>⌕</span><input id="search" aria-label="Search goods" placeholder="Search goods, suppliers or neighbourhoods" value="${esc(search)}"></label>${select("Category", "filterCategory", ["All categories", ...categoryOptions()], category)}<label class="check"><input id="matched" type="checkbox" ${onlyMatch ? "checked" : ""}> Matches my needs</label></div><div id="cards" class="cards"></div></section><div class="note">♧ Start with what you can use. Request quantities that fit your storage and receiving capacity.</div>`
    );
  if (page === "Dashboard")
    return (
      heading(
        "SUPPLIER WORKSPACE",
        "Make surplus a shared resource.",
        "Publish, allocate and follow every handover.",
        button("+ Create listing", "create", "", "primary"),
      ) +
      stats() +
      `<div class="cards">${
        state.listings
          .filter(
            (l) =>
              `Supplier:${l.supplier}` === principal(state) &&
              activeListing(state, l),
          )
          .sort(earliestFirst)
          .map((l) => card(l, true))
          .join("") ||
        empty(
          "No active surplus",
          "Fully allocated and expired listings are kept in transaction history. Publish a new listing or use Quick list from Demand.",
        )
      }</div>`
    );
  if (page === "Requests" || page === "Deliveries") {
    let rs = state.requests.filter(
      (r) =>
        related(state, r) ||
        (page === "Deliveries" && !r.self && r.status === "Approved"),
    );
    return (
      heading(
        "COORDINATE & CONNECT",
        page === "Requests"
          ? "Every request, one clear journey."
          : "A small trip. A meaningful difference.",
        page === "Requests"
          ? "Follow allocation, collection and recipient acceptance."
          : "Single-stop volunteer tasks · ambient goods only",
      ) +
      `<div class="stack">${rs.length ? rs.map(requestCard).join("") : empty("The next connection starts here", page === "Requests" ? "Request goods from Discover, then switch to Supplier to approve." : "Approved volunteer requests appear here after supplier confirmation.")}</div>`
    );
  }
  if (page === "Inventory")
    return (
      heading(
        "RECIPIENT STOCKROOM",
        "A useful second chapter.",
        "Track accepted goods, date reminders and what actually gets used.",
      ) +
      `<div class="stack">${
        state.inventory.some((i) => i.recipientId === principal(state))
          ? state.inventory
              .filter((i) => i.recipientId === principal(state))
              .sort((a, b) => a.date.localeCompare(b.date))
              .map(
                (i) =>
                  `<article class="row-card"><div><h3>${esc(i.name)}</h3><p>${i.quantity} ${esc(i.unit)} remaining · ${i.used} used · ${i.disposed} disposed</p><span class="pill ${i.date <= isoDay(3) ? "amber" : ""}">${esc(i.dateType)} ${esc(i.date)} ${i.date <= isoDay(3) ? "· Review date label" : ""}</span></div>${button("Update stock", "adjust", i.id)}${i.requestId ? reportHistory(i.requestId) : ""}</article>`,
              )
              .join("")
          : empty(
              "Your stockroom is ready",
              "Accepted deliveries appear here automatically.",
            )
      }</div><p class="note">Date reminders are administrative aids. Always check product labels and condition.</p>`
    );
  if (page === "Demand")
    return (
      heading(
        "DEMAND BEFORE VOLUME",
        "Tell the network what is useful.",
        "Help suppliers meet real needs, with quantities your community can use.",
        state.role === "Recipient"
          ? button("+ Publish a need", "demand", "", "primary")
          : "",
      ) +
      `<div class="cards">${state.demands
        .filter((d) => d.recipientId === principal(state))
        .map(
          (d) =>
            `<article class="card demand-card"><span class="resource-icon">◎</span>${pill(d.category)}<h3>${esc(d.item)}</h3><p>${d.quantity} ${esc(d.unit || "units")} needed</p><p>${esc(d.notes)}</p><div class="card-foot">Common Ground Community</div></article>`,
        )
        .join("")}</div>`
    );
  if (page === "Admin")
    return (
      heading(
        "OPERATIONS",
        "Keep the network accountable.",
        "Simulated account review, incident resolution and EXP corrections.",
        button("Reset demo", "reset"),
      ) +
      `<section class="panel"><h2>Account review <span class="pill amber">Placeholder verification</span></h2><p>No real identity checks, government identity integration or secure authentication.</p>${state.accounts.map((a) => `<div class="row-card"><div><h3>${esc(a.name)}</h3><p>${a.role} · ${esc(a.status)}</p><p>${state.sanctions.filter((x) => x.active && x.targetId === a.role + ":" + a.name && x.kind === "Profile strike").length} active profile strike(s)</p></div>${button("View profile record", "account-record", a.role)}${button(a.status === "Demo approved" ? "Suspend" : "Demo approve", "account", a.role)}</div>`).join("")}</section><section class="panel"><h2>Incident inbox</h2>${state.incidents.length ? state.incidents.map((i) => `<div class="row-card"><div><h3>${esc(i.category)}</h3><p>${esc(i.note)}</p>${pill(i.status)}</div>${["Open", "Verified"].includes(i.status) ? button("Review outcome", "resolve", i.id) : ""}</div>`).join("") : "<p>No incidents reported.</p>"}</section><section class="panel"><h2>EXP ledger</h2>${state.points.length ? state.points.map((p) => `<div class="row-card"><span>${p.role} · ${p.amount} EXP · ${p.reversed ? "Reversed" : "Awarded"}</span>${!p.reversed ? button("Reverse", "reverse", p.id) : ""}</div>`).join("") : "<p>Points are awarded after recipient acceptance.</p>"}</section>`
    );
}
function card(l, owner = false) {
  const m = match(state, l);
  const style = categories.indexOf(l.category);
  return `<article class="card"><div class="product-art art-${style}"><span class="art-category">${esc(l.category)}</span><div class="product-object">${["▥", "◒", "▯", "▦"][style] || "▥"}</div><span class="stock-tag">${available(state, l)} ${esc(l.unit)} available</span></div><div class="card-body"><div class="card-kicker">${esc(l.supplier)} <span title="Fictional demo organisation">◉</span></div><h3>${esc(l.name)}</h3><p>⌖ ${esc(l.area)} <span>· Ambient storage</span></p><p class="date-line">◷ ${esc(l.dateType)} ${esc(l.date)}</p>${highestPriority(l) ? '<p class="priority-flag">⚑ Highest priority</p>' : ""}<p class="deadline-label">Collection closes: ${new Date(l.end).toLocaleString()}</p><div class="card-foot">${pill(owner ? (l.withdrawn ? "Withdrawn" : l.expired ? "Expired" : available(state, l) > 0 ? "Available" : "Fully allocated") : m.eligible ? "Fits your preferences" : m.reasons[0])}${button(owner ? "Manage →" : "View listing →", owner ? "manage" : "detail", l.id, "text-btn")}</div></div></article>`;
}
function renderCards() {
  const ls = state.listings
    .filter(
      (l) =>
        activeListing(state, l) &&
        (category === "All categories" || l.category === category) &&
        `${l.name} ${l.supplier} ${l.area}`
          .toLowerCase()
          .includes(search.toLowerCase()) &&
        (!onlyMatch || match(state, l).eligible),
    )
    .sort(earliestFirst);
  $("#count").textContent = `(${ls.length})`;
  $("#cards").innerHTML = ls.length
    ? ls.map((l) => card(l)).join("")
    : empty(
        "No goods match these filters",
        "Try another category or update your preferences.",
      );
  $("#cards")
    .querySelectorAll("[data-action]")
    .forEach((b) => (b.onclick = () => handle(b.dataset.action, b.dataset.id)));
}
function requestCard(r) {
  if (state.role === "Transporter" && !related(state, r))
    return availableTask(r);
  const l = state.listings.find((l) => l.id === r.listingId);
  let actions = "";
  if (state.role === "Supplier" && r.status === "Requested")
    actions += button("Approve & mark ready", "approve", r.id, "primary");
  if (state.role === "Transporter" && r.status === "Approved")
    actions += button("Accept delivery", "assign", r.id, "primary");
  if (
    r.status === "Assigned" &&
    ((state.role === "Transporter" && !r.self) ||
      (state.role === "Recipient" && r.self))
  )
    actions += button("Confirm pickup", "pickup", r.id, "primary");
  if (r.status === "Collected" && state.role === "Recipient")
    actions += button("Inspect & confirm receipt", "receive", r.id, "primary");
  if (
    ["Requested", "Approved", "Assigned"].includes(r.status) &&
    ["Supplier", "Recipient"].includes(state.role)
  )
    actions += button("Cancel", "cancel", r.id);
  if (
    ["Assigned", "Collected"].includes(r.status) &&
    state.role === "Transporter"
  )
    actions += button("Update ETA", "eta", r.id);
  actions += button("Report incident", "incident", r.id);
  return `<article class="request-card"><div class="request-top"><div><span class="eyebrow">${esc(l.area)} → Common Ground Community</span><h3>${esc(l.name)}</h3><p>${r.quantity} ${esc(l.unit)} · ${r.self ? "Recipient collection" : "Volunteer delivery"} ${r.eta ? "· ETA: " + esc(r.eta) : ""}</p></div>${pill(r.status)}</div><div class="journey">${["Requested", "Approved", "Assigned", "Collected", "Completed"].map((s, i) => `<span class="${["Requested", "Approved", "Assigned", "Collected", "Completed"].indexOf(r.status) >= i ? "done" : ""}"><i></i>${s}</span>`).join("")}</div><p>Pickup: ${esc(l.location)} · ${esc(l.start.slice(0, 10))} to ${esc(l.end.slice(0, 10))} · Daily ${esc(collectionHours(l).open)}–${esc(collectionHours(l).close)}</p><p>Drop-off: ${esc(r.deliveryLocation || defaultDropoff)} · 09:00–19:00</p>${r.status === "Completed" ? `<p>Accepted: ${r.accepted} / ${r.quantity} ${esc(l.unit)}${r.reason ? " · " + esc(r.reason) : ""}</p>` : ""}${r.groupId ? `<p class="pill">Part of a grouped collection · separate handover required</p>` : ""}${reportHistory(r.id)}<div class="actions">${actions}</div></article>`;
}
function listingForm(l) {
  return `<div class="form-grid">${field("Product name", "name", "text", l?.name || "", 'required maxlength="100"')}${select("Category", "category", categoryOptions(), l?.category)}${field("Quantity", "quantity", "number", l?.quantity || 20, 'required min="1" max="10000"')}${select("Unit", "unit", ["packs", "boxes", "loaves", "kits", "units"], l?.unit)}${select("Date label", "dateType", ["Best before", "Use by", "Expiry"], l?.dateType)}${field("Marked date", "date", "date", l?.date || isoDay(7), 'required min="' + isoDay() + '"')}${select("Neighbourhood", "area", areaOptions(), l?.area)}${field("Collection point (demo)", "location", "text", l?.location || "Demo market collection desk", "required")}${field("Collection start date", "collectionStart", "date", l?.start?.slice(0, 10) || isoDay(), "required")}${field("Collection end date", "collectionEnd", "date", l?.end?.slice(0, 10) || isoDay(1), "required")}${field("Daily opening time", "dailyOpen", "time", l?.dailyOpen || l?.start?.slice(11, 16) || "09:00", "required")}${field("Daily closing time", "dailyClose", "time", l?.dailyClose || l?.end?.slice(11, 16) || "18:00", "required")}${field("Condition", "condition", "text", l?.condition || "Good condition", "required")}${field("Packaging", "packaging", "text", l?.packaging || "Factory sealed", "required")}${field("Handling instructions", "handling", "text", l?.handling || "Ambient; keep dry", "required")}${field("Allergens", "allergens", "text", l?.allergens || "See product label", "required")}${field("Additional notes / ingredients", "notes", "text", l?.notes || "Check individual product labels", "required")}${choices("Load class", "cargo", Object.keys(cargoSizes), l?.cargo || "Small / walking")}${choices("Care class (temperature modes are simulation only)", "care", Object.keys(careTypes), l?.care || "Ambient")}${choices("Would otherwise be discarded?", "discard", ["Yes", "No"], l?.discard === false ? "No" : "Yes")}</div><p class="note">Pilot: sealed shelf-stable goods only. No chilled, frozen, fresh meat or seafood. Photography and real safety checks are outside this demo.</p><label class="check"><input type="checkbox" required> I confirm these are sealed, ambient-stable goods with accurate labels.</label>`;
}
function handle(action, id) {
  try {
    const l = state.listings.find((x) => x.id === id),
      r = state.requests.find((x) => x.id === id);
    if (featureAction(action, id)) return;
    if (action === "activity") {
      page = "Activity";
      render();
      return;
    }
    if (action === "detail") {
      const m = match(state, l);
      modal(
        esc(l.name),
        `<p>${esc(l.supplier)} · ${esc(l.area)} · ${available(state, l)} ${esc(l.unit)} available</p><div class="detail-note"><b>${esc(l.condition)}</b><p>Packaging: ${esc(l.packaging || l.condition)}</p><p>${esc(l.handling)}</p><p>Allergens: ${esc(l.allergens || "See product label")}</p><p>${esc(l.notes)}</p><p>${esc(l.dateType)}: ${esc(l.date)}</p><p>Collection dates: ${esc(l.start.slice(0, 10))} to ${esc(l.end.slice(0, 10))}</p><p>Daily hours: ${esc(collectionHours(l).open)}–${esc(collectionHours(l).close)}</p></div>${!m.eligible ? `<p class="warning">${esc(m.reasons.join(". "))}</p>` : ""}${field("Quantity to request", "quantity", "number", Math.min(10, m.max), 'required min="1" max="' + m.max + '"')}${choices("Collection method", "method", ["Volunteer delivery", "Self-collection"])}<p class="note">Receipt requires inspection. A listing is not safety certification.</p>`,
        "Send request",
        (d) => confirmRequest(id, d),
      );
      return;
    }
    if (action === "preferences") {
      modal(
        "Your needs & capacity",
        `${field("Maximum units per request", "capacity", "number", state.preferences.capacity, 'required min="1" max="10000"')}${field("Minimum remaining days", "minDays", "number", state.preferences.minDays, 'required min="0" max="365"')}${select("Preferred neighbourhood", "area", ["All areas", ...areaOptions()], state.preferences.area)}<label>Accepted categories</label>${categoryOptions()
          .map(
            (c) =>
              `<label class="check"><input type="checkbox" name="${esc(c)}" ${state.preferences.categories.includes(c) ? "checked" : ""}> ${esc(c)}</label>`,
          )
          .join(
            "",
          )}${field("Additional accepted category (optional)", "extraCategory", "text", "", 'maxlength="100"')}<p class="note">Ambient storage only. Matching checks categories, neighbourhood, date window, available stock and per-request capacity. Receiving hours require manual coordination.</p>`,
        "Save preferences",
        (d) => {
          state.preferences = {
            capacity: +d.capacity,
            minDays: +d.minDays,
            area: d.area,
            categories: [
              ...new Set([
                ...categoryOptions().filter((c) => d[c]),
                ...(d.extraCategory?.trim() ? [d.extraCategory.trim()] : []),
              ]),
            ],
          };
        },
      );
      return;
    }
    if (action === "create" || action === "edit" || action === "quick-list") {
      if (
        state.accounts.find((a) => a.role === "Supplier").status !==
        "Demo approved"
      )
        throw Error("Supplier account needs demo approval.");
      modal(
        action === "edit"
          ? "Edit surplus listing"
          : "Give surplus a new destination",
        listingForm(action === "quick-list" ? quickDraft(id) : l),
        "Publish listing",
        (d) => {
          validateCollection(d);
          if (new Date(d.end) <= new Date() || d.start >= d.end)
            throw Error("Choose a future closing time after the opening time.");
          if (new Date(d.end) > new Date(d.date + "T23:59:59"))
            throw Error("Collection must close before the marked date ends.");
          transporterScore({ cargo: d.cargo, care: d.care });
          const item = {
            ...d,
            quantity: +d.quantity,
            discard: d.discard === "Yes",
            supplier: "Green Basket Market",
            ready: true,
          };
          if (l) Object.assign(l, item);
          else state.listings.unshift({ ...item, id: crypto.randomUUID() });
          record(state, `${item.name}: listing ${l ? "updated" : "published"}`);
        },
      );
      return;
    }
    if (action === "manage") {
      const locked = state.requests.some(
        (r) =>
          r.listingId === id && !["Cancelled", "Rejected"].includes(r.status),
      );
      modal(
        "Manage listing",
        `<p>${esc(l.name)} · ${available(state, l)} ${esc(l.unit)} available</p>${locked ? "<p>This listing has allocations. Its details are locked to preserve the handover record.</p>" : "<p>Edit unallocated stock or withdraw it from discovery.</p>"}${choices("Action", "choice", locked ? ["Close"] : ["Edit listing", l.withdrawn ? "Restore listing" : "Withdraw listing"])}`,
        "Continue",
        (d) => {
          if (d.choice === "Edit listing") {
            setTimeout(() => handle("edit", id), 0);
            return;
          }
          if (d.choice !== "Close") {
            l.withdrawn = !l.withdrawn;
            record(
              state,
              `${l.name}: ${l.withdrawn ? "withdrawn" : "restored"}`,
            );
          }
        },
      );
      return;
    }
    if (action === "approve") {
      act(state, "approve", { id });
      save();
      render();
      toast("Allocated and ready for collection");
      return;
    }
    if (action === "assign") {
      return groupingDialog(id);
    }
    if (action === "pickup" || action === "receive") {
      const pickup = action === "pickup",
        code = pickup ? r.pickup : r.delivery;
      modal(
        pickup ? "Record collection" : "Inspect and confirm receipt",
        `<div class="code-box"><span>SIMULATED ${pickup ? "PICKUP" : "DELIVERY"} HANDOVER</span><strong>${code}</strong><p>Manual demo code replaces QR scanning. No identity or safety verification.</p></div>${field("Enter the demo handover code", "code", "text", "", 'required autocomplete="off"')}${!pickup ? field("Quantity accepted after inspection", "accepted", "number", r.quantity, 'required min="0" max="' + r.quantity + '"') + field("Reason if any goods are rejected", "reason") : '<label class="check"><input type="checkbox" required> Goods are packaged and ready for collection.</label>'}`,
        pickup ? "Confirm pickup" : "Complete handover",
        (d) => act(state, action, { id, ...d }),
      );
      return;
    }
    if (action === "cancel") {
      modal(
        "Cancel request",
        field("Reason", "reason", "text", "", "required"),
        "Cancel request",
        (d) => act(state, "cancel", { id, ...d }),
      );
      return;
    }
    if (action === "adjust") {
      const i = state.inventory.find((x) => x.id === id);
      modal(
        "Update inventory",
        `<p>${esc(i.name)} · ${i.quantity} ${esc(i.unit)} remaining</p>${choices("Adjustment", "kind", ["used", "disposed"])}${field("Quantity", "quantity", "number", 1, 'required min="1" max="' + i.quantity + '"')}<div id="disposal-reason" hidden>${field("Disposal reason", "reason", "text")}</div>`,
        "Record adjustment",
        (d) => act(state, "adjust", { id, ...d }),
      );
      const reason = $("#disposal-reason"),
        input = reason.querySelector("input");
      input.disabled = true;
      $("#dialog")
        .querySelectorAll("[name=kind]")
        .forEach(
          (r) =>
            (r.onchange = () => {
              const disposal =
                $("#dialog input[name=kind]:checked").value === "disposed";
              reason.hidden = !disposal;
              input.disabled = !disposal;
              input.required = disposal;
            }),
        );
      return;
    }
    if (action === "demand") {
      modal(
        "Publish a community need",
        field("Item needed", "item", "text", "", "required") +
          select("Category", "category", categoryOptions()) +
          select("Unit", "unit", [
            "units",
            "packs",
            "boxes",
            "loaves",
            "kits",
          ]) +
          field(
            "Quantity needed",
            "quantity",
            "number",
            20,
            'required min="1" max="10000"',
          ) +
          field(
            "Receiving hours, storage and substitutes",
            "notes",
            "text",
            "Ambient storage · weekdays 09:00–18:00",
            "required",
          ),
        "Publish need",
        (d) => {
          state.demands.unshift({
            ...d,
            recipientId: principal(state),
            quantity: +d.quantity,
            id: crypto.randomUUID(),
          });
          record(state, `New demand: ${d.item}`, {
            audience: [principal(state), principal(state, "Supplier")],
          });
        },
      );
      return;
    }
    if (action === "eta") {
      modal(
        "Update arrival time",
        field("Revised ETA and delay reason", "eta", "text", r.eta, "required"),
        "Notify participants",
        (d) => {
          r.eta = d.eta;
          record(state, `Delivery ETA updated: ${d.eta}`, {
            audience: participants(r),
            requestId: r.id,
            listingId: r.listingId,
          });
        },
      );
      return;
    }
    if (action === "incident") {
      modal(
        "Report an incident",
        select("Category", "category", [
          "Damaged packaging",
          "Delay",
          "Missing goods",
          "Incorrect listing",
          "Other",
        ]) + field("What happened?", "note", "text", "", "required"),
        "Record report",
        (d) => {
          report(state, r, d);
        },
      );
      return;
    }
    if (["account", "resolve", "reverse"].includes(action)) {
      modal(
        "Record administrator action",
        field("Reason / review notes", "reason", "text", "", "required"),
        "Save review",
        (d) => {
          if (action === "account") {
            const a = state.accounts.find((a) => a.role === id);
            if (
              a.status !== "Demo approved" &&
              state.sanctions.some(
                (x) =>
                  x.active &&
                  x.targetId === a.role + ":" + a.name &&
                  x.kind === "Suspend account",
              )
            )
              throw Error(
                "Reverse the active suspension from this profile record first.",
              );
            a.status =
              a.status === "Demo approved" ? "Suspended" : "Demo approved";
            record(state, `${a.name}: ${a.status} — ${d.reason}`);
          }
          if (action === "resolve") {
            state.incidents.find((i) => i.id === id).status = "Resolved";
            record(state, `Incident resolved: ${d.reason}`);
          }
          if (action === "reverse") {
            state.points.find((p) => p.id === id).reversed = true;
            record(state, `EXP reversed: ${d.reason}`);
          }
        },
      );
      return;
    }
    if (action === "reset") {
      modal(
        "Reset this demo workspace",
        "<p>This removes only NORA demo data from this browser and restores fictional examples.</p>",
        "Reset demo",
        () => {
          state = seed();
          page = "Discover";
        },
      );
      return;
    }
    if (action === "export") {
      const scoped =
        state.role === "Admin"
          ? state
          : {
              role: state.role,
              events: state.events.filter((e) => visible(state, e)),
              notifications: state.notifications.filter((e) =>
                visible(state, e),
              ),
            };
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(scoped, null, 2)], {
          type: "application/json",
        }),
      );
      a.download = "nora-demo-data.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return;
    }
  } catch (e) {
    toast(e.message);
  }
}
function reportHistory(requestId) {
  const reports = state.incidents.filter(
    (i) => i.requestId === requestId && visible(state, i),
  );
  return reports.length
    ? `<details class="report-history"><summary>Report history (${reports.length})</summary>${reports.map((i) => `<div class="event"><div><b>${esc(i.category)} · ${esc(i.status)}</b><p>${esc(i.reporterRole || "Participant")}: ${esc(i.note)}</p><small>${new Date(i.time).toLocaleString()}</small>${i.resolution ? `<p>Review: ${esc(i.resolution)}</p>` : ""}</div></div>`).join("")}</details>`
    : "";
}
function availableTask(r) {
  const l = state.listings.find((l) => l.id === r.listingId),
    reward = transporterScore(r.logistics);
  return `<article class="request-card"><p class="eyebrow">AVAILABLE COMMISSION</p><h3>${esc(l.name)}</h3><p>${esc(l.area)} → community receiving hub · ${r.quantity} ${esc(l.unit)}</p><p>${esc(r.logistics.cargo)} · ${esc(r.logistics.care)}</p><p class="deadline-label">Collection closes: ${new Date(l.end).toLocaleString()}</p><p>Estimated ${reward.amount} EXP on accepted completion. Exact handover details and reports are available after assignment.</p>${button("Accept delivery", "assign", r.id, "primary")}</article>`;
}
function quickDraft(key) {
  const g = demandRanking(state).find((g) => g.key === key);
  if (!g) throw Error("Demand item no longer exists.");
  return {
    name: g.item,
    category: g.category,
    quantity: g.quantity,
    unit: g.unit,
    notes: `Responding to ${g.count} demand record(s). Confirm product labels and receiving needs.`,
    cargo: "Small / walking",
    care: "Ambient",
  };
}
function leaderboard() {
  const roles = ["Supplier", "Transporter"];
  const role = leaderboardRole;
  const profile = state.accounts.find((a) => a.role === role);
  const entries = [
    {
      username: profile.username,
      tagline: profile.tagline,
      exp: expTotal(state, role),
      own: true,
    },
    ...(role === "Supplier"
      ? [
          {
            username: "WillowPantry",
            tagline: "Keeping resources in use.",
            exp: 360,
          },
          {
            username: "CedarGoods",
            tagline: "Small surplus, shared purpose.",
            exp: 120,
          },
        ]
      : [
          {
            username: "MapleMover",
            tagline: "Delivering a little good.",
            exp: 280,
          },
          { username: "WillowWheels", tagline: "One trip at a time.", exp: 80 },
        ]),
  ].sort((a, b) => b.exp - a.exp || a.username.localeCompare(b.username));
  return (
    heading(
      "TWO COMMUNITIES, DISTINCT PROGRESSION",
      "Community leaderboards",
      "Local placeholder rankings. Supplier and transporter EXP are never compared.",
      ["Supplier", "Transporter"].includes(state.role)
        ? button("Edit public profile", "profile")
        : "",
    ) +
    `<div class="actions" role="group" aria-label="Leaderboard category">${roles.map((r) => button(r + "s", "board", r, role === r ? "primary" : "")).join("")}</div><section class="panel"><h2>${role} rankings</h2>${entries
      .map((e, index) => {
        const p = progression(role, e.exp);
        return `<div class="leader"><strong>#${index + 1}</strong><div><b>${esc(e.username)} ${e.own ? "· Your demo account" : "· Sample"}</b><small>${esc(e.tagline)}</small><small>Level ${p.level} · ${p.title}</small></div><strong>${e.exp} EXP</strong></div>`;
      })
      .join(
        "",
      )}<p>Sample competitors are fictional. Your profile and EXP update in this browser only.</p></section>`
  );
}
function featureContent() {
  const next = nextContent();
  if (next !== null) return next;
  if (page === "Community" && !["Supplier", "Transporter"].includes(state.role))
    return impactPanel();
  if (page === "Notifications") {
    const entries = state.notifications.filter((n) => visible(state, n));
    return (
      heading(
        "YOUR INBOX",
        "Notifications",
        "Reports, transaction changes and date alerts relevant to your account.",
        button("Mark all read", "read-all"),
      ) +
      `<section class="panel">${entries.length ? entries.map((n) => `<article class="event ${n.readBy?.includes(principal(state)) ? "" : "unread"}"><span>♧</span><div><p>${esc(n.message)}</p><small>${new Date(n.time).toLocaleString()}</small><div class="actions">${n.requestId ? button("View item & reports", "open-request", n.requestId) : n.listingId && state.role === "Recipient" ? button("View listing", "open-listing", n.listingId) : n.listingId && state.role === "Transporter" ? button("View new deliveries", "delivery-tab", "New") : ""}${!n.readBy?.includes(principal(state)) ? button("Mark read", "read", n.id) : ""}</div></div></article>`).join("") : empty("You are all caught up", "Relevant updates will appear here.")}</section><p class="note">Date alerts refresh while this prototype is open, and when you return. They are not background push messages.</p>`
    );
  }
  if (page === "Activity") {
    const events = state.events.filter((e) => visible(state, e));
    return (
      heading(
        "YOUR ACTIVITY",
        "A record of your contributions.",
        "Only your actions and transactions involving you appear here.",
        button("Export visible activity", "export"),
      ) +
      `<section class="panel">${events.length ? events.map((e) => `<div class="event"><span>↗</span><div><p>${esc(e.message)}</p><small>${new Date(e.time).toLocaleString()}</small></div></div>`).join("") : empty("No related activity yet", "Accept a commission or take part in a transaction to start your record.")}</section>`
    );
  }
  if (page === "Leaderboard") return leaderboard();
  if (page === "Community") {
    const role = state.role,
      total = points(role),
      p = progression(role, total),
      ledger = state.points.filter((x) => x.ownerId === principal(state));
    return (
      heading(
        "YOUR CONTRIBUTION",
        role === "Supplier"
          ? "Give useful surplus a new purpose."
          : "Every journey deserves recognition.",
        "EXP is awarded after recipient acceptance; no monetary value.",
        button("Edit public profile", "profile"),
      ) +
      `<div class="community-grid"><section class="panel"><div class="badge-art">✧</div><h2>${p.title}</h2><p>Level ${p.level} · ${total} EXP · ${p.remaining} EXP to next level</p><progress value="${total % p.step}" max="${p.step}"></progress><p>${role === "Supplier" ? "Accepted units × item weight × demand multiplier, capped at 500 per transaction. Food 1.2; bakery 1.4; toiletries 1.1; other goods 1. Demand can add up to 50%, based on same-category, same-unit demand at request time." : "Grouped collections add 20 EXP per extra distinct accepted listing (cap 100), once the group is finished. Per delivery: 40 completion EXP + load bonus (10 / 25 / 45 / 70) + care bonus (0 / 15 / 30 / 40). Every 100 EXP raises your level; quantities do not directly change your reward."}</p><p>${role === "Supplier" ? "Every 150 EXP raises your supplier level." : "Temperature-care values are demo-only, not evidence of validated cold-chain handling."}</p></section><section class="panel"><h2>Your EXP ledger</h2>${ledger.length ? ledger.map((e) => `<div class="event"><div><b>${e.amount} EXP ${e.reversed ? "· Reversed" : ""}</b><p>${esc(e.formula)}</p></div></div>`).join("") : "<p>Complete an accepted transfer to earn EXP.</p>"}</section></div>${impactPanel()}${
        role === "Transporter"
          ? `<section class="panel"><h2>Reports on your delivery history</h2><p>Open reports are unverified allegations. Only an administrator can verify a report or suspend an account.</p>${
              state.incidents
                .filter((i) => i.targetId === principal(state))
                .map(
                  (i) =>
                    `<div class="row-card"><div><h3>${esc(i.category)} · ${esc(i.status)}</h3><p>${esc(i.note)}</p>${i.resolution ? `<p>${esc(i.resolution)}</p>` : ""}</div></div>`,
                )
                .join("") || "<p>No supplier reports on your record.</p>"
            }</section>`
          : ""
      }`
    );
  }
  if (page === "Demand" && state.role === "Supplier") {
    const groups = demandRanking(state);
    return (
      heading(
        "DEMAND FIRST",
        "What communities need most.",
        "Grouped by item, category and unit; highest total requested quantity first.",
      ) +
      `<section class="panel">${groups.map((g, i) => `<article class="row-card"><div><p class="eyebrow">#${i + 1} IN DEMAND</p><h3>${esc(g.item)}</h3><p>${g.quantity} ${esc(g.unit)} requested across ${g.count} demand record(s) · ${esc(g.category)}</p></div>${button("Quick list →", "quick-list", g.key, "primary")}</article>`).join("") || empty("No demand yet", "Recipient organisations can publish their needs.")}<p>Different units remain separate; totals are requests, not equivalent weights or measures of impact.</p></section>`
    );
  }
  return null;
}
function featureAction(action, id) {
  if (action === "impact-sample" || action === "impact-activity") {
    impactMode = action === "impact-sample" ? "sample" : "activity";
    render();
    return true;
  }
  if (nextAction(action, id)) return true;
  if (action === "notifications") {
    page = "Notifications";
    render();
    return true;
  }
  if (action === "board") {
    leaderboardRole = id;
    render();
    return true;
  }
  if (action === "read" || action === "read-all") {
    for (const n of state.notifications.filter(
      (n) => visible(state, n) && (action === "read-all" || n.id === id),
    )) {
      n.readBy ??= [];
      if (!n.readBy.includes(principal(state))) n.readBy.push(principal(state));
    }
    save();
    render();
    return true;
  }
  if (action === "open-request") {
    const r = state.requests.find((r) => r.id === id);
    if (
      r &&
      (related(state, r) ||
        (state.role === "Transporter" && r.status === "Approved"))
    ) {
      if (state.role === "Transporter")
        deliveryTab =
          r.status === "Completed"
            ? "Completed"
            : r.status === "Approved"
              ? "New"
              : "Ongoing";
      page = state.role === "Transporter" ? "Deliveries" : "Requests";
      render();
    }
    return true;
  }
  if (action === "profile") {
    const a = state.accounts.find((a) => a.role === state.role);
    if (!["Supplier", "Transporter"].includes(state.role)) return true;
    modal(
      "Your leaderboard profile",
      field(
        "Username",
        "username",
        "text",
        a.username,
        'required minlength="2" maxlength="30"',
      ) + field("Tagline", "tagline", "text", a.tagline, 'maxlength="100"'),
      "Save profile",
      (d) => {
        if (d.username.trim().length < 2)
          throw Error("Enter a username with at least two characters.");
        a.username = d.username.trim();
        a.tagline = d.tagline.trim();
        record(state, "Public profile updated", { notify: false });
      },
    );
    return true;
  }
  if (action === "resolve") {
    return reviewDialog(id);
  }
  return false;
}
function confirmRequest(id, d) {
  const payload = {
    listingId: id,
    quantity: d.quantity,
    self: d.method === "Self-collection",
  };
  const l = state.listings.find((l) => l.id === id);
  if (!state.preferences.categories.includes(l.category)) {
    modal(
      "Request outside your usual needs?",
      `<p><b>${esc(l.name)}</b> is in ${esc(l.category)}, which is outside your selected categories. Do you still need ${esc(d.quantity)} ${esc(l.unit)}?</p><p>Your storage capacity, date requirements and availability checks still apply.</p>`,
      "Yes, send request",
      () => act(state, "request", { ...payload, confirmOutsideNeeds: true }),
    );
    $("#dialog").querySelector(".modal-foot [data-close]").textContent =
      "No, do not request";
    return false;
  }
  act(state, "request", payload);
}
function reviewDialog(id) {
  const i = state.incidents.find((i) => i.id === id);
  if (!i) return true;
  const target = i.responsibleId || i.targetId || "None identified";
  modal(
    "Review responsibility and consequence",
    `<p>${esc(i.reporterRole)} reported: ${esc(i.note)}</p><p>Verification alone adds no penalty. Identify responsibility and select a consequence explicitly.</p>${choices("Review decision", "decision", ["Dismiss", "Verify"], i.status === "Verified" ? "Verify" : "Dismiss")}${choices("Responsible participant", "responsible", ["None identified", ...(i.audience || [])], target)}${choices("Consequence", "penalty", ["None", "Warning", "Profile strike", "Suspend account"])}${field("Review evidence and reason", "reason", "text", i.resolution || "", "required")}`,
    "Save review",
    (d) =>
      reviewReport(
        state,
        id,
        d.decision,
        d.reason,
        d.responsible === "None identified" ? null : d.responsible,
        d.penalty,
      ),
  );
  return true;
}
function profileRecord(owner) {
  const a = state.accounts.find((a) => a.role + ":" + a.name === owner);
  const sanctions = state.sanctions.filter((x) => x.targetId === owner);
  return `<section class="panel"><h2>${esc(a?.username || owner)}</h2><p>${esc(a?.role)} · ${esc(a?.status)} · ${sanctions.filter((x) => x.active && x.kind === "Profile strike").length} active profile strike(s)</p><p>Only verified admin findings create consequences. Unverified reports do not count as strikes.</p>${sanctions.map((x) => `<article class="row-card"><div><h3>${esc(x.kind)} · ${x.active ? "Active" : "Reversed"}</h3><p>${esc(x.reason)}</p><small>${new Date(x.time).toLocaleString()}</small>${x.reversal ? `<p>Reversal: ${esc(x.reversal)}</p>` : ""}</div>${state.role === "Admin" && x.active ? button("Reverse consequence", "reverse-sanction", x.id) : ""}</article>`).join("") || "<p>No consequences on this profile.</p>"}</section>`;
}
let showAllDeliveries = false;
function nextContent() {
  if (page === "Profile")
    return (
      heading(
        "YOUR ACCOUNT",
        "Profile & accountability",
        "Your account status and administrator-reviewed consequences.",
      ) + profileRecord(principal(state))
    );
  if (page === "Deliveries" && state.role === "Transporter") {
    const groups = deliveryGroups(state);
    const rows = groups[deliveryTab]
      .filter(
        (r) =>
          deliveryTab !== "New" ||
          showAllDeliveries ||
          !state.transportPreferences.enabled ||
          transportMatch(
            state,
            state.listings.find((l) => l.id === r.listingId),
          ),
      )
      .sort((a, b) =>
        earliestFirst(
          state.listings.find((l) => l.id === a.listingId),
          state.listings.find((l) => l.id === b.listingId),
        ),
      );
    return (
      heading(
        "YOUR DELIVERY WORKSPACE",
        "A clear view of every journey.",
        "Choose new commissions, follow ongoing tasks and review completed deliveries.",
        button("Delivery preferences", "transport-preferences"),
      ) +
      `<div class="actions delivery-tabs" role="tablist" aria-label="Delivery status">${Object.keys(
        groups,
      )
        .map(
          (tab) =>
            `<button role="tab" aria-selected="${deliveryTab === tab}" class="${deliveryTab === tab ? "primary" : ""}" data-action="delivery-tab" data-id="${tab}">${tab} (${groups[tab].length})</button>`,
        )
        .join(
          "",
        )}</div>${deliveryTab === "New" && state.transportPreferences.enabled ? `<p>${showAllDeliveries ? "Showing all available commissions." : "Showing commissions matching your selected preferences."} ${button(showAllDeliveries ? "Matching only" : "Show all new", "toggle-delivery-filter")}</p>` : ""}<div class="stack">${rows.length ? groupedTaskCards(rows) : empty("No " + deliveryTab.toLowerCase() + " deliveries", deliveryTab === "New" ? "Approved recipient requests appear here. Adjust your preferences to see more options." : "Your assigned and completed commissions appear in their respective tabs.")}</div>`
    );
  }
  return null;
}
function multiOptions(label, key, values, selected) {
  return `<fieldset class="choice-group"><legend>${label} · select all that apply</legend>${values.map((v, i) => `<label class="check"><input type="checkbox" name="${key}${i}" ${selected.includes(v) ? "checked" : ""}>${esc(v)}</label>`).join("")}</fieldset>`;
}
function nextAction(action, id) {
  if (action === "delivery-tab") {
    deliveryTab = id;
    page = "Deliveries";
    render();
    return true;
  }
  if (action === "toggle-delivery-filter") {
    showAllDeliveries = !showAllDeliveries;
    render();
    return true;
  }
  if (action === "open-listing") {
    const l = state.listings.find((l) => l.id === id);
    if (l && activeListing(state, l)) {
      handle("detail", id);
    } else toast("This listing is no longer available.");
    return true;
  }
  if (action === "transport-preferences") {
    const p = state.transportPreferences;
    const sets = {
      loads: Object.keys(cargoSizes),
      areas: [...new Set([...areaOptions(), ...p.areas])],
      categories: [...new Set([...categoryOptions(), ...p.categories])],
      care: Object.keys(careTypes),
    };
    modal(
      "Your delivery preferences",
      `<label class="check"><input type="checkbox" name="enabled" ${p.enabled ? "checked" : ""}> Notify me about matching listings and new commissions</label>${multiOptions("Load sizes", "loads", sets.loads, p.loads)}${multiOptions("Pickup neighbourhoods", "areas", sets.areas, p.areas)}${field("Other neighbourhoods (comma separated)", "extraAreas")}${multiOptions("Item categories", "categories", sets.categories, p.categories)}${field("Other item categories (comma separated)", "extraCategories")}${multiOptions("Temperature and handling", "care", sets.care, p.care)}<p>Temperature-controlled care is a simulation. A matching surplus listing is not yet an available commission.</p>`,
      "Save preferences",
      (d) => {
        const next = { enabled: d.enabled === "on" };
        for (const key of Object.keys(sets))
          next[key] = sets[key].filter((_, i) => d[key + i]);
        next.areas = [
          ...new Set([
            ...next.areas,
            ...(d.extraAreas || "")
              .split(",")
              .map((v) => v.trim())
              .filter(Boolean),
          ]),
        ];
        next.categories = [
          ...new Set([
            ...next.categories,
            ...(d.extraCategories || "")
              .split(",")
              .map((v) => v.trim())
              .filter(Boolean),
          ]),
        ];
        if (next.enabled && Object.keys(sets).some((key) => !next[key].length))
          throw Error(
            "Select at least one option in each group to enable matching alerts.",
          );
        state.transportPreferences = next;
        record(state, "Delivery preferences updated", { notify: false });
      },
    );
    return true;
  }
  if (action === "account-record") {
    const owner = principal(state, id);
    modal("Account profile record", profileRecord(owner), "Close", () => {});
    $("#dialog")
      .querySelectorAll("[data-action]")
      .forEach(
        (b) =>
          (b.onclick = () => {
            const action = b.dataset.action,
              ref = b.dataset.id;
            $("#dialog").close();
            handle(action, ref);
          }),
      );
    return true;
  }
  if (action === "reverse-sanction") {
    modal(
      "Reverse consequence",
      field("Reason for reversal", "reason", "text", "", "required"),
      "Reverse consequence",
      (d) => reverseSanction(state, id, d.reason),
    );
    return true;
  }
  return false;
}
function groupingDialog(id) {
  const base = state.requests.find((r) => r.id === id);
  if (!base) throw Error("Commission not found.");
  const l = state.listings.find((l) => l.id === base.listingId),
    recommended = groupRecommendations(state, id);
  modal(
    "Accept volunteer delivery",
    `<div class="detail-note"><b>${esc(l.name)}</b><p>${base.quantity} ${esc(l.unit)} · ${esc(base.logistics.cargo)} · ${esc(base.logistics.care)}</p><p>Collection closes: ${new Date(l.end).toLocaleString()}</p></div>${field("Estimated arrival", "eta", "text", "Within 1 hour", "required")}<h3>Collect more in the same trip?</h3>${
      recommended.length
        ? `<p>These commissions share this pickup and delivery point, compatible care and an overlapping collection window. Select any you can carry.</p>${recommended
            .map((r, i) => {
              const item = state.listings.find((l) => l.id === r.listingId);
              return `<label class="check group-option"><input type="checkbox" name="group${i}"><span><b>${esc(item.name)}</b><br>${r.quantity} ${esc(item.unit)} · ${esc(r.logistics.cargo)}<br>By ${new Date(deadline(item)).toLocaleString()}</span></label>`;
            })
            .join(
              "",
            )}<label class="check"><input type="checkbox" name="capacity"> I can carry the combined quantity and meet all handling and collection requirements.</label><p class="note">Optional group bonus: 20 EXP per additional distinct listing delivered and accepted, capped at 100. Awarded when all tasks in the group are finished or cancelled. Each task retains its own handover.</p>`
        : "<p>No compatible tasks currently share both locations. You can accept this task on its own.</p>"
    }`,
    "Accept task",
    (d) => {
      const ids = [
        id,
        ...recommended.filter((r, i) => d["group" + i]).map((r) => r.id),
      ];
      assignGroup(state, ids, d.eta, d.capacity === "on");
      deliveryTab = "Ongoing";
    },
  );
  return true;
}
function groupedTaskCards(rows) {
  const seen = new Set();
  return rows
    .map((r) => {
      if (!r.groupId) return requestCard(r);
      if (seen.has(r.groupId)) return "";
      seen.add(r.groupId);
      const g = state.taskGroups.find((g) => g.id === r.groupId);
      const members = state.requests.filter(
        (x) => x.groupId === r.groupId && x.transporterId === principal(state),
      );
      const visible = rows.filter((x) => x.groupId === r.groupId);
      const complete = members.filter((x) => x.status === "Completed").length;
      return `<section class="task-group"><div class="group-heading"><div><p class="eyebrow">ONE COLLECTION · SEPARATE HANDOVERS</p><h2>Grouped collection · ${members.length} tasks</h2><p>${complete} completed · ${members.filter((x) => x.status === "Cancelled").length} cancelled · ${g?.bonusAwarded ? "Group bonus awarded" : "Bonus pending accepted completion"}</p></div></div>${visible.map(requestCard).join("")}</section>`;
    })
    .join("");
}
let impactMode = "auto";
function impactPanel() {
  const impactUnit = "units";
  const actual = communityImpact(state);
  const sample =
    impactMode === "sample" || (impactMode === "auto" && !actual.accepted);
  const data = sample
    ? { accepted: 100, used: 70, estimated: 60, ownAccepted: 0, ownUsed: 0 }
    : actual;
  const slices = [
    ["Estimated waste saved", data.estimated, "#155844"],
    ["Other goods reported used", data.used - data.estimated, "#74975d"],
    ["Not reported used", data.accepted - data.used, "#dce6cf"],
  ];
  let end = 0;
  const percent = (v) =>
    data.accepted ? ((v / data.accepted) * 100).toFixed(1) + "%" : "0%";
  const stops = slices.map(([, v, c]) => {
    const start = end;
    end += data.accepted ? (v / data.accepted) * 100 : 0;
    return `${c} ${start}% ${end}%`;
  });
  return (
    heading(
      "THE DIFFERENCE WE MAKE TOGETHER",
      "Community impact",
      "A shared view of useful resources reaching a second destination.",
    ) +
    `<section class="panel impact-panel"><div class="section-heading"><h2>Waste reduction, one useful donation at a time</h2>${pill(sample ? "Illustrative sample" : "Your browser activity")}</div><div class="actions" role="group" aria-label="Chart data source">${button("Your activity", "impact-activity", "", sample ? "" : "primary")}${button("Sample example", "impact-sample", "", sample ? "primary" : "")}</div>${sample ? '<p class="impact-example">Example only: of 100 accepted units, 70 were used. Of those, 60 would otherwise have been discarded: <b>60% saved</b>, <b>10% other used goods</b>, and <b>30% not reported used</b>. These sample numbers do not change your inventory, EXP or actual totals.</p>' : ""}<figure class="impact-chart"><figcaption>Share of accepted goods · ${esc(impactUnit)} · ${sample ? "illustrative sample" : "all recorded activity"}</figcaption><div class="impact-layout"><div class="impact-donut" style="background:${data.accepted ? "conic-gradient(" + stops.join(",") + ")" : "#e8ede2"}" role="img" aria-label="${esc(slices.map(([label, value]) => label + ": " + percent(value)).join("; "))}"><div><strong>${data.accepted}</strong><span>${esc(impactUnit)} accepted</span></div></div><div class="impact-summary"><p>${sample ? "Sample estimated waste saved" : "Total estimated waste saved"}</p><strong class="impact-total">${data.estimated} <span>${esc(impactUnit)}</span></strong><div class="impact-legend">${slices.map(([label, value, color]) => `<div class="impact-label"><span><i style="background:${color}"></i>${label}</span><strong>${percent(value)} <small>(${value} ${esc(impactUnit)})</small></strong></div>`).join("")}</div>${!data.accepted ? "<p>No accepted goods recorded for this unit yet.</p>" : ""}</div></div></figure><div class="contribution-note">${sample ? "Try a completed handover and mark inventory used to build your own impact chart." : data.ownAccepted ? `You were part of this: your ${state.role.toLowerCase()} participation helped ${data.ownAccepted} ${esc(impactUnit)} reach recipients; ${data.ownUsed} have been reported used.` : "Your next completed contribution can be part of this shared progress."}</div><p class="note">Estimated disposal avoided counts only goods reported used whose supplier said they would otherwise be discarded. This is a self-reported estimate, not independently verified waste savings. Percentages use accepted goods as the total; not reported used includes remaining or discarded stock. All recorded quantities are counted as units in this prototype, without converting pack sizes or weights.</p><p class="impact-scope">This public demo view shows aggregate data from this browser, with no participant identities. A live shared network total needs a backend.</p></section>`
  );
}
render();
setInterval(() => {
  if (!$("#dialog").open) {
    maintain(state);
    save();
    render();
  }
}, 60000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !$("#dialog").open) render();
});
