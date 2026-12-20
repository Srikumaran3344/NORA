export const categories = [
  "Packaged food",
  "Bakery",
  "Toiletries",
  "Household essentials",
];
export const cargoSizes = {
  "Small / walking": 10,
  "Medium / bicycle": 25,
  "Large / car": 45,
  "Very large / van": 70,
};
export const careTypes = {
  Ambient: 0,
  "Fragile / extra care": 15,
  "Chilled (simulation)": 30,
  "Frozen (simulation)": 40,
};
export const defaultDropoff = "Demo community hub · Willowbrook reception";
export function deadline(l) {
  return Math.min(
    new Date(l.end).getTime(),
    new Date(l.date + "T23:59:59").getTime(),
  );
}
export function earliestFirst(a, b) {
  return deadline(a) - deadline(b) || String(a.id).localeCompare(String(b.id));
}
function requestLocation(s, r) {
  const l = s.listings.find((l) => l.id === r.listingId);
  return {
    pickup: l?.location ? [l.area, l.location].join(" | ") : "",
    dropoff: r.deliveryLocation || defaultDropoff,
    care: r.logistics?.care,
    start: new Date(l?.start).getTime(),
    end: l ? deadline(l) : 0,
  };
}
function taskAvailable(s, r, now = new Date()) {
  const l = s.listings.find((l) => l.id === r?.listingId);
  return (
    !!l &&
    !l.withdrawn &&
    !l.expired &&
    deadline(l) > now.getTime() &&
    r.status === "Approved" &&
    !r.self &&
    !r.transporterId
  );
}
export function groupRecommendations(s, id, now = new Date()) {
  const base = s.requests.find((r) => r.id === id);
  if (!base || !taskAvailable(s, base, now)) return [];
  const a = requestLocation(s, base);
  return s.requests
    .filter((r) => {
      if (r.id === id || !taskAvailable(s, r, now)) return false;
      const b = requestLocation(s, r);
      return (
        !!normalize(a.pickup) &&
        normalize(a.pickup) === normalize(b.pickup) &&
        normalize(a.dropoff) === normalize(b.dropoff) &&
        a.care === b.care &&
        collectionOverlap(
          [
            s.listings.find((l) => l.id === base.listingId),
            s.listings.find((l) => l.id === r.listingId),
          ],
          now,
        ) &&
        Math.max(a.start, b.start, now.getTime()) < Math.min(a.end, b.end)
      );
    })
    .sort((a, b) =>
      earliestFirst(
        s.listings.find((l) => l.id === a.listingId),
        s.listings.find((l) => l.id === b.listingId),
      ),
    );
}
export function assignGroup(
  s,
  ids,
  eta = "Within 1 hour",
  capacityConfirmed = false,
) {
  maintain(s);
  if (
    s.role !== "Transporter" ||
    s.accounts.find((a) => a.role === "Transporter")?.status !== "Demo approved"
  )
    throw Error("An approved transporter account is required.");
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length)
    throw Error("Choose distinct available commissions.");
  const tasks = ids.map((id) => s.requests.find((r) => r.id === id));
  if (tasks.some((r) => !r || !taskAvailable(s, r)))
    throw Error(
      "One of these commissions is no longer available. Review your selection.",
    );
  const recommended = new Set(groupRecommendations(s, ids[0]).map((r) => r.id));
  if (ids.slice(1).some((id) => !recommended.has(id)))
    throw Error(
      "Grouped tasks must share pickup, delivery point and care requirements.",
    );
  if (
    !collectionOverlap(
      tasks.map((r) => s.listings.find((l) => l.id === r.listingId)),
    )
  )
    throw Error("Daily collection hours do not overlap.");
  const windows = tasks.map((r) => requestLocation(s, r));
  if (
    Math.max(Date.now(), ...windows.map((w) => w.start)) >=
    Math.min(...windows.map((w) => w.end))
  )
    throw Error("Selected collection windows do not overlap.");
  if (ids.length > 1 && !capacityConfirmed)
    throw Error("Confirm you can carry the combined load.");
  for (const r of tasks) transporterScore(r.logistics);
  const groupId = ids.length > 1 ? crypto.randomUUID() : null;
  if (groupId)
    s.taskGroups.unshift({
      id: groupId,
      requestIds: [...ids],
      transporterId: principal(s),
      createdAt: new Date().toISOString(),
      bonusAwarded: false,
    });
  for (const r of tasks) {
    r.transporterId = principal(s);
    r.status = "Assigned";
    r.eta = eta;
    r.groupId = groupId;
    record(
      s,
      `${s.listings.find((l) => l.id === r.listingId).name}: Assigned${groupId ? " as part of a grouped collection" : ""}`,
      { audience: participants(r), requestId: r.id, listingId: r.listingId },
    );
  }
  return groupId;
}
export function settleGroupBonus(s, groupId) {
  const g = s.taskGroups.find((g) => g.id === groupId);
  if (!g || g.bonusAwarded) return;
  const tasks = g.requestIds.map((id) => s.requests.find((r) => r.id === id));
  if (
    tasks.some(
      (r) => !r || !["Completed", "Cancelled", "Rejected"].includes(r.status),
    )
  )
    return;
  const successful = new Set(
    tasks
      .filter((r) => r.status === "Completed" && r.accepted > 0)
      .map((r) => r.listingId),
  ).size;
  if (successful < 2) return;
  const amount = Math.min(100, (successful - 1) * 20);
  g.bonusAwarded = true;
  s.points.push({
    id: crypto.randomUUID(),
    groupId: g.id,
    role: "Transporter",
    ownerId: g.transporterId,
    amount,
    formula: `Grouped collection: ${successful} distinct accepted listings; 20 EXP per additional listing (cap 100)`,
    reversed: false,
  });
  record(s, `Grouped collection completed: +${amount} bonus EXP`, {
    audience: [g.transporterId],
  });
}
export function communityImpact(s, unit) {
  const rows = s.inventory.filter((i) => !unit || i.unit === unit);
  let accepted = 0,
    used = 0,
    estimated = 0,
    ownAccepted = 0,
    ownUsed = 0;
  for (const i of rows) {
    const l = s.listings.find((l) => l.id === i.listingId),
      r = s.requests.find((r) => r.id === i.requestId);
    const received = Number(i.received) || 0,
      consumed = Math.min(received, Number(i.used) || 0);
    accepted += received;
    used += consumed;
    if ((i.discardIntent ?? l?.discard) === true) estimated += consumed;
    const yours = r
      ? participants(r).includes(principal(s))
      : i.recipientId === principal(s);
    if (yours) {
      ownAccepted += received;
      ownUsed += consumed;
    }
  }
  return { accepted, used, estimated, ownAccepted, ownUsed };
}
const normalize = (v) =>
  String(v || "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
export function demandMatches(d, l) {
  if (normalize(d.category) !== normalize(l.category)) return false;
  const a = normalize(d.item),
    b = normalize(l.name);
  if (a === b || b.includes(a) || a.includes(b)) return true;
  const tokens = (x) =>
    x
      .split(" ")
      .filter((w) => w.length > 2)
      .map((w) => w.replace(/s$/, ""));
  const left = tokens(a),
    right = tokens(b);
  return (
    left.length > 0 &&
    left.filter((w) => right.includes(w)).length / left.length >= 0.5
  );
}
export function transportMatch(s, l) {
  const p = s.transportPreferences;
  return (
    p.enabled &&
    p.loads.includes(l.cargo) &&
    p.areas.includes(l.area) &&
    p.categories.includes(l.category) &&
    p.care.includes(l.care)
  );
}
export function deliveryGroups(s) {
  const who = principal(s, "Transporter");
  return {
    New: s.requests.filter((r) => !r.self && r.status === "Approved"),
    Ongoing: s.requests.filter(
      (r) =>
        r.transporterId === who && ["Assigned", "Collected"].includes(r.status),
    ),
    Completed: s.requests.filter(
      (r) => r.transporterId === who && r.status === "Completed",
    ),
  };
}
export function discoveryAlerts(s, now = new Date()) {
  const once = (key, message, options) => {
    if (s.alertKeys.includes(key)) return;
    s.alertKeys.push(key);
    record(s, message, options);
  };
  for (const l of s.listings.filter((l) => activeListing(s, l, now))) {
    for (const d of s.demands) {
      if (demandMatches(d, l))
        once(
          "demand-match:" + d.id + ":" + l.id,
          `A listing matches your demand for ${d.item}: ${l.name}. Review availability and request what you need.`,
          { audience: [d.recipientId], listingId: l.id },
        );
    }
    if (transportMatch(s, l))
      once(
        "transport-listing:" + principal(s, "Transporter") + ":" + l.id,
        `New surplus matches your delivery preferences: ${l.name} in ${l.area}. A recipient request and supplier approval are needed before a commission is available.`,
        { audience: [principal(s, "Transporter")], listingId: l.id },
      );
  }
  for (const r of s.requests.filter(
    (r) => r.status === "Approved" && !r.self,
  )) {
    const l = s.listings.find((l) => l.id === r.listingId);
    if (l && !l.expired && new Date(l.end) > now && transportMatch(s, l))
      once(
        "transport-task:" + principal(s, "Transporter") + ":" + r.id,
        `New commission matching your preferences: ${l.name} in ${l.area}.`,
        {
          audience: [principal(s, "Transporter")],
          listingId: l.id,
          requestId: r.id,
        },
      );
  }
}
export function principal(s, role = s.role) {
  return role === "Admin"
    ? "admin"
    : `${role}:${s.accounts.find((a) => a.role === role)?.name}`;
}
export function upgrade(s) {
  const legacy = s.version < 3;
  s.version = 5;
  s.taskGroups ??= [];
  for (const a of s.accounts) {
    a.username ??=
      a.role === "Supplier"
        ? "GreenBasket"
        : a.role === "Transporter"
          ? "AlexOnTheMove"
          : a.name;
    a.tagline ??=
      a.role === "Supplier"
        ? "Useful goods, shared locally."
        : "Every delivery makes a difference.";
  }
  for (const l of s.listings) {
    delete l.distance;
    l.cargo ??= "Small / walking";
    l.care ??= "Ambient";
  }
  for (const d of s.demands) {
    d.unit ??= "units";
    d.recipientId ??= principal(s, "Recipient");
  }
  for (const r of s.requests) {
    const l = s.listings.find((l) => l.id === r.listingId);
    r.supplierId ??= `Supplier:${l?.supplier}`;
    r.recipientId ??= principal(s, "Recipient");
    if (!r.self && ["Assigned", "Collected", "Completed"].includes(r.status))
      r.transporterId ??= principal(s, "Transporter");
    r.logistics ??= {
      cargo: l?.cargo || "Small / walking",
      care: l?.care || "Ambient",
    };
    r.demandRatio ??= 0;
    r.deliveryLocation ??= defaultDropoff;
  }
  for (const i of s.inventory) i.recipientId ??= principal(s, "Recipient");
  if (legacy) {
    for (const e of s.events) e.audience = ["admin"];
    s.notifications = [];
    for (const p of s.points) {
      p.role === "Recipient" && (p.reversed = true);
      p.ownerId ??= principal(s, p.role);
      p.formula ??= "Legacy award";
    }
  }
  s.alertKeys ??= [];
  s.suggestions ??= {};
  s.transportPreferences ??= {
    enabled: false,
    loads: Object.keys(cargoSizes),
    areas: ["Willowbrook", "Cedar Vale", "Maple Hollow"],
    categories: [...categories],
    care: ["Ambient", "Fragile / extra care"],
  };
  s.sanctions ??= [];
  return s;
}
export function available(s, l) {
  return (
    l.quantity -
    s.requests
      .filter(
        (r) =>
          r.listingId === l.id && !["Cancelled", "Rejected"].includes(r.status),
      )
      .reduce((n, r) => n + r.quantity, 0)
  );
}
export function activeListing(s, l, now = new Date()) {
  return (
    !l.withdrawn &&
    !l.expired &&
    available(s, l) > 0 &&
    new Date(l.end) > now &&
    new Date(l.date + "T23:59:59") >= now
  );
}
export function match(s, l, now = new Date()) {
  const p = s.preferences,
    reasons = [];
  if (!p.categories.includes(l.category))
    reasons.push("Category outside your needs");
  if ((new Date(l.date + "T23:59:59") - now) / 86400000 < p.minDays)
    reasons.push("Insufficient remaining date window");
  if (!activeListing(s, l, now))
    reasons.push("Unavailable or collection closed");
  if (p.area !== "All areas" && p.area !== l.area)
    reasons.push("Outside preferred area");
  return {
    eligible: !reasons.length,
    reasons,
    max: Math.max(0, Math.min(available(s, l), p.capacity)),
  };
}
export function participants(r) {
  return [r.supplierId, r.recipientId, r.transporterId].filter(Boolean);
}
export function visible(s, e) {
  return s.role === "Admin" || e.audience?.includes(principal(s));
}
export function related(s, r) {
  return s.role === "Admin" || participants(r).includes(principal(s));
}
export function record(s, message, options = {}) {
  const audience = [
    ...new Set([...(options.audience || [principal(s)]), "admin"]),
  ];
  const e = {
    id: crypto.randomUUID(),
    time: new Date().toISOString(),
    message,
    audience,
    requestId: options.requestId,
    listingId: options.listingId,
  };
  s.events.unshift(e);
  if (options.notify !== false) s.notifications.unshift({ ...e, readBy: [] });
  return e;
}
export function demandRanking(s) {
  const groups = new Map();
  for (const d of s.demands) {
    const key = [d.item, d.category, d.unit || "units"]
      .map((x) => x.trim().toLowerCase())
      .join("|");
    const g = groups.get(key) || {
      key,
      item: d.item,
      category: d.category,
      unit: d.unit || "units",
      quantity: 0,
      count: 0,
    };
    g.quantity += Number(d.quantity);
    g.count++;
    groups.set(key, g);
  }
  return [...groups.values()].sort(
    (a, b) => b.quantity - a.quantity || a.item.localeCompare(b.item),
  );
}
export function expTotal(s, role, owner = principal(s, role)) {
  return s.points
    .filter((p) => p.role === role && p.ownerId === owner && !p.reversed)
    .reduce((n, p) => n + p.amount, 0);
}
export function progression(role, exp) {
  const step = role === "Transporter" ? 100 : 150;
  const level = 1 + Math.floor(exp / step);
  const titles =
    role === "Transporter"
      ? [
          "Neighbourhood Runner",
          "Community Courier",
          "Route Champion",
          "Logistics Guardian",
        ]
      : [
          "Surplus Starter",
          "Community Provider",
          "Resource Champion",
          "Circular Steward",
        ];
  return {
    level,
    title: titles[Math.min(3, Math.floor((level - 1) / 3))],
    step,
    remaining: step - (exp % step),
  };
}
export function supplierScore(l, accepted, demandRatio = 0) {
  const weight =
    {
      "Packaged food": 1.2,
      Bakery: 1.4,
      Toiletries: 1.1,
      "Household essentials": 1,
    }[l.category] || 1;
  const demand = 1 + Math.max(0, Math.min(1, demandRatio)) * 0.5;
  return {
    amount: Math.min(500, Math.ceil(accepted * weight * demand)),
    formula: `${accepted} accepted × ${weight} item weight × ${demand.toFixed(2)} demand multiplier (cap 500)`,
  };
}
export function transporterScore(logistics) {
  if (!(logistics.cargo in cargoSizes) || !(logistics.care in careTypes))
    throw Error("Choose a supported load and care class.");
  const load = cargoSizes[logistics.cargo],
    care = careTypes[logistics.care];
  return {
    amount: 40 + load + care,
    formula: `40 completion + ${load} load + ${care} care; distance scoring deferred`,
  };
}
export function maintain(s, now = new Date()) {
  discoveryAlerts(s, now);
  const day = now.toISOString().slice(0, 10);
  const notifyOnce = (key, message, options) => {
    if (s.alertKeys.includes(key)) return;
    s.alertKeys.push(key);
    record(s, message, options);
  };
  for (const l of s.listings) {
    if (l.withdrawn || l.expired) continue;
    const closed =
      new Date(l.end) <= now || new Date(l.date + "T23:59:59") < now;
    if (!closed) continue;
    l.expired = true;
    const unallocated = available(s, l);
    const pending = s.requests.filter(
      (r) =>
        r.listingId === l.id &&
        ["Requested", "Approved", "Assigned"].includes(r.status),
    );
    for (const r of pending) {
      r.status = "Cancelled";
      r.reason = "Collection or marked-date deadline passed";
      record(s, `${l.name}: allocation cancelled after deadline`, {
        audience: participants(r),
        listingId: l.id,
        requestId: r.id,
      });
    }
    if (unallocated > 0 || pending.length)
      notifyOnce(
        "listing:" + l.id,
        `${l.name}: collection/date deadline passed; ${available(s, l)} ${l.unit} uncollected. Removed from active listings.`,
        { audience: [`Supplier:${l.supplier}`], listingId: l.id },
      );
  }
  for (const g of s.taskGroups) settleGroupBonus(s, g.id);
  for (const i of s.inventory) {
    if (i.quantity <= 0) continue;
    const days =
      (new Date(i.date + "T00:00:00") - new Date(day + "T00:00:00")) / 86400000;
    if (days > 3) continue;
    const stage = days < 0 ? "passed" : days === 0 ? "today" : "soon";
    notifyOnce(
      `inventory:${i.id}:${stage}`,
      `${i.name}: ${i.dateType} ${i.date} ${stage === "soon" ? "is approaching" : stage === "today" ? "is today" : "has passed"}. Review ${i.quantity} ${i.unit} in stock.`,
      { audience: [i.recipientId], listingId: i.listingId },
    );
  }
}
export function report(s, r, data) {
  if (!r || !related(s, r) || s.role === "Admin")
    throw Error("Only participants may report this transaction.");
  if (!data.note?.trim() || !data.category?.trim())
    throw Error("Provide a report category and description.");
  const i = {
    id: crypto.randomUUID(),
    requestId: r.id,
    listingId: r.listingId,
    reporter: principal(s),
    reporterRole: s.role,
    targetId: s.role === "Supplier" ? r.transporterId : null,
    category: data.category.trim(),
    note: data.note.trim(),
    status: "Open",
    time: new Date().toISOString(),
    audience: participants(r),
  };
  s.incidents.unshift(i);
  record(s, `${s.role} reported ${i.category}: ${i.note}`, {
    audience: i.audience,
    requestId: r.id,
    listingId: r.listingId,
  });
  return i;
}
export function reviewReport(
  s,
  id,
  decision,
  reason,
  targetId = null,
  penalty = "None",
) {
  if (s.role !== "Admin") throw Error("Administrator review required.");
  const i = s.incidents.find((x) => x.id === id);
  if (!i || !["Open", "Verified"].includes(i.status))
    throw Error("Report cannot be reviewed.");
  if (!reason?.trim()) throw Error("Review notes are required.");
  if (decision === "Verify and suspend transporter") {
    decision = "Verify";
    targetId = i.targetId;
    penalty = "Suspend account";
  }
  if (
    !["Dismiss", "Verify"].includes(decision) ||
    !["None", "Warning", "Profile strike", "Suspend account"].includes(penalty)
  )
    throw Error("Choose a valid outcome.");
  if (decision === "Dismiss" && penalty !== "None")
    throw Error("A dismissed report cannot carry a penalty.");
  if (penalty !== "None" && (!targetId || !i.audience.includes(targetId)))
    throw Error("Select a participant responsible for this incident.");
  if (s.sanctions.some((x) => x.incidentId === id && x.active))
    throw Error(
      "An active consequence already exists. Reverse it before changing the outcome.",
    );
  i.status = decision === "Dismiss" ? "Dismissed" : "Verified";
  i.resolution = reason.trim();
  i.reviewedAt = new Date().toISOString();
  i.responsibleId = targetId || null;
  i.penalty = penalty;
  if (penalty !== "None") {
    s.sanctions.unshift({
      id: crypto.randomUUID(),
      incidentId: id,
      targetId,
      kind: penalty,
      reason: reason.trim(),
      time: i.reviewedAt,
      active: true,
    });
    if (penalty === "Suspend account") {
      const a = s.accounts.find((a) => a.role + ":" + a.name === targetId);
      if (a) a.status = "Suspended";
    }
  }
  record(
    s,
    `Report ${i.status.toLowerCase()}: ${i.category} — ${reason}. Outcome: ${penalty}${targetId ? " for " + targetId : ""}`,
    { audience: i.audience, requestId: i.requestId, listingId: i.listingId },
  );
}
export function reverseSanction(s, id, reason) {
  if (s.role !== "Admin" || !reason?.trim())
    throw Error("Administrator and review reason required.");
  const x = s.sanctions.find((x) => x.id === id && x.active);
  if (!x) throw Error("Active consequence not found.");
  x.active = false;
  x.reversal = reason;
  x.reversedAt = new Date().toISOString();
  if (
    x.kind === "Suspend account" &&
    !s.sanctions.some(
      (y) =>
        y.active && y.targetId === x.targetId && y.kind === "Suspend account",
    )
  ) {
    const a = s.accounts.find((a) => a.role + ":" + a.name === x.targetId);
    if (a) a.status = "Demo approved";
  }
  record(s, `Consequence reversed: ${x.kind} — ${reason}`, {
    audience: [x.targetId],
  });
}
export function act(s, type, data = {}) {
  if (type === "assign") return assignGroup(s, [data.id], data.eta);
  maintain(s);
  const role = s.role,
    who = principal(s);
  const requireRole = (expected) => {
    if (role !== expected)
      throw Error("Switch to the " + expected + " demo role.");
    if (s.accounts.find((a) => a.role === expected)?.status !== "Demo approved")
      throw Error("This account needs demo administrator approval.");
  };
  const r = s.requests.find((x) => x.id === data.id),
    l = s.listings.find((x) => x.id === (r?.listingId || data.listingId));
  if (type === "request") {
    requireRole("Recipient");
    if (!l) throw Error("Listing not found.");
    const suitability = match(s, l);
    const blockers = suitability.reasons.filter(
      (x) => x !== "Category outside your needs",
    );
    if (blockers.length) throw Error(blockers.join(". "));
    if (
      !s.preferences.categories.includes(l.category) &&
      data.confirmOutsideNeeds !== true
    )
      throw Error(
        "Confirm that you still need this category before requesting.",
      );
    const q = Number(data.quantity);
    if (!Number.isInteger(q) || q < 1 || q > match(s, l).max)
      throw Error(
        "Enter a whole quantity within available stock and capacity.",
      );
    const demand = s.demands
      .filter(
        (d) => d.category === l.category && (d.unit || "units") === l.unit,
      )
      .reduce((n, d) => n + d.quantity, 0);
    const item = {
      id: crypto.randomUUID(),
      listingId: l.id,
      quantity: q,
      status: "Requested",
      outsideNeedsConfirmed: data.confirmOutsideNeeds === true,
      self: data.self === true,
      eta: "",
      supplierId: `Supplier:${l.supplier}`,
      recipientId: who,
      deliveryLocation:
        s.accounts.find((a) => a.role === "Recipient")?.receivingLocation ||
        defaultDropoff,
      logistics: { cargo: l.cargo, care: l.care },
      demandRatio: Math.min(1, demand / Math.max(1, l.quantity)),
      pickup: crypto.randomUUID().slice(0, 8),
      delivery: crypto.randomUUID().slice(0, 8),
    };
    s.requests.unshift(item);
    record(s, `${q} ${l.unit} of ${l.name} requested`, {
      audience: participants(item),
      requestId: item.id,
      listingId: l.id,
    });
    return;
  }
  if (type === "adjust") {
    requireRole("Recipient");
    const i = s.inventory.find(
        (i) => i.id === data.id && i.recipientId === who,
      ),
      q = Number(data.quantity);
    if (!i || !Number.isInteger(q) || q < 1 || q > i.quantity)
      throw Error("Enter a valid stock quantity.");
    if (
      !["used", "disposed"].includes(data.kind) ||
      (data.kind === "disposed" && !data.reason?.trim())
    )
      throw Error("Choose an adjustment and provide a reason.");
    i.quantity -= q;
    i[data.kind] += q;
    record(
      s,
      `${i.name}: ${q} ${i.unit} ${data.kind}${data.kind === "disposed" ? " — " + data.reason : ""}`,
      { listingId: i.listingId },
    );
    return;
  }
  if (!r || !l) throw Error("Transaction not found.");
  if (type !== "assign" && !related(s, r))
    throw Error("You are not a participant in this transaction.");
  if (type === "approve") {
    requireRole("Supplier");
    if (r.status !== "Requested") throw Error("Request is no longer pending.");
    r.status = r.self ? "Assigned" : "Approved";
    l.ready = true;
  } else if (type === "assign") {
    requireRole("Transporter");
    if (r.status !== "Approved" || r.self)
      throw Error("Task is not available.");
    transporterScore(r.logistics);
    r.transporterId = who;
    r.status = "Assigned";
    r.eta = data.eta || "Within 1 hour";
  } else if (type === "pickup") {
    requireRole(r.self ? "Recipient" : "Transporter");
    if (r.status !== "Assigned" || data.code !== r.pickup)
      throw Error("Assigned task and correct pickup code required.");
    r.status = "Collected";
  } else if (type === "receive") {
    requireRole("Recipient");
    if (r.status !== "Collected" || data.code !== r.delivery)
      throw Error("Collected task and correct delivery code required.");
    const q = Number(data.accepted);
    if (!Number.isInteger(q) || q < 0 || q > r.quantity)
      throw Error("Accepted quantity must be within the allocated quantity.");
    if (q < r.quantity && !data.reason?.trim())
      throw Error("Give a reason for rejected goods.");
    r.status = "Completed";
    r.accepted = q;
    r.reason = data.reason || "";
    if (q) {
      s.inventory.unshift({
        id: crypto.randomUUID(),
        requestId: r.id,
        listingId: l.id,
        recipientId: r.recipientId,
        discardIntent: l.discard === true,
        name: l.name,
        quantity: q,
        received: q,
        used: 0,
        disposed: 0,
        unit: l.unit,
        date: l.date,
        dateType: l.dateType,
      });
      const awards = [
        {
          role: "Supplier",
          ownerId: r.supplierId,
          ...supplierScore(l, q, r.demandRatio),
        },
      ];
      if (!r.self)
        awards.push({
          role: "Transporter",
          ownerId: r.transporterId,
          ...transporterScore(r.logistics),
        });
      for (const award of awards)
        s.points.push({
          id: crypto.randomUUID(),
          requestId: r.id,
          reversed: false,
          ...award,
        });
    }
  } else if (type === "cancel") {
    if (!["Supplier", "Recipient"].includes(role))
      throw Error("Supplier or recipient required.");
    requireRole(role);
    if (
      !["Requested", "Approved", "Assigned"].includes(r.status) ||
      !data.reason?.trim()
    )
      throw Error("Cancel before collection and provide a reason.");
    r.status = "Cancelled";
    r.reason = data.reason;
  } else throw Error("Unknown action");
  if (r.groupId) settleGroupBonus(s, r.groupId);
  record(s, `${l.name}: ${r.status}${r.reason ? " — " + r.reason : ""}`, {
    audience: participants(r),
    requestId: r.id,
    listingId: l.id,
  });
}
export const isoDay = (offset = 0) => {
  let d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};
export function seed() {
  return upgrade({
    version: 3,
    role: "Recipient",
    accounts: [
      {
        role: "Supplier",
        name: "Green Basket Market",
        status: "Demo approved",
      },
      {
        role: "Recipient",
        name: "Common Ground Community",
        status: "Demo approved",
      },
      { role: "Transporter", name: "Alex Morgan", status: "Demo approved" },
    ],
    preferences: {
      categories: [...categories],
      capacity: 100,
      minDays: 0,
      area: "All areas",
    },
    listings: [
      {
        id: "L101",
        name: "Wholegrain breakfast packs",
        category: "Packaged food",
        quantity: 48,
        unit: "packs",
        date: isoDay(12),
        dateType: "Best before",
        area: "Willowbrook",
        location: "Demo market · Willowbrook collection desk",
        start: isoDay() + "T09:00",
        end: isoDay(1) + "T19:00",
        condition: "Sealed, intact packaging",
        handling: "Ambient; keep dry",
        notes: "Contains wheat. Packed in 4 cartons.",
        supplier: "Green Basket Market",
        discard: true,
        ready: true,
      },
      {
        id: "L102",
        name: "Freshly packed sourdough",
        category: "Bakery",
        quantity: 24,
        unit: "loaves",
        date: isoDay(2),
        dateType: "Best before",
        area: "Cedar Vale",
        location: "Demo bakery · Cedar Vale collection desk",
        start: isoDay() + "T09:00",
        end: isoDay(1) + "T17:00",
        condition: "Individually sealed",
        handling: "Ambient; keep dry",
        notes: "Contains wheat. Suitable for next-day distribution.",
        supplier: "Neighbourhood Bakehouse",
        discard: true,
        ready: true,
      },
      {
        id: "L103",
        name: "Everyday care kits",
        category: "Toiletries",
        quantity: 30,
        unit: "kits",
        date: isoDay(180),
        dateType: "Best before",
        area: "Maple Hollow",
        location: "Demo store · Maple Hollow collection desk",
        start: isoDay() + "T09:00",
        end: isoDay(3) + "T18:00",
        condition: "Factory sealed",
        handling: "Ambient; keep dry",
        notes: "Soap and toothbrush kits. Unused surplus stock.",
        supplier: "Kind Essentials",
        discard: false,
        ready: true,
      },
      {
        id: "L104",
        name: "Pantry staples bundle",
        category: "Packaged food",
        quantity: 20,
        unit: "boxes",
        date: isoDay(45),
        dateType: "Best before",
        area: "Willowbrook",
        location: "Demo market · Willowbrook collection desk",
        start: isoDay() + "T09:00",
        end: isoDay(2) + "T18:00",
        condition: "Sealed, intact packaging",
        handling: "Ambient; keep dry",
        notes: "Rice and canned beans. Check individual labels.",
        supplier: "Green Basket Market",
        discard: true,
        ready: true,
      },
    ],
    requests: [],
    inventory: [],
    demands: [
      {
        id: "D1",
        item: "Breakfast supplies",
        category: "Packaged food",
        quantity: 40,
        notes: "Ambient storage · weekdays 09:00–18:00",
      },
    ],
    incidents: [],
    events: [],
    points: [],
    notifications: [],
  });
}

export function collectionHours(l) {
  return {
    open: l.dailyOpen || l.start.slice(11, 16),
    close: l.dailyClose || l.end.slice(11, 16),
  };
}
export function validateCollection(d) {
  if (!d.collectionStart || !d.collectionEnd || !d.dailyOpen || !d.dailyClose)
    throw Error("Enter the collection dates and daily hours.");
  if (d.collectionStart > d.collectionEnd || d.dailyOpen >= d.dailyClose)
    throw Error(
      "Use an ordered date range and daily opening time before closing time.",
    );
  d.start = d.collectionStart + "T" + d.dailyOpen;
  d.end = d.collectionEnd + "T" + d.dailyClose;
  if (
    !Number.isFinite(Date.parse(d.start)) ||
    !Number.isFinite(Date.parse(d.end)) ||
    new Date(d.end) <= new Date()
  )
    throw Error("Choose a future collection closing date and time.");
  if (d.collectionEnd > d.date)
    throw Error("Collection must close before the marked date ends.");
  if (
    d.manufactureDate &&
    (d.manufactureDate > d.date ||
      d.manufactureDate > d.collectionStart ||
      d.manufactureDate > isoDay())
  )
    throw Error(
      "Manufacture date must not be in the future or after collection starts or the marked date.",
    );
  return d;
}
export function highestPriority(l, now = new Date()) {
  const marked = new Date(l.date + "T00:00:00"),
    today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = (marked - today) / 86400000;
  const shelf = l.manufactureDate
    ? (marked - new Date(l.manufactureDate + "T00:00:00")) / 86400000
    : Infinity;
  const { open, close } = collectionHours(l),
    day = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
  const opens = new Date(day + "T" + open),
    closes = new Date(day + "T" + close);
  const closing =
    day >= l.start.slice(0, 10) &&
    day <= l.end.slice(0, 10) &&
    now >= opens &&
    closes > now &&
    closes - now < 3600000;
  return (
    deadline(l) > now.getTime() &&
    ((days >= 0 && days <= 1) || (shelf >= 0 && shelf <= 1) || closing)
  );
}
export function collectionOverlap(listings, now = new Date()) {
  const start = new Date(
    Math.max(
      now.getTime(),
      ...listings.map((l) => new Date(l.start).getTime()),
    ),
  );
  const end = Math.min(...listings.map(deadline));
  const open = listings
      .map((l) => collectionHours(l).open)
      .sort()
      .at(-1),
    close = listings.map((l) => collectionHours(l).close).sort()[0];
  if (open >= close) return false;
  const day = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const windowEnd = new Date(day);
  const [h, m] = close.split(":").map(Number);
  windowEnd.setHours(h, m, 0, 0);
  if (windowEnd <= start) day.setDate(day.getDate() + 1);
  const [oh, om] = open.split(":").map(Number);
  day.setHours(oh, om, 0, 0);
  return (
    Math.max(day.getTime(), start.getTime()) <
    Math.min(
      end,
      new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        h,
        m,
      ).getTime(),
    )
  );
}
