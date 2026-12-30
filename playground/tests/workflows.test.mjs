import assert from "node:assert/strict";
import test from "node:test";
import { makeGraph, mermaid, W, H } from "../public/graph.js";
import { standalone } from "../public/render.js";

const empty = { actor: "Users", system: "Untitled project", features: [] };
const draw = (brief, plan = empty) => makeGraph(plan, brief);
const hasLink = (g, from, to) =>
  g.edges.some((e) => e.from === from && e.to === to);
function usable(g) {
  const reachable = new Set(["user"]);
  for (const _ of g.nodes)
    for (const e of g.edges) {
      if (reachable.has(e.from)) reachable.add(e.to);
    }
  for (const [i, n] of g.nodes.entries()) {
    assert.ok(reachable.has(n.id), g.title + " disconnected " + n.id);
    for (const m of g.nodes.slice(i + 1))
      assert.ok(
        Math.abs(n.x - m.x) >= W || Math.abs(n.y - m.y) >= H,
        g.title + " overlaps " + n.id + " and " + m.id
      );
  }
  assert.doesNotMatch(standalone(g), /undefined|NaN|Untitled project/);
}

test("healthcare adopting AI starts with reviewed staff guidance and no private record integration", () => {
  for (const plan of [
    empty,
    { actor: "healthcare", system: "AI", features: [] },
  ]) {
    const g = draw("healthcare adopting AI", plan);
    const text = mermaid(g);
    assert.match(g.title, /healthcare/i);
    assert.match(text, /Care team|Health staff/i);
    assert.match(text, /guidelines|care policies/i);
    assert.match(text, /Human review/);
    assert.match(text, /Quality|Monitoring/);
    assert.match(text, /Audit log/);
    assert.match(text, /Identity provider/);
    assert.doesNotMatch(
      text,
      /patient records|EHR|diagnos|payments|agency services|core banking/i
    );
    assert.ok(hasLink(g, "ai", "review"));
    assert.ok(hasLink(g, "ai", "content"));
    usable(g);
  }
});

test("adoption works with arbitrary industries and different word orders", () => {
  for (const domain of [
    "glassblowing",
    "cold chain logistics",
    "precision ceramics",
    "agriculture",
    "aviation",
    "insurance",
    "forestry",
    "construction",
    "energy",
    "education",
    "HR",
    "healthcare",
    "retail",
    "manufacturing",
    "ship repair",
    "norbium cooperatives",
  ]) {
    for (const brief of [
      domain + " adopting AI",
      "AI for " + domain,
      "GenAI in " + domain,
      domain + " wants to use artificial intelligence",
      "Adopt AI in " + domain,
    ]) {
      const g = draw(brief);
      assert.match(mermaid(g), /AI assistant/, brief);
      assert.match(mermaid(g), /Human review/, brief);
      assert.doesNotMatch(mermaid(g), /Core banking|Agency services/);
      assert.ok(
        g.title.toLowerCase().includes(domain.toLowerCase()),
        brief + " -> " + g.title
      );
      usable(g);
    }
  }
});

test("work determines the architecture across sectors", () => {
  for (const [brief, expected] of [
    ["A retailer adopting AI for demand forecasting", /Forecast|Prediction/],
    [
      "Manufacturing uses ML to detect faults",
      /Detection|Prediction|Risk model/,
    ],
    ["Airlines adopting AI for predictive maintenance", /Forecast|Prediction/],
    ["Insurance wants AI to extract invoice data", /Document extraction/],
    [
      "A textile company wants to train a model for quality checks",
      /Model training/,
    ],
    [
      "A factory wants to use an AI image classifier",
      /Classification|Prediction/,
    ],
  ]) {
    const g = draw(brief);
    assert.match(mermaid(g), expected, brief);
    assert.doesNotMatch(mermaid(g), /AI assistant|Answer questions/);
    assert.match(mermaid(g), /Human review/);
    usable(g);
  }
});

