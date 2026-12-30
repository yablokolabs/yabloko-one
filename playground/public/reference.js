import { includedClauses } from "./generate.js";

export function isBanking(scope) {
  const financial = scope.replace(
    /\b(?:food|blood|river|power|question|seed|data|image|word|sperm|tissue|eye|memory|test|item|donation)[ -]banks?\b/gi,
    ""
  );
  return /\b(?:banks?|banking|neobanks?|credit unions?|account balances?|checking accounts?|savings accounts?|(?:transfer|send) (?:funds|money)|(?:money|funds?) transfers?)\b/i.test(
    financial
  );
}

function requestsPayment(scope) {
  // Statements, enquiries and past activity do not authorize a new payment.
  const actions = scope
    .replace(
      /\b(?:transfers?|payments?) (?:status|history|records?|limits?|fees?|details?|tracking|alerts?|notifications?)\b/gi,
      ""
    )
    .replace(
      /\b(?:about|explain|status of|list of|view(?:ing)?|track(?:ing)?|list(?:ing)?|past|previous|recent|history of) (?:\w+ ){0,2}(?:transfers?|payments?)(?: and (?:transfers?|payments?))?\b/gi,
      ""
    );
  return /\b(?:(?:transfer(?:ring)?|send(?:ing)?|move) (?:funds|money|cash)|pay (?:my |their )?(?:bills?|someone)|(?:bill|online|card|mobile) payments?|(?:money|funds?|wire) transfers?|(?:with|for|allow|make|handle|initiate|process|send|authori[sz]e|enable|support) (?:online |bank |instant )?(?:payments?|transfers?))\b/i.test(
    actions
  );
}

function serviceIntent(brief, scope, overrides) {
  if (
    /\b(image generation|image classifier|model training|train a model)\b/i.test(
      scope
    )
  )
    return null;
  const banking = isBanking(scope);
  const ai =
    /\b(?:AI|gen[ -]?AI|artificial intelligence|chatbots?|LLMs?|copilot|language models?|virtual assistants?)\b/i.test(
      scope
    );
  const civic =
    !banking &&
    /\b(government|govt|gov|council|municipal\w*|city|public services?|citizens?|public sector|state agency|residents?)\b/i.test(
      scope
    );
  const service =
    /\b(access|services?|support|help|advi[cs]\w+|assistant|questions?|guidance|chatbot|information|enquir\w+|portal|copilot|faqs?|answers?|customers?|clients?|members?|patients?|students?|employees?|users?|staff)\b/i.test(
      scope
    );
  if (!banking && !(ai && (service || civic))) return null;

  const internal =
    /\b(internal(?: staff)?|staff only|employees only|for (?:its |their )?(?:staff|employees|tellers|bankers))\b/i.test(
      scope
    );
  const isPublic = civic && !internal;
  const infoOnly =
    /\b((?:public )?(?:information|guidance|faqs?|answers?)[ -]only|only (?:public |provide |publish )*(?:information|guidance|answers|faqs?)|anonymous|(?:no|without) (?:a )?(?:log[ -]?in|sign[ -]?in|personal (?:data|records|services)|accounts?|authentication))\b/i.test(
      brief
    );
  const protectedRequest =
    /\b(account\w*|balances?|personal|transactions?|benefits|appointments?|apply|applications?|status|private|sign[ -]?in|authentication|payments?|permits?|tax|upload\w*)\b/i.test(
      scope
    );
  const readOnly = /\bread[ -]only\b/i.test(scope);
  const moveMoney = requestsPayment(scope);
  const guidance =
    /\b(faqs?|public (?:guidance|information)|branch (?:hours|locations))\b/i.test(
      scope
    );
  const personal =
    overrides.personal ??
    (!infoOnly &&
      (banking
        ? !guidance || protectedRequest || moveMoney
        : !readOnly &&
          (protectedRequest ||
            (isPublic && /\b(?:access|use|request|apply)\b/i.test(scope)))));
  const transfers =
    banking && personal && (overrides.transfers ?? (moveMoney && !readOnly));
  return { banking, ai, isPublic, internal, personal, transfers };
}

function serviceNames(plan, scope, intent) {
  const { banking, ai, isPublic, internal } = intent;
  const system = plan.system?.trim();
  const named = /\b(?:named|called|product:|software named)\s+/i.test(scope);
  const guess =
    !system ||
    !scope.includes(system) ||
    /^(?:untitled project|ai\b|use |to |the public|govt|government|public |a secure|a safe|an ai|a chatbot|secure ai|artificial intelligence)/i.test(
      system
    ) ||
    (banking &&
      /^(?:(?:a|an|the|secure|digital|online|mobile) )*(?:banks?|banking|neobank|credit union|app|system|genai|platform|assistant)\b/i.test(
        system
      ));
  const fallback = banking
    ? ai
      ? "Banking assistant"
      : "Digital banking"
    : isPublic
    ? "Public service assistant"
    : "AI service assistant";
  const title = guess && !(named && system) ? fallback : system;
  const group = scope.match(
    /\b(?:residents|citizens|taxpayers|students|applicants|visitors|patients|customers|employees|passengers|travellers|members|clients|tellers|staff|partners|merchants|depositors|borrowers)\b/i
  )?.[0];
  let actor = group || plan.actor || "Users";
  if (banking && internal) actor = "Bank staff";
  else if (
    banking &&
    !group &&
    (!scope.includes(actor) ||
      /\b(bank\w*|users|union|payments?|transfers?|money|support|accounts?|ai|online|mobile|transactions?|services?|guidance|secure|faqs?)\b/i.test(
        actor
      ))
  )
    actor = "Customers";
  else if (
    isPublic &&
    !group &&
    (/\b(public|government|users|govt|city|council|agency)\b/i.test(actor) ||
      !scope.includes(actor))
  )
    actor = "Public users";
  return { title, actor: actor.charAt(0).toUpperCase() + actor.slice(1) };
}

