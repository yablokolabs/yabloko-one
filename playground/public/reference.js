import { includedClauses } from "./generate.js";

// The adapter extracts explicit capabilities. These design decisions are separate
// and can be revised without changing the model or sending a second prompt.
export function serviceDesign(plan, brief, overrides = {}) {
  const scope = includedClauses(brief).join(" ");
  const ai =
    /\b(?:AI|artificial intelligence|chatbot|LLM|copilot|language model|virtual assistant)\b/i.test(
      scope
    );
  if (!ai) return null;
  const civic =
    /\b(government|govt|gov|council|municipal\w*|city|public services?|citizens?|public sector|state agency|residents?)\b/i.test(
      scope
    );
  const service =
    /\b(access|services?|support|help|advi[cs]\w+|assistant|questions?|guidance|chatbot|information|enquir\w+|portal|copilot|faq|FAQs|answers?)\b/i.test(
      scope
    );
  if (
    !service ||
    /\b(image generation|image classifier|model training|train a model)\b/i.test(
      scope
    )
  )
    return null;
  const isPublic =
    civic &&
    !/\b(internal only|internal staff|staff only|employees only)\b/i.test(
      scope
    );
  const infoOnly =
    /\b((?:public )?(?:information|guidance|faq|faqs|answers?|read)[ -]only|only (?:public |provide |publish )*(?:information|guidance|answers|faqs)|anonymous|(?:no|without) (?:a )?(?:log[ -]?in|sign[ -]?in|personal (?:data|records|services)|accounts?|authentication))\b/i.test(
      brief
    );
  const protectedRequest =
    /\b(account\w*|personal|transactions?|benefits|appointments?|apply|applications?|status|private|sign[ -]?in|authentication|payments?|permits?|tax|upload\w*)\b/i.test(
      scope
    );
  const personal =
    overrides.personal ??
    (!infoOnly &&
      (protectedRequest ||
        (isPublic && /\b(?:access|use|request|apply)\b/i.test(scope))));
  const has = (f) => plan.features.includes(f);
  const named = /\b(?:named|called|product:|software named)\s+/i.test(scope);
  const system = plan.system?.trim();
  const userGroup = scope.match(
    /\b(?:residents|citizens|taxpayers|students|applicants|visitors|patients|customers|employees|passengers|travellers)\b/i
  )?.[0];
  const guess =
    !system ||
    /^(?:untitled project|ai\b|use |to |the public|govt|government|public |a secure|a safe|an ai|a chatbot|secure ai|artificial intelligence)/i.test(
      system
    ) ||
    !brief.includes(system);
  const title =
    guess && !named
      ? isPublic
        ? "Public service assistant"
        : "AI service assistant"
      : system;
  let actor = userGroup || plan.actor || "Users";
  if (
    isPublic &&
    !userGroup &&
    (/\b(public|government|users|govt|city|council|agency)\b/i.test(actor) ||
      !brief.includes(actor))
  )
    actor = "Public users";
  actor = actor.charAt(0).toUpperCase() + actor.slice(1);
  const nodes = [],
    edges = [];
  const node = (id, col, row, title, sub, icon) =>
    nodes.push({ id, x: col * 310, y: row * 142, title, sub, icon });
  const link = (from, to, label) => edges.push({ from, to, label });
  node("user", 0, 0, actor, "Service user", "user");
  const mobile = has("mobile") || /\b(?:iOS|android|mobile app)\b/i.test(scope);
  const portal = mobile && !has("web") ? "mobile" : "web";
  node(
    portal,
    0,
    1,
    portal === "mobile"
      ? "Mobile app"
      : isPublic
      ? "Public portal"
      : "Service portal",
    "Route requests",
    portal
  );
  link("user", portal, "HTTPS");
  if (mobile && has("web")) {
    nodes.at(-1).x = -160;
    node("mobile", 0.52, 1, "Mobile app", "Mobile client", "mobile");
    link("user", "mobile", "HTTPS");
    link("mobile", portal, "Uses");
  }
  const left = personal ? -1 : -0.57;
  const right = personal ? 1 : 0.57;
  node("guard", left, 2, "AI gateway", "Filter sensitive data", "shield");
  node("ai", left, 3, "AI assistant", "Cite public sources", "sparkle");
  node(
    "content",
    left,
    4,
    isPublic ? "Official guidance" : "Approved content",
    "Read-only index",
    "files"
  );
  link(portal, "guard", "Questions");
  link("guard", "ai", "Filtered text");
  link("ai", "content", "Read only");
  node("review", right, 2, "Staff support", "Human handoff", "review");
  link(portal, "review", "Escalate");
  if (personal) {
    node("app", 0, 2, "Access gateway", "Check permissions", "shield");
    node("identity", 1, 3, "Identity provider", "Verify sign-in", "key");
    node(
      "services",
      0,
      3,
      isPublic ? "Agency services" : "Service API",
      "User-scoped API",
      "app"
    );
    node("audit", 0, 4, "Audit log", "Redacted events", "queue");
    link(portal, "app", "My services");
    link("app", "identity", "Verify");
    link("app", "services", "Authorized");
    link("services", "audit", "Log event");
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
      node(id, 1 + i, 4, label, sub, icon);
      link("services", id, verb);
    }
  }
  return { title, nodes, edges, reference: { personal, isPublic, plan } };
}
