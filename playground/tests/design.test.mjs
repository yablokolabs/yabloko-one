import test from "node:test";
import assert from "node:assert/strict";
import { makeGraph, mermaid } from "../public/graph.js";
import { render } from "../public/render.js";
const brief =
  "a government wants to use AI in a secure way for its public to access govt services ";
const unnamed = {
  actor: "a government",
  system: "use AI in a secure way for its public",
  features: [],
};
const edges = (g) => g.edges.map((e) => e.from + ">" + e.to);
test("a broad public service request separates trusted service access and AI guidance", () => {
  for (const text of [
    brief,
    "Residents need secure access to council services using an AI assistant.",
    "Use generative AI to help citizens access public services.",
  ]) {
    const g = makeGraph(unnamed, text);
    assert.match(g.title, /public|government/i);
    assert.doesNotMatch(
      g.nodes.find((n) => n.id === "user").title,
      /government/i
    );
    for (const pair of [
      "web>guard",
      "guard>ai",
      "ai>content",
      "web>app",
      "app>identity",
      "app>services",
      "services>audit",
      "web>review",
    ])
      assert.ok(edges(g).includes(pair), pair);
    assert.equal(g.edges.filter((e) => e.from === "ai").length, 1);
    assert.doesNotMatch(mermaid(g), /ai -->.*services/);
    assert.match(render(g), /AI assistant/);
    assert.ok(g.reference);
  }
});
test("public guidance with no account access does not imply personal services", () => {
  const g = makeGraph(
    unnamed,
    "The city wants an AI chatbot for public information only. No login or access to personal records."
  );
  assert.ok(edges(g).includes("ai>content"));
  assert.ok(
    !g.nodes.some(
      (n) => n.id === "identity" || n.id === "services" || n.id === "db"
    )
  );
});
test("an explicit product and mobile channel survive enrichment", () => {
  const g = makeGraph(
    {
      actor: "Residents",
      system: "Town Link",
      features: ["mobile", "files", "notifications"],
    },
    "Residents use Town Link to access municipal services with AI via a mobile app. Accept uploads and email notifications."
  );
  assert.equal(g.title, "Town Link");
  for (const id of ["mobile", "files", "notify", "ai", "identity"])
    assert.ok(
      g.nodes.some((n) => n.id === id),
      id
    );
});
test("can switch to information only, and opt out of AI in the original request", () => {
  const g = makeGraph(unnamed, brief, { personal: false });
  assert.ok(edges(g).includes("ai>content"));
  assert.ok(!edges(g).includes("app>services"));
  const ordinary = makeGraph(
    { actor: "Readers", system: "Catalogue", features: ["web"] },
    "Readers use Catalogue, a government website without AI."
  );
  assert.ok(!ordinary.nodes.some((n) => n.id === "ai"));
});
test("other secure AI assistants do not acquire government labels", () => {
  const g = makeGraph(
    { actor: "Customers", system: "Help Bot", features: [] },
    "Customers use Help Bot, a secure AI support assistant for account management."
  );
  assert.ok(edges(g).includes("ai>content"));
  assert.ok(edges(g).includes("app>identity"));
  assert.doesNotMatch(mermaid(g), /Agency|government/i);
});