// The adapter extracts explicit capabilities. Apply the same editable assumptions
// to a model result and a local draft, even if neither extracted any features.
export function serviceDesign(plan, brief, overrides = {}) {
  const scope = includedClauses(brief).join(" ").trim();
  const intent = serviceIntent(brief, scope, overrides);
  if (!intent) return null;
  const { banking, ai, isPublic, internal, personal, transfers } = intent;
  const { title, actor } = serviceNames(plan, scope, intent);
  const has = (f) => plan.features.includes(f);
  const nodes = [],
    edges = [];
  const node = (id, col, row, title, sub, icon) =>
    nodes.push({ id, x: col * 310, y: row * 142, title, sub, icon });
  const link = (from, to, label) => edges.push({ from, to, label });
  node("user", 0, 0, actor, "Service user", "user");
  const mobile =
    has("mobile") || /\b(?:iOS|android|mobile|iphone)\b/i.test(scope);
  const web = has("web") || /\b(web|browser|website)\b/i.test(scope);
  const api = has("api") || /\b(?:apis?|rest|graphql)\b/i.test(scope);
  const portal = web ? "web" : mobile ? "mobile" : api ? "api" : "web";
  const client = internal
    ? "Staff portal"
    : banking
    ? "Banking portal"
    : isPublic
    ? "Public portal"
    : "Service portal";
  node(
    portal,
    0,
    1,
    portal === "mobile"
      ? "Mobile app"
      : portal === "api"
      ? "Client API"
      : client,
    "Route requests",
    portal
  );
  link("user", portal, "HTTPS");
  if (mobile && web) {
    nodes.at(-1).x = -160;
    node("mobile", 0.52, 1, "Mobile app", "Mobile client", "mobile");
    link("user", "mobile", "HTTPS");
    link("mobile", portal, "Uses");
  }

  const left = personal ? -1 : -0.57;
  const right = personal ? 1 : 0.57;
  if (ai) {
    node("guard", left, 2, "AI gateway", "Filter sensitive data", "shield");
    node(
      "ai",
      left,
      3,
      "AI assistant",
      internal ? "Cite staff policies" : "Cite public sources",
      "sparkle"
    );
    link(portal, "guard", "Questions");
    link("guard", "ai", "Filtered text");
  }
  if (ai || !personal) {
    node(
      "content",
      left,
      ai ? 4 : 2,
      banking
        ? "Bank guidance"
        : isPublic
        ? "Official guidance"
        : "Approved content",
      "Read-only index",
      "files"
    );
    link(ai ? "ai" : portal, "content", "Read only");
  }
  if (ai || !personal || has("review")) {
    if (banking && personal)
      node(
        "review",
        mobile && web ? -1.52 : -1,
        1,
        "Staff support",
        "Human handoff",
        "review"
      );
    else node("review", right, 2, "Staff support", "Human handoff", "review");
    link(portal, "review", "Escalate");
  }
  if (personal) {
    node("app", 0, 2, "Access gateway", "Check permissions", "shield");
    node(
      "identity",
      1,
      banking ? 2 : 3,
      "Identity provider",
      "Verify sign-in",
      "key"
    );
    node(
      "services",
      0,
      3,
      banking
        ? "Account service"
        : isPublic
        ? "Agency services"
        : "Service API",
      internal ? "Role-scoped API" : "User-scoped API",
      "app"
    );
    node(
      "audit",
      banking ? 1 : 0,
      banking ? 3 : 4,
      "Audit log",
      "Redacted events",
      "queue"
    );
    link(portal, "app", banking ? "Accounts" : "My services");
    link("app", "identity", "Verify");
    link("app", "services", "Authorized");
    link("services", "audit", "Log event");
    if (banking) {
      node("core", 0, 4, "Core banking", "Account ledger", "db");
      link("services", "core", "Read only");
    }
    if (transfers) {
      node("confirm", 1, 4, "Confirm transfer", "Check payee & amount", "key");
      node("risk", 1, 5, "Risk checks", "Fraud and limits", "shield");
      node("payments", 0, 5, "Payment service", "Post once", "app");
      link("services", "confirm", "Transfer");
      link("confirm", "risk", "Confirmed");
      link("risk", "payments", "Cleared");
      link("payments", "core", "Post funds");
    }
    const details = [
      ["database", "db", "Records", "Private data", "db", "Read / write"],
      ["files", "files", "Uploads", "Private storage", "files", "Save files"],
      [
        "notifications",
        "notify",
        "Notifications",
        "Service updates",
        "notify",
        "Notify",
      ],
      [
        "queue",
        "queue",
        "Message queue",
        "Background work",
        "queue",
        "Enqueue",
      ],
      [
        "partner",
        "partner",
        "External API",
        "Partner service",
        "api",
        "Integrate",
      ],
    ].filter(([key]) => has(key));
    for (const [i, [, id, label, sub, icon, verb]] of details.entries()) {
      const receipt = transfers && id === "notify";
      node(
        id,
        receipt ? -1 : 1 + i + Number(transfers),
        receipt ? 5 : 4,
        label,
        sub,
        icon
      );
      link(receipt ? "payments" : "services", id, verb);
    }
  }
  return { title, nodes, edges, reference: { ...intent, plan } };
}
