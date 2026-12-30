import { icon } from "./icons.js";
import { generate } from "./generate.js";
import { workflowLabels } from "./workflows.js";
import { makeGraph, addNode, removeNode, mermaid, palette } from "./graph.js";
import { bounds, render, standalone } from "./render.js";

const $ = (s) => document.querySelector(s);
const brief = $("#brief"),
  map = $("#map"),
  canvas = $("#canvas"),
  modal = $("#modal");
const samples = [
  {
    title: "E-commerce platform",
    icon: "cart",
    system: "ShopFlow",
    actor: "Shoppers",
    features: ["web", "mobile", "database", "partner", "notifications"],
    text: "Shoppers use ShopFlow to browse products and place orders on the web and mobile apps. Store orders in PostgreSQL, process payments through Stripe, and send order confirmations by email.",
  },
  {
    title: "Appointment booking",
    icon: "calendar",
    system: "Clinic Desk",
    actor: "Patients",
    features: ["web", "database", "review", "notifications"],
    text: "Patients use Clinic Desk to book appointments through a web portal. Keep a database of visits. A receptionist must approve each request before sending an SMS confirmation.",
  },
  {
    title: "Public services with AI",
    icon: "shield",
    system: "Public service assistant",
    actor: "Residents",
    features: [],
    text: "Residents need secure access to government services. Use AI to help people find official information and access personal services.",
    key: "public-services",
  },
  {
    title: "Digital banking",
    icon: "key",
    system: "Banking assistant",
    actor: "Customers",
    features: [],
    text: "A bank wants customers to use AI for guidance and securely check their account balances.",
    key: "banking",
  },
  {
    title: "Healthcare AI",
    icon: "sparkle",
    actor: "Care teams",
    system: "Healthcare AI",
    features: [],
    text: "healthcare adopting AI",
    key: "healthcare",
  },
  {
    title: "Customer support",
    icon: "chat",
    system: "Help Desk",
    actor: "Customers",
    features: ["web", "files", "queue", "partner"],
    text: "Customers use Help Desk to submit tickets through a website. Store uploaded screenshots. Queue background jobs to sync tickets with an external CRM.",
  },
];
for (const i of document.querySelectorAll("[data-icon]"))
  i.innerHTML = icon(i.dataset.icon);
const sampleGraph = (s) => ({
  ...makeGraph(s, s.text),
  origin: "Example",
  input: s.text,
});
const first =
  samples.find(
    (s) =>
      s.key && s.key === new URLSearchParams(location.search).get("example")
  ) || samples[0];
let graph = sampleGraph(first),
  back = [],
  forward = [],
  scale = 1,
  zoom = 1,
  offset = { x: 0, y: 0 },
  drag,
  job,
  toastTimer;
