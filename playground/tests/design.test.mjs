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

const sparse = { actor: "Users", system: "Untitled project", features: [] };
test("short and open-ended bank briefs suggest account access, without assuming transfers or AI", () => {
  for (const brief of [
    "a bank",
    "Design an online banking system",
    "A credit union needs digital services",
    "Customers need to check account balances.",
  ]) {
    const g = makeGraph(sparse, brief);
    assert.match(mermaid(g), /Core banking/, brief);
    assert.match(mermaid(g), /Read only/);
    assert.match(mermaid(g), /Customers/);
    for (const edge of [
      "web>app",
      "app>identity",
      "app>services",
      "services>core",
      "services>audit",
    ])
      assert.ok(edges(g).includes(edge), edge);
    assert.doesNotMatch(
      mermaid(g),
      /AI assistant|Payment service|Agency services/
    );
    assert.match(render(g), /Account service/);
  }
});
test("bank AI requests use a separate guidance path, even when the feature list is empty", () => {
  for (const brief of [
    "a bank wants to use AI in a secure way for its customers",
    "AI-powered online banking",
    "Customers need a chatbot for secure banking services.",
    "Build a secure GenAI assistant for a bank.",
  ]) {
    const g = makeGraph(sparse, brief);
    assert.match(g.title, /bank/i);
    assert.match(mermaid(g), /Core banking/);
    assert.ok(edges(g).includes("web>review"));
    assert.deepEqual(
      edges(g).filter((e) => e.startsWith("ai>")),
      ["ai>content"]
    );
    assert.ok(edges(g).includes("guard>ai"));
    assert.ok(!g.edges.some((e) => e.from === "content"));
    assert.doesNotMatch(mermaid(g), /Payment service|Agency services/);
  }
});
test("money movement requires confirmation and risk checks before posting", () => {
  for (const brief of [
    "Customers need to check account balances and transfer money.",
    "Build a banking system for bill payments.",
    "Let users send money from their bank accounts.",
  ]) {
    const g = makeGraph(sparse, brief);
    for (const edge of [
      "services>confirm",
      "confirm>risk",
      "risk>payments",
      "payments>core",
    ])
      assert.ok(edges(g).includes(edge), edge);
    assert.match(mermaid(g), /payee/i);
    assert.match(mermaid(g), /amount/i);
    assert.match(mermaid(g), /Payment service/);
    assert.doesNotMatch(mermaid(g), /AI assistant/);
    assert.equal(
      new Set(g.nodes.map((n) => n.x + "," + n.y)).size,
      g.nodes.length
    );
  }
});
test("mobile banking preserves the name, scope, notifications and requested channel", () => {
  const g = makeGraph(
    {
      actor: "Members",
      system: "Cedar",
      features: ["mobile", "notifications"],
    },
    "Members use Cedar to check bank balances and transfer funds via mobile. Send alerts."
  );
  assert.equal(g.title, "Cedar");
  assert.ok(edges(g).includes("mobile>app"));
  assert.ok(edges(g).includes("payments>notify"));
  assert.doesNotMatch(mermaid(g), /Banking portal|AI assistant/);
  assert.match(mermaid(g), /Members/);
});
test("guidance-only banking can omit account access even without AI", () => {
  for (const brief of [
    "A bank chatbot for FAQs only. No login or payments.",
    "Bank website for public information only.",
    "A bank wants AI for customers without account access.",
  ]) {
    const g = makeGraph(sparse, brief);
    assert.match(mermaid(g), /Bank guidance/);
    assert.doesNotMatch(
      mermaid(g),
      /Account service|Payment service|Identity provider|Core banking/
    );
  }
});
test("viewing history and excluding transfers never adds payment authority", () => {
  for (const brief of [
    "Read-only mobile banking to view payment history.",
    "A banking app to check balances without AI or money transfers.",
    "Banking for customers. No transfers. No AI.",
    "Customers check their bank account. Payments are not required.",
  ]) {
    const g = makeGraph(sparse, brief);
    assert.match(mermaid(g), /Core banking/);
    assert.doesNotMatch(mermaid(g), /Payment service|AI assistant/);
  }
});
test("other customer service requests can use AI guidance without banking labels", () => {
  const g = makeGraph(
    sparse,
    "A telco wants to use AI securely for its customers."
  );
  assert.match(mermaid(g), /AI assistant/);
  assert.doesNotMatch(mermaid(g), /Bank|Agency/);
});
test("unrelated banks and explicitly simple tools do not acquire financial services", () => {
  for (const brief of [
    "A food bank for families.",
    "Map the river bank.",
    "A question bank for students",
    "A blood bank website.",
    "A calculator without storage.",
    "A power bank rental kiosk.",
    "Train a model for a bank.",
  ]) {
    assert.doesNotMatch(
      mermaid(makeGraph(sparse, brief)),
      /Account service|Payment service|Core banking/,
      brief
    );
  }
});

test("information about transfers and personal history do not instruct the bank to move funds", () => {
  for (const brief of [
    "A bank chatbot to answer questions about transfers.",
    "Banking app for viewing past transfers and payments.",
    "A bank for tracking previous transfers.",
    "A bank to check transfer status and account balances.",
  ]) {
    assert.doesNotMatch(
      mermaid(makeGraph(sparse, brief)),
      /Payment service/,
      brief
    );
  }
});
test("a banking API and an employee brief keep their intended channel and audience", () => {
  const g = makeGraph(
    sparse,
    "Design a banking API for partners to check balances."
  );
  assert.ok(edges(g).includes("api>app"));
  assert.doesNotMatch(mermaid(g), /Banking portal/);
  const staff = makeGraph(
    sparse,
    "An internal bank portal for employees to use AI securely."
  );
  assert.match(mermaid(staff), /Bank staff/);
  assert.match(mermaid(staff), /Staff portal/);
});

test("negative constraints preserve the banking subject and do not grant transfer authority", () => {
  for (const brief of [
    "No AI for this banking app",
    "A bank app. Transfers are not allowed.",
    "A bank app. Money transfers are forbidden.",
    "A bank app. Transfers are disabled.",
    "A bank app. Customers cannot transfer funds.",
    "Bank customers want to check the status of transfers.",
    "Bank customers need a list of money transfers.",
    "A bank wants customers to view their transfer history.",
    "A bank for tracking the status of online payments.",
  ]) {
    const g = makeGraph(sparse, brief);
    assert.match(mermaid(g), /Account service/, brief);
    assert.doesNotMatch(mermaid(g), /Payment service|AI assistant/, brief);
  }
});