test("workflows retain named tools, requested channels and integrations", () => {
  const g = draw(
    "Engineers use Atlas to forecast supply with AI via mobile, web and API. Include a database, file uploads, a queue, a partner API and alerts.",
    { actor: "Engineers", system: "Atlas", features: [] }
  );
  assert.equal(g.title, "Atlas");
  assert.match(mermaid(g), /Engineers/);
  for (const id of [
    "mobile",
    "web",
    "api",
    "db",
    "files",
    "queue",
    "partner",
    "notify",
  ])
    assert.ok(
      g.nodes.some((n) => n.id === id),
      id
    );
  usable(g);
});
test("private access is a separate user action even for read-only records", () => {
  const g = draw(
    "Hospital staff use AI for guidance. Staff need read-only access to patient records via a mobile app and API."
  );
  assert.ok(hasLink(g, "app", "identity"));
  assert.ok(hasLink(g, "services", "db"));
  assert.equal(
    g.edges.find((e) => e.from === "services" && e.to === "db").label,
    "Read only"
  );
  assert.doesNotMatch(mermaid(g), /Read \/ write/);
  assert.ok(
    g.nodes.some((n) => n.id === "api") &&
      g.nodes.some((n) => n.id === "mobile")
  );
  const downstream = new Set(["ai"]);
  for (const _ of g.nodes)
    for (const e of g.edges) if (downstream.has(e.from)) downstream.add(e.to);
  assert.ok(downstream.has("content"));
  for (const id of ["db", "services", "app", "identity"])
    assert.ok(!downstream.has(id), id);
  usable(g);
});
test("explicit public and negative instructions constrain the draft", () => {
  const publicGraph = draw(
    "Healthcare AI chatbot for public information only. No login, no access to patient records."
  );
  assert.match(mermaid(publicGraph), /AI assistant/);
  assert.doesNotMatch(
    mermaid(publicGraph),
    /Identity provider|Private data|Account service/
  );
  for (const brief of [
    "Healthcare without AI",
    "A library. AI is out of scope.",
    "No AI for a textile business",
    "We do not want machine learning in farming.",
  ]) {
    const text = mermaid(draw(brief));
    assert.doesNotMatch(
      text,
      /AI assistant|AI gateway|Prediction model|Model training/,
      brief
    );
  }
});

test("a bare sector can start a request workflow without inventing AI or storage", () => {
  for (const domain of [
    "healthcare",
    "courier network",
    "yard care",
    "orchid growers",
    "steelworks",
  ]) {
    const g = draw(domain);
    assert.match(mermaid(g), /Request|Intake/, domain);
    assert.match(mermaid(g), /Review|review/, domain);
    assert.doesNotMatch(mermaid(g), /AI assistant|Database|Payment service/);
    usable(g);
  }
  assert.equal(draw("A simple calculator without storage.").nodes.length, 2);
});

test("intent survives conversational sector wording and long-term goals", () => {
  for (const [brief, sector] of [
    ["healthcare adopting AI for the future", "Healthcare"],
    ["AI-enabled healthcare", "Healthcare"],
    ["AI-powered HR", "HR"],
    ["I want to adopt AI for packaging", "Packaging"],
    ["AI in healthcare for hospital staff", "Healthcare"],
    ["We are a pharma company wanting to implement AI", "Pharma company"],
  ]) {
    const g = draw(brief);
    assert.equal(g.title, sector + " AI", brief);
    assert.match(mermaid(g), /AI assistant/);
  }
});
test("negative instructions after a technology and explicit data limits take precedence", () => {
  for (const brief of [
    "AI is prohibited in healthcare",
    "AI is not allowed in manufacturing",
    "Machine learning is disabled for the retail industry",
  ]) {
    assert.doesNotMatch(mermaid(draw(brief)), /AI assistant|AI gateway/, brief);
  }
  const g = draw("Use AI to summarize read-only patient records");
  assert.ok(hasLink(g, "app", "identity"));
  assert.equal(g.edges.find((e) => e.to === "db")?.label, "Read only");
  assert.doesNotMatch(mermaid(g), /Store|Read \/ write/);
  assert.doesNotMatch(
    mermaid(draw("Health care adopting AI without storing any data")),
    /Audit log|Database/
  );
});
test("data processing steps precede model evaluation, and staff check results", () => {
  for (const brief of [
    "A steel company adopting AI to analyze sensor data",
    "Insurance AI to extract invoices",
    "AI model training in textiles",
  ]) {
    const g = draw(brief);
    assert.ok(hasLink(g, "app", "content"), brief);
    assert.ok(hasLink(g, "content", "ai"), brief);
    assert.ok(hasLink(g, "ai", "review"), brief);
    assert.ok(hasLink(g, "review", "result"), brief);
  }
});

test("switching a sector to guidance or personal access keeps the topic and separates private records", () => {
  const plan = {
    actor: "Public information only",
    system: "Untitled project",
    features: [],
  };
  const publicGraph = draw(
    "Healthcare adopting AI for public information only",
    plan
  );
  assert.match(publicGraph.title, /Healthcare/);
  assert.doesNotMatch(mermaid(publicGraph), /Public information only/);
  for (const workflow of [
    "assistant",
    "analysis",
    "documents",
    "public",
    "personal",
  ]) {
    const g = makeGraph(empty, "Healthcare adopting AI for patient records", {
      workflow,
      personal: workflow === "personal",
    });
    if (workflow === "personal") assert.ok(hasLink(g, "services", "db"));
    else assert.ok(!g.nodes.some((n) => n.id === "db"), workflow);
    assert.match(g.title, /Healthcare/);
  }
});
test("subject and task change analysis labels", () => {
  const examples = [
    ["Retail adopting AI to forecast demand", "Demand forecast"],
    [
      "Manufacturing adopting AI for predictive maintenance",
      "Equipment health",
    ],
    ["A telecom adopting AI to detect fraud", "Fraud detection"],
    ["Retail adopting AI for product recommendations", "Rank products"],
  ];
  for (const [brief, expected] of examples)
    assert.ok(mermaid(draw(brief)).includes(expected), brief);
});
