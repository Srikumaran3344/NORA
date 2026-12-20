const escape = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const common = {
  condition: [
    "Good condition",
    "New and unused",
    "Minor cosmetic damage",
    "Check condition at collection",
  ],
  packaging: [
    "Factory sealed",
    "Individually sealed",
    "Original packaging",
    "Boxed and labelled",
    "Tamper-evident seal",
  ],
  handling: [
    "Ambient; keep dry",
    "Keep upright",
    "Handle with care",
    "Protect from sunlight",
    "Do not stack",
  ],
  allergens: [
    "Contains wheat",
    "Contains milk",
    "Contains nuts",
    "Contains soy",
    "See product label",
    "Allergen information unknown",
  ],
  reason: [
    "No longer needed",
    "Unable to arrange collection",
    "Receiving capacity changed",
    "Damaged packaging",
    "Incorrect quantity",
    "Distributed to the community",
    "Evidence reviewed; no fault found",
    "Verified against handover records",
  ],
  note: [
    "Damaged packaging at handover",
    "Pickup point inaccessible",
    "Delivery delayed",
    "Quantity differs from listing",
    "Recipient unavailable",
  ],
  notes: [
    "Check individual product labels",
    "Packed in labelled cartons",
    "Contact staff at collection",
    "Suitable for community distribution",
  ],
  eta: [
    "Within 30 minutes",
    "Within 1 hour",
    "Delayed by 15 minutes",
    "Delayed by 30 minutes",
  ],
  location: [
    "Front collection desk",
    "Loading bay",
    "Customer service counter",
    "Community reception",
  ],
  name: [
    "Breakfast supplies",
    "Pantry staples",
    "Everyday care kits",
    "Household essentials",
  ],
  item: [
    "Breakfast supplies",
    "Pantry staples",
    "Toiletries",
    "Household essentials",
  ],
  tagline: [
    "Useful goods, shared locally.",
    "Every delivery makes a difference.",
  ],
  username: [],
};
export function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const old = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      prev = old;
    }
  }
  return row[b.length];
}
export function rankedAnswers(name, query, history = {}) {
  const q = query.toLowerCase().trim();
  const values = [
    ...new Set([...(common[name] || []), ...Object.keys(history)]),
  ];
  const score = (v) => {
    const x = v.toLowerCase();
    if (!q) return 0;
    if (x === q) return 100;
    if (x.startsWith(q)) return 80;
    if (x.includes(q)) return 60;
    return 30 - distance(q, x.slice(0, Math.max(q.length, 1)));
  };
  return values
    .sort(
      (a, b) =>
        score(b) - score(a) ||
        (history[b] || 0) - (history[a] || 0) ||
        values.indexOf(a) - values.indexOf(b),
    )
    .slice(0, 6);
}
export function suggestedField(label, name, value = "", extra = "") {
  return `<div class="suggest-field" data-suggest="${escape(name)}"><label>${label}<span class="suggest-input"><input name="${name}" type="text" value="${escape(value)}" ${extra} autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-label="${escape(label)}"><button type="button" class="suggest-toggle" aria-label="Show suggestions for ${escape(label)}">⌄</button></span></label><div class="suggest-list" role="listbox" aria-label="${escape(label)} suggestions" hidden></div><small class="suggest-hint">Choose a suggestion, or Other to keep your own wording.</small></div>`;
}
export function bindSuggestions(container, s, owner) {
  container.querySelectorAll("[data-suggest]").forEach((box, index) => {
    const input = box.querySelector("input"),
      list = box.querySelector(".suggest-list"),
      toggle = box.querySelector(".suggest-toggle"),
      name = box.dataset.suggest;
    list.id = "suggest-" + index;
    input.setAttribute("aria-controls", list.id);
    let active = -1;
    const close = () => {
      list.hidden = true;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      active = -1;
    };
    const choose = (value, custom = false) => {
      if (custom) {
        input.value = "";
        input.placeholder = "type here";
      } else input.value = value;
      close();
      input.focus();
      close();
    };
    const show = () => {
      const answers = rankedAnswers(
        name,
        input.value,
        s.suggestions?.[owner]?.[name] || {},
      );
      list.innerHTML =
        answers
          .map(
            (v, i) =>
              `<button type="button" role="option" id="${list.id}-${i}" data-value="${escape(v)}">${escape(v)}</button>`,
          )
          .join("") +
        '<button type="button" role="option" data-other>Other</button>';
      list.hidden = false;
      input.setAttribute("aria-expanded", "true");
      active = -1;
      list
        .querySelectorAll("button")
        .forEach((b) =>
          b.addEventListener("click", () =>
            choose(b.dataset.value, b.hasAttribute("data-other")),
          ),
        );
    };
    input.addEventListener("input", show);
    input.addEventListener("focus", show);
    toggle.addEventListener("click", () => (list.hidden ? show() : close()));
    input.addEventListener("keydown", (e) => {
      const opts = [...list.querySelectorAll("button")];
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (["ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        if (list.hidden) show();
        const choices = [...list.querySelectorAll("button")];
        active =
          (active + (e.key === "ArrowDown" ? 1 : -1) + choices.length) %
          choices.length;
        choices.forEach((b, i) =>
          b.setAttribute("aria-selected", String(i === active)),
        );
        if (choices[active].id)
          input.setAttribute("aria-activedescendant", choices[active].id);
      } else if (e.key === "Enter" && !list.hidden && active >= 0) {
        e.preventDefault();
        const option = opts[active];
        choose(option.dataset.value, option.hasAttribute("data-other"));
      }
    });
    box.addEventListener("focusout", (e) => {
      if (!box.contains(e.relatedTarget))
        setTimeout(() => {
          if (!box.contains(document.activeElement)) close();
        }, 200);
    });
  });
}
export function rememberAnswers(container, s, owner) {
  s.suggestions[owner] ??= {};
  container.querySelectorAll("[data-suggest]").forEach((box) => {
    const name = box.dataset.suggest,
      value = box.querySelector("input").value.trim();
    if (!value) return;
    s.suggestions[owner][name] ??= {};
    s.suggestions[owner][name][value] =
      (s.suggestions[owner][name][value] || 0) + 1;
  });
}
