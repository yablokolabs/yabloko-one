import { serviceDesign } from "./reference.js";
import { includedClauses } from "./generate.js";
export const W = 218,
  H = 78;
export const palette = {
  shield: ["Access control", "Policy", "#2d58c7", "#e5edff"],
  key: ["Authentication", "Identity", "#863dc4", "#f4e9ff"],
  sparkle: ["AI assistant", "AI service", "#7342d7", "#efe8ff"],
  user: ["Users", "Person", "#7850d9", "#efe9ff"],
  web: ["Web app", "Frontend", "#2369e9", "#e6efff"],
  mobile: ["Mobile app", "Frontend", "#0a98a0", "#dcf8f6"],
  api: ["Public API", "Interface", "#1470ca", "#e5f3ff"],
  app: ["Backend API", "Application service", "#415ede", "#e4eaff"],
  db: ["Database", "Data store", "#12835d", "#dcf7e9"],
  files: ["File storage", "Object storage", "#d08017", "#fff1d9"],
  partner: ["Partner API", "External system", "#8052cf", "#f1e8ff"],
  notify: ["Email service", "Notifications", "#cf691a", "#ffeddb"],
  review: ["Reviewer", "Approver", "#c35196", "#fce3f4"],
  queue: ["Message queue", "Job buffer", "#bd7721", "#fff0d3"],
  worker: ["Worker", "Background jobs", "#077d9b", "#dcf6ff"],
};
export function makeGraph(plan, brief, overrides) {
  const design = serviceDesign(plan, brief, overrides);
  if (design) return design;
  brief = includedClauses(brief).join(" ");
  const nodes = [],
    edges = [],
    has = (f) => plan.features.includes(f);
  const add = (id, row, title, sub, icon = id) => {
    const defaults = palette[icon];
    nodes.push({
      id,
      title: title || defaults[0],
      sub: sub || defaults[1],
      icon,
      row,
    });
  };
  const link = (from, to, label) => edges.push({ from, to, label });
  const clients = ["web", "mobile", "api"].filter(has);
  add("user", 0, plan.actor, "End user");
  for (const id of clients) {
    add(id, 1);
    link("user", id, id === "api" ? "Requests" : "Uses");
    link(id, "app", "HTTPS");
  }
  const level = clients.length ? 2 : 1;
  add("app", level);
  if (!clients.length) link("user", "app", "Submits");
  if (has("review")) {
    add("review", level - 1);
    link("review", "app", "Approves");
  }
  if (has("database")) {
    const db = brief.match(
      /\b(PostgreSQL|MySQL|MongoDB|SQLite|DynamoDB|Redis|Supabase)\b/i
    )?.[0];
    add(
      "db",
      level + 1,
      db || "Database",
      db ? "Database" : "Persistent storage"
    );
    link(
      "app",
      "db",
      db && /mongo|dynamo|redis/i.test(db) ? "Read / write" : "SQL"
    );
  }
  if (has("files")) {
    add("files", level + 1);
    link("app", "files", "HTTPS");
  }
  let source = "app",
    depth = level + 1;
  if (has("queue")) {
    add("queue", depth);
    add("worker", depth + 1);
    link("app", "queue", "Publish");
    link("queue", "worker", "Consume");
    source = "worker";
    depth += 2;
  }
  if (has("partner")) {
    const payment = /\b(payment|payments|Stripe|PayPal|checkout)\b/i.test(
      brief
    );
    const title = brief.match(
      /\b(Stripe|PayPal|Salesforce|Shopify|HubSpot|Twilio)\b/i
    )?.[0];
    add(
      "partner",
      depth,
      title || (payment ? "Payments" : null),
      payment ? "Payment gateway" : "External system"
    );
    link(source, "partner", "REST API");
  }
  if (has("notifications")) {
    const sms = /\bSMS\b/i.test(brief),
      push = /\bpush\b/i.test(brief);
    add(
      "notify",
      depth,
      sms ? "SMS service" : push ? "Push service" : "Email service"
    );
    link(source, "notify", sms || push ? "HTTPS" : "SMTP");
  }
  // Distribute clients across the width of the system. Keep each row centred.
  for (const row of new Set(nodes.map((n) => n.row))) {
    const group = nodes.filter((n) => n.row === row);
    group.forEach((node, i) => {
      node.x = (i - (group.length - 1) / 2) * (group.length === 2 ? 374 : 288);
      node.y = row * 154;
    });
  }
  return { title: plan.system, nodes, edges };
}
export function removeNode(graph, id) {
  graph.nodes = graph.nodes.filter((n) => n.id !== id);
  graph.edges = graph.edges.filter((e) => e.from !== id && e.to !== id);
}
export function addNode(graph, data, parent) {
  const ids = new Set(graph.nodes.map((n) => n.id));
  let index = 1;
  while (ids.has("custom" + index)) index++;
  const n = { id: "custom" + index, ...data, x: 0, y: 0 };
  const p = graph.nodes.find((n) => n.id === parent);
  if (p) {
    n.x = p.x;
    n.y = p.y + 154;
    while (
      graph.nodes.some(
        (m) => Math.abs(m.x - n.x) < W + 30 && Math.abs(m.y - n.y) < H + 28
      )
    )
      n.x += 262;
    graph.edges.push({ from: parent, to: n.id, label: "Connects" });
  }
  graph.nodes.push(n);
}
function safe(s) {
  return (
    s
      .replace(/[^\p{L}\p{N} .,'_/-]/gu, " ")
      .replace(/\s+/g, " ")
      .trim() || "Item"
  );
}
export function mermaid(g) {
  return [
    "flowchart TD",
    ...g.nodes.map(
      (n) => "  " + n.id + '["' + safe(n.title) + "<br/>" + safe(n.sub) + '"]'
    ),
    ...g.edges.map(
      (e) => "  " + e.from + " -->|" + safe(e.label) + "| " + e.to
    ),
  ].join("\n");
}
