import test from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  act,
  principal,
  highestPriority,
  earliestFirst,
  collectionOverlap,
  validateCollection,
  communityImpact,
} from "./core.js";
test("priority flags final collection closing and tomorrow dates without flagging expired goods", () => {
  const l = {
    start: "2030-06-01T09:00",
    end: "2030-06-05T18:00",
    date: "2030-06-10",
    dailyOpen: "09:00",
    dailyClose: "18:00",
  };
  assert.equal(highestPriority(l, new Date("2030-06-02T17:30")), false);
  assert.equal(highestPriority(l, new Date("2030-06-02T18:30")), false);
  assert.equal(highestPriority(l, new Date("2030-06-02T08:30")), false);
  assert.equal(
    highestPriority({ ...l, date: "2030-06-03" }, new Date("2030-06-02T10:00")),
    true,
  );
  assert.equal(highestPriority(l, new Date("2030-06-11T10:00")), false);
});
test("grouping requires overlapping daily hours within the common date range", () => {
  const a = {
    start: "2030-06-01T09:00",
    end: "2030-06-05T12:00",
    date: "2030-06-10",
  };
  const b = { ...a, start: "2030-06-01T13:00", end: "2030-06-05T18:00" };
  assert.equal(collectionOverlap([a, b], new Date("2030-06-02T10:00")), false);
  assert.equal(
    collectionOverlap(
      [a, { ...b, start: "2030-06-01T11:00" }],
      new Date("2030-06-02T10:00"),
    ),
    true,
  );
  assert.equal(collectionOverlap([a], new Date("2030-06-05T13:00")), false);
});
test("listing schedule validates dates and rejects overnight or reversed daily hours", () => {
  const d = {
    collectionStart: "2099-01-01",
    collectionEnd: "2099-01-03",
    dailyOpen: "09:00",
    dailyClose: "18:00",
    date: "2099-01-04",
  };
  assert.equal(validateCollection({ ...d }).end, "2099-01-03T18:00");
  assert.throws(() => validateCollection({ ...d, dailyOpen: "19:00" }));
  assert.throws(() =>
    validateCollection({ ...d, collectionEnd: "2099-01-05" }),
  );
});
test("used inventory needs no reason while disposal still does; all chart units aggregate", () => {
  const s = seed();
  s.role = "Recipient";
  s.inventory = [
    {
      id: "a",
      recipientId: principal(s),
      unit: "packs",
      received: 10,
      quantity: 10,
      used: 0,
      disposed: 0,
      discardIntent: true,
    },
    { id: "b", unit: "boxes", received: 5, used: 2, discardIntent: false },
  ];
  act(s, "adjust", { id: "a", kind: "used", quantity: 3 });
  assert.equal(s.inventory[0].used, 3);
  assert.throws(() =>
    act(s, "adjust", { id: "a", kind: "disposed", quantity: 1 }),
  );
  const impact = communityImpact(s);
  assert.equal(impact.accepted, 15);
  assert.equal(impact.used, 5);
  assert.equal(impact.estimated, 3);
});

test("sourdough example flags tomorrow best-before before collection closes", () => {
  const l = {
    start: "2026-12-20T09:00",
    end: "2026-12-21T17:00",
    date: "2026-12-22",
  };
  assert.equal(highestPriority(l, new Date("2026-12-20T10:00")), false);
  assert.equal(highestPriority(l, new Date("2026-12-21T10:00")), true);
  assert.equal(highestPriority(l, new Date("2026-12-21T17:00")), false);
});

test("daily shop closure does not flag a lower-priority listing that reopens tomorrow", () => {
  const bread = {
    id: "bread",
    start: "2026-12-20T09:00",
    end: "2026-12-21T17:00",
    date: "2026-12-22",
  };
  const pantry = {
    id: "pantry",
    start: "2026-12-20T09:00",
    end: "2026-12-23T19:00",
    date: "2027-01-10",
  };
  const now = new Date("2026-12-20T18:30");
  assert.equal(highestPriority(pantry, now), false);
  assert.ok(earliestFirst(bread, pantry, now) < 0);
  assert.equal(highestPriority(bread, new Date("2026-12-21T16:30")), true);
  assert.equal(highestPriority(pantry, new Date("2026-12-23T18:30")), true);
});
test("red flagged goods sort before nonurgent goods", () => {
  const now = new Date("2030-06-01T10:00");
  const urgent = {
    id: "urgent",
    start: "2030-06-01T09:00",
    end: "2030-06-02T18:00",
    date: "2030-06-02",
  };
  const ordinary = {
    id: "ordinary",
    start: "2030-06-01T09:00",
    end: "2030-06-01T18:00",
    date: "2030-06-20",
  };
  assert.ok(earliestFirst(urgent, ordinary, now) < 0);
});
