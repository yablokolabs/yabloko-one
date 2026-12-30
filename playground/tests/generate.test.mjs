import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { generate } from "../public/generate.js";

const endpoint =
  "https://yablokolabs-yabloko-fde.hf.space/gradio_api/call/generate";
const brief =
  "Studio managers use Studio Flow to approve design work. A web portal saves project details in a database. Users need to upload images and a manager must approve the design before launch.";
const plan = {
  actor: "Studio managers",
  system: "Studio Flow",
  features: ["web", "database", "files", "review"],
};

// Route only the remote origin to a local Gradio fixture. Exercise real fetch, SSE and abort.
async function serve(t, handle) {
  const server = createServer(handle);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  const request = fetch;
  t.mock.method(globalThis, "fetch", (url, init) => {
    assert.ok(url === endpoint || url === endpoint + "/job-1");
    assert.equal(init.credentials, "omit");
    return request(
      "http://127.0.0.1:" + server.address().port + new URL(url).pathname,
      init
    );
  });
}

test("submits only the brief and reads the completion after streamed heartbeats", async (t) => {
  const result = { ...plan, features: ["web", "review"] };
  await serve(t, async (req, res) => {
    if (req.method === "POST") {
      let body = "";
      for await (const data of req) body += data;
      assert.deepEqual(JSON.parse(body), { data: [brief] });
      return res.end('{"event_id":"job-1"}');
    }
    assert.equal(req.url, "/gradio_api/call/generate/job-1");
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.write("event: heartbeat\ndata: null\n\nevent: comp");
    setImmediate(() =>
      res.write("lete\r\ndata: " + JSON.stringify([result]) + "\r\n\r\n")
    );
  });
  assert.deepEqual(await generate(brief), { source: "model", plan: result });
});

test("queue failures clearly label the offline draft and preserve upload and approval", async (t) => {
  await serve(t, (_, res) => res.writeHead(503).end());
  const result = await generate(brief);
  assert.equal(result.source, "local");
  assert.ok(result.reason);
  assert.deepEqual(result.plan, plan);
});

test("local extraction respects exclusions and deferred requirements", async (t) => {
  await serve(t, (_, res) => res.writeHead(429).end());
  const result = await generate(
    "Operators use Gate Check to scan tickets with a mobile app. No browser or API. Save each record in a database but do not upload files. Email is out of scope. Add a queue next year."
  );
  assert.deepEqual(result.plan, {
    actor: "Operators",
    system: "Gate Check",
    features: ["mobile", "database"],
  });
});

test("rejects ungrounded labels, duplicate and unknown features and failed inference", async (t) => {
  const events = [
    "event: error\ndata: null",
    ...[
      { system: "Other" },
      { actor: "Guests" },
      { features: ["web", "web"] },
      { features: ["kernel"] },
      { extra: 1 },
    ].map(
      (edit) =>
        "event: complete\ndata: " + JSON.stringify([{ ...plan, ...edit }])
    ),
  ];
  await serve(t, (req, res) =>
    res.end(
      req.method === "POST" ? '{"event_id":"job-1"}' : events.shift() + "\n\n"
    )
  );
  const count = events.length;
  for (let i = 0; i < count; i++)
    assert.equal((await generate(brief)).source, "local");
  assert.equal(events.length, 0);
});

test("caller cancellation interrupts the response without producing a draft", async (t) => {
  const caller = new AbortController();
  await serve(t, (req, res) => {
    if (req.method === "POST") return res.end('{"event_id":"job-1"}');
    res.write("event: heartbeat\ndata: null\n\n");
    caller.abort();
  });
  await assert.rejects(generate(brief, caller.signal), { name: "AbortError" });
  await assert.rejects(generate(brief, caller.signal), { name: "AbortError" });
});

test("the shared 50-second deadline also applies while waiting for the model", async (t) => {
  const deadline = new AbortController();
  const timer = t.mock.method(AbortSignal, "timeout", () => deadline.signal);
  await serve(t, (req, res) => {
    if (req.method === "POST") return res.end('{"event_id":"job-1"}');
    deadline.abort(new DOMException("Timed out", "TimeoutError"));
  });
  const result = await generate(brief);
  assert.deepEqual(
    timer.mock.calls.map((c) => c.arguments),
    [[50000]]
  );
  assert.equal(result.source, "local");
  assert.match(result.reason, /time/i);
});