const snapshot = () => structuredClone(graph);
function push(before = snapshot()) {
  back.push(before);
  if (back.length > 50) back.shift();
  forward = [];
}
function history(from, to) {
  if (!from.length) return;
  cancelGeneration();
  const before = graph;
  to.push(snapshot());
  graph = from.pop();
  if (before.input !== graph.input) {
    brief.value = graph.input;
    updateInput();
  }
  redraw();
  fit();
}
function toast(text, ms = 3600) {
  clearTimeout(toastTimer);
  $("#toast").textContent = text;
  $("#toast").hidden = false;
  toastTimer = setTimeout(() => {
    $("#toast").hidden = true;
  }, ms);
}
function setTab(code) {
  $(".code-panel").hidden = !code;
  $("#tools").hidden = code;
  canvas.hidden = code;
  $("#diagram").setAttribute("aria-pressed", !code);
  $("#mermaid").setAttribute("aria-pressed", code);
  if (!code) fit();
}
function redraw() {
  map.innerHTML = render(graph, canvas.clientWidth < 570);
  $("#project").textContent = graph.title;
  $("#meta").textContent =
    graph.origin +
    (graph.reference ? " + design rules" : "") +
    " · " +
    graph.nodes.length +
    " nodes · " +
    graph.edges.length +
    " connections";
  $("#source").textContent = mermaid(graph);
  const operations = graph.reference?.workflow === "operations";
  $("#assumptions").hidden = !graph.reference || operations;
  $("#brief-hint").hidden =
    !operations &&
    (graph.nodes.length !== 2 ||
      !!graph.reference ||
      graph.origin === "Example");
  if (graph.reference && !operations) {
    const { banking, personal, transfers, workflow } = graph.reference;
    const scope = $("#scope");
    $("label[for=scope]").textContent = workflow
      ? "Assumed workflow"
      : "Assumed service scope";
    const choices = workflow
      ? workflowLabels
      : banking
      ? {
          personal: "Read-only account access",
          public: "Public guidance only",
          transfers: "Accounts and transfers",
        }
      : { personal: workflowLabels.personal, public: workflowLabels.public };
    scope.replaceChildren(
      ...Object.entries(choices).map(
        ([value, label]) => new Option(label, value)
      )
    );
    scope.value =
      workflow ?? (transfers ? "transfers" : personal ? "personal" : "public");
  }
  $("#meta").textContent = $("#meta").textContent.replace(
    "1 connections",
    "1 connection"
  );
  $("#undo").disabled = !back.length;
  $("#redo").disabled = !forward.length;
}
function viewport() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const k = scale * zoom;
  map.setAttribute(
    "viewBox",
    [offset.x - w / 2 / k, offset.y - (h / 2 + 8) / k, w / k, h / k].join(" ")
  );
  $("#zoom").textContent = Math.round(100 * zoom) + "%";
  $("#in").disabled = zoom >= 3.5;
  $("#out").disabled = zoom <= 0.4;
}
function fit() {
  if (canvas.hidden) return;
  const { x, y, w, h } = bounds(graph);
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  const pad = width < 550 ? 26 : width < 860 ? 48 : 98;
  scale = Math.max(0.08, Math.min((width - pad) / w, (height - 192) / h, 1.16));
  offset = { x: x + w / 2, y: y + h / 2 };
  zoom = 1;
  viewport();
}
function changeZoom(delta) {
  zoom = Math.max(0.4, Math.min(3.5, +(zoom + delta).toFixed(2)));
  viewport();
}
new ResizeObserver(() => {
  redraw();
  fit();
}).observe(canvas);
$("#in").onclick = () => changeZoom(0.15);
$("#out").onclick = () => changeZoom(-0.15);
$("#fit").onclick = $("#zoom").onclick = fit;
$("#undo").onclick = () => history(back, forward);
$("#redo").onclick = () => history(forward, back);
$("#mermaid").onclick = () => setTab(true);
$("#diagram").onclick = () => setTab(false);
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(mermaid(graph));
    toast("Mermaid copied");
  } catch {
    const r = document.createRange();
    r.selectNodeContents($("#source"));
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(r);
    toast("Source selected. Use your copy shortcut.");
  }
};
function updateInput() {
  $("#counter").textContent = brief.value.length + " / 2,400";
  const text = brief.value.trim();
  const short = text.length < 10;
  const valid = text.length >= 2 && /\p{L}/u.test(text) && !text.includes("<|");
  $("#generate").disabled = !job && !valid;
  $("#disclosure").textContent = job
    ? "Waiting for shared GPU capacity…"
    : short && valid
    ? "Short brief. This draft stays in your browser."
    : "Sent to Hugging Face. Avoid sensitive data.";
  $("#clear").disabled = !brief.value;
}
function loading(active) {
  $("#generate span").textContent = active
    ? "Cancel generation"
    : "Generate diagram";
  $("#generate kbd").hidden = active;
  $("#generate i").innerHTML = icon(active ? "close" : "sparkle");
  updateInput();
}
function cancelGeneration() {
  if (!job) return;
  job.abort();
  job = null;
  loading(false);
}
function replace(next) {
  push();
  graph = next;
  redraw();
  setTab(false);
  if (innerWidth <= 760)
    $("#workspace").scrollIntoView({ behavior: "smooth", block: "nearest" });
}
$("#scope").onchange = () => {
  cancelGeneration();
  const { input, origin, reference } = graph;
  const selection = $("#scope").value;
  replace({
    ...makeGraph(reference.plan, input, {
      workflow: reference.workflow ? selection : undefined,
      personal: selection === "personal" || selection === "transfers",
      transfers: selection === "transfers",
    }),
    input,
    origin,
  });
};
$("#review-assumptions").onclick = () => edit("assumptions");
for (const s of samples) {
  const btn = document.createElement("button");
  btn.className = "example";
  btn.innerHTML =
    "<i>" + icon(s.icon) + "</i>" + s.title + "<i>" + icon("arrow") + "</i>";
  btn.onclick = () => {
    cancelGeneration();
    brief.value = s.text;
    updateInput();
    replace(sampleGraph(s));
  };
  $("#samples").append(btn);
}
if (!/Mac|iPhone|iPad/.test(navigator.platform))
  $("#generate kbd").textContent = "Ctrl ↵";
