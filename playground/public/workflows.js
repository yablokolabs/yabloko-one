// Choose the work first. Sector hints only change vocabulary, never eligibility.
export const workflowLabels = {
  assistant: "Staff assistant",
  analysis: "Prediction and analysis",
  documents: "Document processing",
  training: "Model training",
  public: "Public guidance only",
  personal: "Guidance and personal services",
};

export function workflowFor(scope) {
  if (
    /\b(?:model training|train(?:ing)? (?:an? |our |the )?(?:AI |ML )?model|fine[- ]?tun\w+)\b/i.test(
      scope
    )
  )
    return "training";
  if (
    /\b(?:forecast\w*|predict\w*|anomal\w*|detect\w*|classif\w*|scoring|analy[sz]\w*|analytics|analysis|optimi[zs]\w*|recommendation\w*)\b/i.test(
      scope
    )
  )
    return "analysis";
  if (
    /\b(?:ocr|document processing|extract\w*|invoices?|summari[sz]\w*|transcri\w*|forms? processing)\b/i.test(
      scope
    )
  )
    return "documents";
  return "assistant";
}

export const aiTerm =
  /\b(?:AI|gen[ -]?AI|artificial intelligence|chatbots?|LLMs?|copilot|language models?|virtual assistants?|machine learning|ML|deep learning|generative AI)\b/i;

const sectors = [
  [
    /\b(?:health[ -]?care|medical|hospitals?|clinics?|clinicians?|nurses?|patients?)\b/i,
    "Healthcare",
    "Care teams",
    "Care guidelines",
  ],
  [
    /\b(?:education|schools?|teachers?|universit\w+|colleges?)\b/i,
    "Education",
    "Educators",
    "Course materials",
  ],
  [
    /\b(?:manufacturing|factories|factory|industrial)\b/i,
    "Manufacturing",
    "Plant operators",
    "Plant manuals",
  ],
  [
    /\b(?:retail\w*|shops?|e-commerce)\b/i,
    "Retail",
    "Store teams",
    "Product catalog",
  ],
  [/\binsurance\b/i, "Insurance", "Claims teams", "Policy library"],
  [
    /\b(?:agriculture|farming|farmers?)\b/i,
    "Agriculture",
    "Farm teams",
    "Field guides",
  ],
  [
    /\b(?:logistics|freight|warehous\w*)\b/i,
    "Logistics",
    "Dispatchers",
    "Routing policies",
  ],
  [
    /\b(?:energy|utilities|power grid)\b/i,
    "Energy",
    "Grid operators",
    "Operating guides",
  ],
  [
    /\b(?:legal|law firms?|lawyers?)\b/i,
    "Legal",
    "Legal teams",
    "Legal library",
  ],
  [/\b(?:human resources|hr)\b/i, "HR", "HR staff", "Staff policies"],
];
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
function subject(scope) {
  const [before, after = ""] = scope.split(aiTerm);
  const prefix = before
    .replace(/^(?:we are|i work (?:in|at)|i am)\s+/i, "")
    .split(
      /\b(?:want(?:s|ing)?|needs?|adopt\w*|using|uses?|implement\w*|embrac\w*|integrat\w*|with|leverag\w*|roll\w*)\b/i
    )[0];
  const candidate =
    prefix.replace(/\b(?:i|we|who|that|would like to|will)\s*$/i, "").trim() ||
    after.replace(
      /^\s*(?:-(?:enabled|powered|driven)\s+|transforming\s+|(?:(?:adoption|implementation|assistant)\s+)?(?:in|for|at|across|to)\s+)/i,
      ""
    );
  const name = candidate
    .replace(
      /^(?:(?:a|an|the|our|build|design|create|secure|introduce|deploy|apply)\s+)+/i,
      ""
    )
    .split(/[,;.!?]|\b(?:to|that|for|wants?|needs?|via|with|using)\b/i)[0]
    .trim()
    .replace(/[-:]$/, "")
    .trim();
  return name.length <= 38 && /[\p{L}]/u.test(name) ? capital(name) : "";
}

export function workflowContext(scope, plan, workflow) {
  const sector = sectors.find(([pattern]) => pattern.test(scope));
  const [
    ,
    domain = "",
    team = "Operations team",
    library = "Approved sources",
  ] = sector || [];
  const name = subject(scope);
  const topic = name && (!sector || sector[0].test(name)) ? name : domain;
  const named =
    plan.system &&
    scope.includes(plan.system) &&
    /\b(?:called|named|uses?|product:)\s+/i.test(scope) &&
    !aiTerm.test(plan.system);
  const suffix = workflow === "operations" ? "workflow" : "AI";
  const title = named
    ? plan.system
    : [topic, suffix].filter(Boolean).join(" ") || "Workflow";
  const actor =
    plan.actor &&
    scope.includes(plan.actor) &&
    /\b(?:use|uses|need|needs)\b/i.test(scope) &&
    !aiTerm.test(plan.actor) &&
    (named ||
      (scope.startsWith(plan.actor) &&
        plan.actor.toLowerCase() !== topic.toLowerCase()))
      ? capital(plan.actor)
      : team;
  return {
    title: title === "AI" ? workflowLabels[workflow] : title,
    actor,
    library,
    healthcare: domain === "Healthcare",
  };
}

