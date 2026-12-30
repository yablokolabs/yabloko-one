const endpoint =
  "https://yablokolabs-yabloko-fde.hf.space/gradio_api/call/generate";
const keywords = {
  web: /\b(web|website|browser|portal|dashboard)\b/i,
  mobile: /\b(mobile|native|android|ios|iphone|phone app)\b/i,
  api: /\b(apis?|rest|http endpoint|graphql)\b/i,
  database:
    /\b(database|postgres(?:ql)?|mysql|mongodb|sqlite|dynamodb|redis|supabase|history|persist\w*|records?|audit trail|save[ds]?|searchable)\b/i,
  files:
    /\b(files?|attachments?|uploads?|uploaded|pdfs?|photos?|images?|documents?)\b/i,
  queue: /\b(queues?|queued|background|workers?|async\w*|enqueue)\b/i,
  partner:
    /\b(external|third[- ]party|integrat\w*|partner|crm|erp|stripe|paypal|salesforce|shopify|hubspot|twilio)\b/i,
  review: /\b(approv\w*|sign[- ]off|manual review|human review|moderator)\b/i,
  notifications:
    /\b(email\w*|sms|notif\w*|alerts?|push messages?|text messages?)\b/i,
};

export function includedClauses(brief) {
  return brief
    .replace(
      /\b(?:generative ai|gen[ -]?ai|ai|ml|artificial intelligence|machine learning|chatbots?|llms?) (?:is |are )?(?:not (?:allowed|permitted|supported|needed|required|in scope)|prohibited|disabled|forbidden|out of scope)\b/gi,
      " "
    )
    .replace(
      /\b(?:no|without|exclude) (?:ai|chatbots?|transfers?|payments?) (?:in|for|on)\b/gi,
      " "
    )
    .replace(
      /\b(?:(?:money|funds?|online) )?(?:transfers?|payments?) (?:are |is )?(?:not (?:allowed|permitted|supported|required|needed)|disabled|forbidden|prohibited)\b/gi,
      " "
    )
    .split(
      /[.!?;\n]+|,\s*(?=just|send|use|provide|include|add|only|build|require)|\b(?:but|however)\b/i
    )
    .filter(
      (part) =>
        !/\b(out of scope|next year|next quarter|future (?:work|phase|release|feature|version)|postponed|deferred|not (?:needed|required|necessary|in scope))\b/i.test(
          part
        )
    )
    .map(
      (part) =>
        part.split(
          /\b(?:no|not|cannot|can['’]t|without|exclude\w*|avoid|don['’]t|doesn['’]t)\b/i
        )[0]
    );
}

export function requestedFeatures(scope) {
  return Object.keys(keywords).filter((key) => keywords[key].test(scope));
}

function localPlan(brief) {
  const usage = brief.match(
    /^([^.!?\n]{1,60}?)\s+(?:will use|uses?|needs?|wants?)\s+(.{1,60}?)\s+to\b/i
  );
  const named = brief.match(
    /\b(?:called|named|product:|build|design)\s+([^.?!\n,]{1,60}?)(?=\s+(?:for|to|that|where)\b|[.?!\n,]|$)/i
  );
  const actor =
    usage?.[1] ||
    brief.match(
      /\b(?:users:|for)\s+([^.!?\n,]{1,50}?)(?=\s+(?:to|who)\b|[.?!\n,]|$)/i
    )?.[1] ||
    "Users";
  const candidate = usage?.[2];
  const system =
    candidate && !/^to\b/i.test(candidate)
      ? candidate
      : named?.[1] || "Untitled project";
  const features = requestedFeatures(includedClauses(brief).join(" "));
  return { actor: actor.trim(), system: system.trim(), features };
}

function grounded(brief, plan) {
  return (
    plan &&
    Object.keys(plan).length === 3 &&
    [plan.actor, plan.system].every(
      (s) => typeof s === "string" && s.trim() && brief.includes(s)
    ) &&
    Array.isArray(plan.features) &&
    plan.features.every(
      (f) => typeof f === "string" && Object.hasOwn(keywords, f)
    ) &&
    new Set(plan.features).size === plan.features.length
  );
}

async function completion(response) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += done ? "\n\n" : value;
      const frames = pending.split(/\r?\n\r?\n/);
      pending = frames.pop();
      for (const frame of frames) {
        const event = frame.match(/^event:\s*(\w+)/m)?.[1];
        if (event === "error")
          return /quota|rate.limit/i.test(frame) ? "quota" : null;
        if (event === "complete") {
          const data = JSON.parse(frame.match(/^data:\s*(.*)$/m)?.[1]);
          return Array.isArray(data) && data.length === 1 ? data[0] : null;
        }
      }
      if (done || pending.length > 64000) return null;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export async function generate(brief, signal) {
  signal?.throwIfAborted();
  if (brief.trim().length < 10) {
    return {
      plan: localPlan(brief.trim()),
      source: "local",
      reason: "Brief too short for the model.",
    };
  }
  const deadline = AbortSignal.timeout(50000);
  const options = {
    signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
  };
  let reason = "The model is unavailable.";
  try {
    const job = await fetch(endpoint, {
      ...options,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: [brief] }),
    });
    if (job.ok) {
      const { event_id: id } = await job.json();
      if (typeof id === "string" && /^[\w-]{1,128}$/.test(id)) {
        const result = await fetch(endpoint + "/" + id, options);
        if (result.ok) {
          const plan = await completion(result);
          signal?.throwIfAborted();
          if (plan === "quota")
            return {
              plan: localPlan(brief.trim()),
              source: "local",
              reason: "Shared GPU quota reached.",
            };
          if (grounded(brief, plan)) return { plan, source: "model" };
          reason = "The model did not return a verifiable plan.";
        }
      }
    }
  } catch {
    signal?.throwIfAborted();
    if (deadline.aborted) reason = "The model timed out.";
  }
  return { plan: localPlan(brief.trim()), source: "local", reason };
}
