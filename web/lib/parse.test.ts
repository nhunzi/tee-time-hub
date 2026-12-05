import { test } from "node:test";
import assert from "node:assert/strict";
import { parseQuery } from "./parse.ts";

const today = "2026-12-05"; // a Saturday

test("the example from the brief", () => {
  assert.deepEqual(parseQuery("cheap but nice, 3 of us, after 4 Saturday", today), {
    date: "2026-12-05",
    window: "twilight",
    players: 3,
    sort: "recommended",
  });
});

test("price, holes and weekday", () => {
  const p = parseQuery("under $60 for 9 holes tuesday morning", today);
  assert.equal(p.maxPrice, 60);
  assert.equal(p.holes, 9);
  assert.equal(p.date, "2026-12-08");
  assert.equal(p.window, "morning");
});

test("foursome tomorrow afternoon within 30 minutes, cheapest", () => {
  const p = parseQuery("foursome tomorrow afternoon within 30 minutes, cheapest", today);
  assert.equal(p.players, 4);
  assert.equal(p.date, "2026-12-06");
  assert.equal(p.window, "afternoon");
  assert.equal(p.maxDrive, 30);
  assert.equal(p.sort, "price");
});

test("starting point by name", () => {
  const p = parseQuery("near scottsdale at 1pm", today, [{ key: "scottsdale", label: "Scottsdale", lat: 0, lng: 0 }]);
  assert.equal(p.origin, "scottsdale");
  assert.equal(p.window, "afternoon");
});

test("after 2 with no am/pm means afternoon", () => {
  assert.equal(parseQuery("after 2 sunday", today).window, "afternoon");
  assert.equal(parseQuery("after 2 sunday", today).date, "2026-12-06");
});
