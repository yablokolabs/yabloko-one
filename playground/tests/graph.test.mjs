import test from "node:test";
import assert from "node:assert/strict";
import { makeGraph, mermaid, removeNode, addNode } from "../public/graph.js";
const all = [
  "web",
  "mobile",
  "api",
  "database",
  "files",
  "queue",
  "partner",
  "review",
  "notifications",
];
const get = (features) =>
  makeGraph(
    { system: "Trip maker", actor: "Travellers", features },
    "Book on Stripe"
  );
test("architecture retains all selected features and connects them without overlapping cards", () => {
  for (let mask = 0; mask < 512; mask++) {
    let features = all.filter((_, i) => mask & (1 << i));
    const { nodes, edges } = get(features);
    assert.equal(
      nodes.length,
      features.length + 2 + (features.includes("queue") ? 1 : 0)
    );
    const ids = nodes.map((n) => n.id);
    for (const [i, n] of nodes.entries()) {
      for (const m of nodes.slice(i + 1))
        assert.ok(Math.abs(n.x - m.x) >= 196 || Math.abs(n.y - m.y) >= 74);
      assert.ok(edges.some((e) => e.from === n.id || e.to === n.id));
    }
    for (const e of edges)
      assert.ok(ids.includes(e.from) && ids.includes(e.to) && e.label);
  }
});
test("node removal cleans up lines, new nodes get an explicit parent", () => {
  const g = get(["database"]);
  removeNode(g, "db");
  assert.doesNotMatch(mermaid(g), /db|atabase/);
  addNode(g, { title: "Redis", sub: "Cache", icon: "db" }, "app");
  assert.match(mermaid(g), /Redis/);
  assert.ok(
    g.edges.some((e) => e.from === "app" && e.to === g.nodes.at(-1).id)
  );
});
test("mermaid text cannot inject directives or alternate edges", () => {
  const g = get(["web"]);
  g.nodes[0].title = 'A"]\nclick bad href "X" %%{init:evil}%%';
  const text = mermaid(g);
  assert.doesNotMatch(text, /\nclick|%%|href "/);
  assert.equal(text.match(/-->/g).length, g.edges.length);
});
test("a vendor exclusion does not become a design choice", () => {
  const g = makeGraph(
    {
      actor: "Shoppers",
      system: "Store",
      features: ["database", "partner", "notifications"],
    },
    "No Redis, use PostgreSQL. No Stripe, use PayPal. No SMS, send by email."
  );
  const text = mermaid(g);
  assert.doesNotMatch(text, /Redis|Stripe|SMS/);
  assert.match(text, /PostgreSQL/);
  assert.match(text, /PayPal/);
  assert.match(text, /Email service/);
});