test("local extraction can separate an exclusion from a requested feature in one sentence", async (t) => {
  await serve(t, (_, res) => res.writeHead(503).end());
  const result = await generate(
    "Build Task Desk for Event teams. No browser or client API, just an iPhone app. Store orders in PostgreSQL and connect to Stripe. Email is not necessary."
  );
  assert.deepEqual(result.plan, {
    actor: "Event teams",
    system: "Task Desk",
    features: ["mobile", "database", "partner"],
  });
});

test("a quota alert explains why the draft is local", async (t) => {
  await serve(t, (req, res) =>
    res.end(
      req.method === "POST"
        ? '{"event_id":"job-1"}'
        : 'event: error\ndata: "ZeroGPU quota exceeded"\n\n'
    )
  );
  const result = await generate(brief);
  assert.equal(result.source, "local");
  assert.match(result.reason, /quota/i);
});

test("a short public sector brief never turns an infinitive into a project name", async (t) => {
  await serve(t, (_, res) => res.writeHead(429).end());
  const prompt =
    "A council wants to use AI to offer secure access to government services.";
  const result = await generate(prompt);
  assert.equal(result.plan.system, "Untitled project");
  const { makeGraph } = await import("../public/graph.js");
  assert.equal(
    makeGraph(result.plan, prompt).title,
    "Public service assistant"
  );
});

test("banking intent survives both an empty model plan and a quota failure", async (t) => {
  const prompt = "Customers use Cedar to access banking services with AI.";
  const empty = { actor: "Customers", system: "Cedar", features: [] };
  let quota = false;
  await serve(t, (req, res) =>
    res.end(
      req.method === "POST"
        ? '{"event_id":"job-1"}'
        : quota
        ? 'event: error\ndata: "ZeroGPU quota exceeded"\n\n'
        : "event: complete\ndata: " + JSON.stringify([empty]) + "\n\n"
    )
  );
  const { makeGraph, mermaid } = await import("../public/graph.js");
  for (const expected of ["model", "local"]) {
    const result = await generate(prompt);
    assert.equal(result.source, expected);
    const graph = makeGraph(result.plan, prompt);
    assert.equal(graph.title, "Cedar");
    assert.match(mermaid(graph), /Core banking/);
    assert.match(mermaid(graph), /AI assistant/);
    quota = true;
  }
});

test("payment requests and generic descriptions are not customer or product names", async (t) => {
  await serve(t, (_, res) => res.writeHead(503).end());
  const { makeGraph, mermaid } = await import("../public/graph.js");
  for (const brief of [
    "A bank for online payments",
    "Mobile banking app for payments",
    "Bank customers need an app to make payments",
    "A bank to handle payments and transfers",
  ]) {
    const { plan } = await generate(brief);
    const g = makeGraph(plan, brief);
    assert.equal(
      g.nodes.find((n) => n.id === "user").title,
      "Customers",
      brief
    );
    assert.match(g.title, /bank/i, brief);
    assert.match(mermaid(g), /Payment service/, brief);
  }
});

test("a successful empty plan and an unavailable model both give healthcare a reviewed workflow", async (t) => {
  const prompt = "healthcare adopting AI";
  let offline = false;
  await serve(t, (req, res) => {
    if (offline) return res.writeHead(503).end();
    res.end(
      req.method === "POST"
        ? '{"event_id":"job-1"}'
        : 'event: complete\ndata: [{"actor":"healthcare","system":"AI","features":[]}]\n\n'
    );
  });
  const { makeGraph, mermaid } = await import("../public/graph.js");
  for (const expected of ["model", "local"]) {
    const result = await generate(prompt);
    assert.equal(result.source, expected);
    const g = makeGraph(result.plan, prompt);
    assert.match(mermaid(g), /Human review/);
    assert.match(g.title, /Healthcare/);
    offline = true;
  }
});