function predictionTask(scope) {
  if (/\bdemand\b/i.test(scope)) return "Demand forecast";
  if (/\b(?:faults?|maintenance|breakdowns?)\b/i.test(scope))
    return "Equipment health";
  if (/\bfraud\b/i.test(scope)) return "Fraud detection";
  if (/\brecommend\w*\b/i.test(scope)) return "Rank products";
  if (/\bclassif\w*\b/i.test(scope)) return "Classify inputs";
  return "Score inputs";
}

const steps = {
  assistant: [
    "AI assistant",
    "Cite sources",
    "Draft",
    "Staff response",
    "Approved guidance",
  ],
  analysis: [
    "Prediction model",
    "Score inputs",
    "Estimate",
    "Action plan",
    "Reviewed findings",
  ],
  documents: [
    "Document extraction",
    "Identify key fields",
    "Fields",
    "Verified fields",
    "Approved data",
  ],
  training: [
    "Model training",
    "Fit candidate",
    "Candidate",
    "Model registry",
    "Approved version",
  ],
  operations: [
    "Request handling",
    "Apply business rules",
    "Proposal",
    "Request outcome",
    "Reviewed response",
  ],
};

export function workflowDesign(
  plan,
  scope,
  workflow,
  features,
  { noStorage, readOnly } = {}
) {
  const { title, actor, library, healthcare } = workflowContext(
    scope,
    plan,
    workflow
  );
  const ai = workflow !== "operations";
  const nodes = [],
    edges = [];
  const node = (id, col, row, title, sub, icon) =>
    nodes.push({ id, x: col * 310, y: row * 142, title, sub, icon });
  const link = (from, to, label) => edges.push({ from, to, label });
  node("user", 0, 0, actor, ai ? "Staff member" : "Requester", "user");
  const channels = ["web", "mobile", "api"].filter((f) => features.has(f));
  if (!channels.length) channels.push("web");
  for (const [i, id] of channels.entries()) {
    const label = {
      web: ai ? "Staff portal" : "Request portal",
      mobile: "Mobile app",
      api: "Client API",
    }[id];
    node(
      id,
      i - (channels.length - 1) / 2,
      1,
      label,
      workflow === "assistant" ? "Ask a question" : "Submit request",
      id
    );
    link("user", id, "HTTPS");
    link(id, "app", "Submit");
  }
  node(
    "app",
    0,
    2,
    "Access gateway",
    ai ? "Check role & redact" : "Validate request",
    "shield"
  );
  node("identity", 1, 2, "Identity provider", "Verify sign-in", "key");
  link("app", "identity", "Verify");
  if (ai && !noStorage && !/\b(?:stateless|in memory only)\b/i.test(scope)) {
    node("audit", -1, 2, "Audit log", "Redacted events", "queue");
    link("app", "audit", "Log event");
  }
  const [step, description, handoff, result, outcome] = steps[workflow];
  const action = workflow === "analysis" ? predictionTask(scope) : description;
  const stage = ai ? "ai" : "process";
  node(stage, 0, 3, step, action, ai ? "sparkle" : "app");
  if (!ai || workflow === "assistant") link("app", stage, "Validated");
  if (ai) {
    const [source, description] = {
      assistant: [library, "Read-only index"],
      analysis: ["Feature pipeline", "Validate inputs"],
      documents: ["Document intake", "Scan and redact"],
      training: ["Training data", "Approved examples"],
    }[workflow];
    node("content", -1, 3, source, description, "files");
    if (workflow === "assistant") link(stage, "content", "Read only");
    else {
      link("app", "content", "Validated");
      link(
        "content",
        stage,
        workflow === "analysis"
          ? "Features"
          : workflow === "training"
          ? "Dataset"
          : "Scanned"
      );
    }
  }
  node(
    "review",
    0,
    4,
    "Human review",
    workflow === "training" ? "Evaluate model" : "Check before use",
    "review"
  );
  link(stage, "review", handoff);
  node("result", 1, 4, result, outcome, "app");
  link("review", "result", "Approve");
  if (ai) {
    node(
      "quality",
      -1,
      4,
      "Quality checks",
      workflow === "analysis" ? "Track model drift" : "Track errors",
      "worker"
    );
    link("review", "quality", "Feedback");
  }
  const extras = [
    ["database", "db", "Database", "Approved records", "db", "Store"],
    ["files", "files", "File storage", "Approved files", "files", "Save files"],
    ["queue", "queue", "Message queue", "Background work", "queue", "Enqueue"],
    ["partner", "partner", "Partner API", "External system", "partner", "Send"],
    [
      "notifications",
      "notify",
      "Notifications",
      "Status updates",
      "notify",
      "Notify",
    ],
  ].filter(([key]) => features.has(key));
  for (const [i, [, id, label, sub, icon, verb]] of extras.entries()) {
    node(id, 1 + i - (extras.length - 1) / 2, 5, label, sub, icon);
    if (readOnly && id === "db") link("app", id, "Read only");
    else link("result", id, verb);
  }
  return {
    title,
    nodes,
    edges,
    reference: { plan, workflow, ai, internal: true, healthcare },
  };
}