brief.value = first.text;
brief.oninput = () => {
  cancelGeneration();
  updateInput();
};
$("#clear").onclick = () => {
  cancelGeneration();
  brief.value = "";
  brief.focus();
  updateInput();
};
$("#generate").onclick = async () => {
  if (job) {
    cancelGeneration();
    return;
  }
  const handle = new AbortController();
  job = handle;
  loading(true);
  const input = brief.value.trim();
  try {
    const { plan, source, reason } = await generate(input, handle.signal);
    if (job !== handle) return;
    const local = source === "local";
    replace({
      ...makeGraph(plan, input),
      input,
      origin: local ? "Local draft" : "Yabloko-FDE-4B",
    });
    toast(
      local
        ? reason + " Showing a local draft."
        : "Diagram generated. Select a node to edit it.",
      local ? 4800 : 2500
    );
  } catch (e) {
    if (!handle.signal.aborted)
      toast("Could not generate a diagram. Check your brief and retry.");
  } finally {
    if (job === handle) {
      job = null;
      loading(false);
    }
  }
};
const field = (name, label, value, max = 32) => {
  const wrap = document.createElement("label");
  wrap.textContent = label;
  const input = document.createElement("input");
  input.name = name;
  input.required = true;
  input.maxLength = max;
  input.value = value;
  input.pattern = ".*\\S.*";
  wrap.append(input);
  $("#fields").append(wrap);
};
function options(name, label, values, current) {
  const wrap = document.createElement("label");
  wrap.textContent = label;
  const select = document.createElement("select");
  select.name = name;
  for (const [value, text] of values)
    select.add(new Option(text, value, false, value === current));
  wrap.append(select);
  $("#fields").append(wrap);
}
function edit(mode, id) {
  if (mode !== "guide") cancelGeneration();
  const node = graph.nodes.find((n) => n.id === id),
    edge = graph.edges[id];
  const adding = mode === "add",
    connect = mode === "edge",
    guide = mode === "guide" || mode === "assumptions";
  $("#dialog-title").textContent = {
    add: "Add node",
    node: "Edit node",
    edge: "Edit connection",
    title: "Rename diagram",
    guide: "Using the playground",
    assumptions: "Design assumptions",
  }[mode];
  $("#fields").replaceChildren();
  $("#delete").hidden = !(connect || (node && graph.nodes.length > 1));
  $("#save").textContent = guide
    ? "Got it"
    : adding
    ? "Add node"
    : "Save changes";
  const workflow = graph.reference?.workflow;
  if (
    mode === "assumptions" &&
    workflow &&
    !["public", "personal"].includes(workflow)
  ) {
    const guidance = {
      assistant:
        "Staff ask questions about approved material. The assistant cites its sources. A person checks each answer before use.",
      analysis:
        "The model scores validated inputs. A person reviews predictions before acting. Check errors and drift against actual outcomes.",
      documents:
        "Scan files and remove sensitive content before extracting fields. A person checks the fields before release.",
      training:
        "Train only on approved data. Test the candidate on separate examples and require review before registering a version.",
    };
    $("#fields").innerHTML = `
      <p><strong>${workflowLabels[workflow]}</strong><br>${
      guidance[workflow]
    }</p>
      <p><strong>Design assumptions</strong><br>This is a suggested staff workflow. Confirm who has access, what data is allowed, and who reviews the results. Changing the workflow rebuilds this draft locally.</p>
      ${
        graph.reference.healthcare
          ? "<p><strong>Healthcare</strong><br>This design assumes no access to patient records or automatic clinical decisions. Define the intended use and review data handling before deployment.</p>"
          : ""
      }
      <div class="refs"><a href="https://www.nist.gov/itl/ai-risk-management-framework" rel="noopener noreferrer" target="_blank">NIST AI Risk Management Framework ↗</a>
      ${
        graph.reference.healthcare
          ? '<a href="https://www.who.int/publications/i/item/9789240084759" rel="noopener noreferrer" target="_blank">WHO guidance on AI for health ↗</a>'
          : ""
      }
      </div>`;
  } else if (mode === "assumptions") {
    const { banking, personal, transfers, ai, internal, isPublic } =
      graph.reference;
    $("#fields").innerHTML = `
     <p><strong>Suggested architecture</strong><br>The editor adds this reference design to the extracted scope. Review it against the brief and any edits. It does not certify security or compliance.</p>
     ${
       ai
         ? `<p><strong>AI guidance</strong><br>Filter sensitive input. Limit the assistant to approved ${
             internal ? "staff documents" : "public information"
           }. Cite sources and offer a staff handoff. Keep account data and actions outside the assistant.</p>`
         : ""
     }
     ${
       !personal
         ? "<p><strong>Information only</strong><br>Assume no accounts or record changes. Switch scope if people need personal services.</p>"
         : banking
         ? "<p><strong>Account access</strong><br>Verify sign-in and permissions for each account. The account service can read balances from the ledger. Log access without exposing account details.</p>"
         : "<p><strong>Personal services</strong><br>Sign in separately. Check permissions on each request. Log redacted events and require human approval for high-impact decisions.</p>"
     }
     ${
       transfers
         ? "<p><strong>Transfers</strong><br>Ask the customer to confirm the payee and amount. Verify the approval on the server, check limits and fraud risk, and prevent duplicate payments.</p>"
         : ""
     }
     <p><strong>Before deployment</strong><br>Which jurisdiction applies? What data can leave it? Who verifies the sources, sets retention and handles appeals?</p>
     <div class="refs">
     ${
       isPublic
         ? '<a href="https://www.gov.uk/government/publications/ai-playbook-for-the-uk-government" rel="noopener noreferrer" target="_blank">UK Government AI Playbook ↗</a>'
         : ""
     }
     ${
       banking
         ? '<a href="https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html" rel="noopener noreferrer" target="_blank">OWASP transaction authorization ↗</a>'
         : ""
     }
     <a href="https://pages.nist.gov/800-63-4/sp800-63/dirm/" rel="noopener noreferrer" target="_blank">NIST digital identity guidance ↗</a>
     ${
       ai
         ? '<a href="https://genai.owasp.org/llmrisk/llm062025-excessive-agency/" rel="noopener noreferrer" target="_blank">OWASP on excessive agency ↗</a>'
         : ""
     }</div>`;
  } else if (guide) {
    $("#fields").innerHTML =
      "<p><strong>1. Write a brief</strong><br>Name the product, its users and the capabilities they need. Try one of the examples.</p><p><strong>2. Generate a draft</strong><br>Briefs of 10 characters or more go to the public Hugging Face Space. Short briefs stay in the browser. Keep private information out. When the model is unavailable, a local keyword draft is labelled on the canvas.</p><p><strong>3. Review and edit</strong><br>Drag nodes or the canvas. Select a node to rename it or add a connection. Select a line label to edit it. Review every component and protocol before implementation.</p><p><strong>4. Export</strong><br>Download an image or copy Mermaid source. Changes last until you reload this page.</p>";
  } else if (mode === "title") field("title", "Diagram name", graph.title, 60);
  else if (connect) field("label", "Connection label", edge.label, 16);
  else {
    field("title", "Name", node?.title || "");
    field("sub", "Description", node?.sub || "Service", 30);
    options(
      "icon",
      "Icon",
      Object.entries(palette).map(([key, value]) => [key, value[0]]),
      node?.icon || "app"
    );
    if (node) {
      const destinations = graph.nodes.filter(
        (n) =>
          n.id !== id &&
          !graph.edges.some((e) => e.from === id && e.to === n.id)
      );
      if (destinations.length)
        options(
          "dest",
          "New connection to",
          [["", "None"], ...destinations.map((n) => [n.id, n.title])],
          ""
        );
    }
    if (adding)
      options(
        "parent",
        "Connect from",
        graph.nodes.map((n) => [n.id, n.title]),
        graph.nodes.find((n) => n.id === "app")?.id || graph.nodes[0].id
      );
  }
  $("#editor").onsubmit = (e) => {
    e.preventDefault();
    if (!guide) {
      cancelGeneration();
      const { title, sub, icon, parent, label, dest } = Object.fromEntries(
        [...new FormData(e.target)].map(([k, v]) => [k, v.trim()])
      );
      push();
      if (adding) addNode(graph, { title, sub, icon }, parent);
      else if (node) {
        Object.assign(node, { title, sub, icon });
        if (dest) graph.edges.push({ from: id, to: dest, label: "Connects" });
      } else if (connect) edge.label = label;
      else graph.title = title;
      redraw();
      if (adding) fit();
    }
    modal.close();
  };
  $("#delete").onclick = () => {
    cancelGeneration();
    push();
    if (connect) graph.edges.splice(id, 1);
    else removeNode(graph, id);
    redraw();
    fit();
    modal.close();
  };
  modal.showModal();
  $("#fields input")?.select();
}
$("#close").onclick = () => modal.close();
$("#add").onclick = () => edit("add");
$("#guide").onclick = () => edit("guide");
$("#rename").onclick = () => edit("title");
map.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  const id = e.target.closest("[data-node]")?.dataset.node;
  const link = e.target.closest("[data-edge]")?.dataset.edge;
  if (id || link !== undefined) cancelGeneration();
  const obj = graph.nodes.find((n) => n.id === id) || offset;
  drag = {
    id,
    link,
    obj,
    ox: obj.x,
    oy: obj.y,
    x: e.clientX,
    y: e.clientY,
    moved: false,
    before: snapshot(),
  };
  map.setPointerCapture(e.pointerId);
};
map.onpointermove = (e) => {
  if (!drag || !e.isPrimary) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  drag.moved = true;
  canvas.classList.add("dragging");
  const k = (drag.id ? 1 : -1) / (scale * zoom);
  drag.obj.x = drag.ox + dx * k;
  drag.obj.y = drag.oy + dy * k;
  if (drag.id) map.innerHTML = render(graph, canvas.clientWidth < 570);
  else viewport();
};
map.onpointerup = map.onpointercancel = (e) => {
  if (!drag || !e.isPrimary) return;
  const { moved, id, link, before } = drag;
  drag = null;
  canvas.classList.remove("dragging");
  if (moved && id) {
    cancelGeneration();
    push(before);
    redraw();
  }
  if (!moved && e.type === "pointerup") {
    if (id) edit("node", id);
    else if (link !== undefined) edit("edge", Number(link));
  }
};
map.onkeydown = (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  const { node, edge } = e.target.dataset;
  if (node) edit("node", node);
  else if (edge !== undefined) edit("edge", Number(edge));
};
canvas.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      changeZoom(e.deltaY < 0 ? 0.1 : -0.1);
    }
  },
  { passive: false }
);
function toggleExport(open) {
  $("#exports").hidden = !open;
  $("#export").setAttribute("aria-expanded", open);
}
$("#export").onclick = () => toggleExport($("#exports").hidden);
document.addEventListener("click", (e) => {
  if (!e.target.closest(".drop")) toggleExport(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") toggleExport(false);
  if (modal.open || !(e.ctrlKey || e.metaKey)) return;
  if (e.key === "Enter") $("#generate").click();
  if (e.key.toLowerCase() === "z" && e.target !== brief) {
    e.preventDefault();
    $(e.shiftKey ? "#redo" : "#undo").click();
  }
});
async function png(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const el = document.createElement("canvas");
    const factor = Math.min(2, 5000 / Math.max(image.width, image.height));
    el.width = image.width * factor;
    el.height = image.height * factor;
    el.getContext("2d").drawImage(image, 0, 0, el.width, el.height);
    return await new Promise((resolve) => el.toBlob(resolve, "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}
for (const btn of document.querySelectorAll("[data-format]")) {
  btn.onclick = async () => {
    toggleExport(false);
    const ext = btn.dataset.format;
    try {
      let blob =
        ext === "mmd"
          ? new Blob([mermaid(graph)], { type: "text/plain" })
          : new Blob([standalone(graph)], { type: "image/svg+xml" });
      if (ext === "png") blob = await png(blob);
      const a = document.createElement("a");
      a.download =
        (graph.title.replace(/[^\w -]/g, "").trim() || "diagram") + "." + ext;
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch {
      toast("Download failed. Try a different format.");
    }
  };
}
updateInput();
redraw();
fit();
