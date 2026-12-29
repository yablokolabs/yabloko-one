"""Synthetic business briefs for selecting the smallest requested architecture."""

from random import Random

FEATURES = (
    "web",
    "mobile",
    "api",
    "database",
    "files",
    "queue",
    "partner",
    "review",
    "notifications",
)

SYSTEM = (
    'Read the English business brief. Return only JSON with keys "actor", "system", '
    '"features". Copy the primary user group and product name exactly as written. '
    "The backend is implicit. List only required features, once each in this order: "
    "web (browser), mobile (native app), api (explicit client API), database "
    "(persistent records), files (stored attachments), queue (background worker), "
    "partner (external business integration), review (human approval), notifications "
    "(outbound email, SMS or push). Ignore exclusions and future plans. "
    "Use [] if none are required. Do not infer extra infrastructure from scale."
)

# Fictional businesses. Every product occurs under several different scopes.
_CASES = (
    ("Caterers", "Event Desk", "prepare estimates for wedding receptions"),
    ("Library staff", "Loan Manager", "handle requests to renew library loans"),
    ("Warehouse clerks", "Stock Pilot", "flag damaged shipments at receiving"),
    ("Store managers", "Shift Planner", "arrange cover for weekend shifts"),
    ("Mechanics", "Garage Quote", "price repairs before ordering spare parts"),
    ("Designers", "Print Studio", "prepare short print runs for local shops"),
    ("Hiring teams", "Interview Desk", "coordinate interview slots across offices"),
    ("Tour operators", "Route Builder", "plan private tours for visiting groups"),
    ("Installers", "Roof Estimate", "estimate solar panel costs for a house"),
    ("Venue owners", "Hall Booking", "handle enquiries for conference dates"),
    ("Event organisers", "Badge Maker", "prepare visitor badges for trade shows"),
    ("Site engineers", "Safety Log", "report damaged equipment at building sites"),
    ("Fleet managers", "Fuel Check", "review fuel expenses for delivery vans"),
    ("Farmers", "Harvest Planner", "forecast the next crop yield"),
    ("Office assistants", "Supply Request", "request stationery for local branches"),
    ("Facilities teams", "Room Setup", "plan seating for training sessions"),
    ("Dispatchers", "Courier Board", "schedule collections from small businesses"),
    ("Students", "Course Picker", "compare elective course combinations"),
    ("Property agents", "Viewing Desk", "arrange apartment viewings"),
    ("Teachers", "Lesson Kit", "create exercises for language classes"),
    ("Builders", "Material Calculator", "estimate brick quantities for new walls"),
    ("Workshop leads", "Bench Planner", "assign assembly work to technicians"),
    ("Support agents", "Return Desk", "process returns for online orders"),
    ("Sales reps", "Deal Sheet", "calculate discounts on wholesale orders"),
    ("Producers", "Studio Planner", "schedule rehearsal time for performers"),
    ("Florists", "Bloom Counter", "price custom bouquets for events"),
    ("Coaches", "Practice Planner", "plan drills for a youth team"),
)

_OPENINGS = (
    "{actor} use {system} to {goal}.",
    "Design {system} for this workflow. {actor} need to {goal}.",
    "{actor} want to {goal}. Build a tool named {system}.",
    "Our product is called {system}. Its users, {actor}, need to {goal}.",
    "Product name: {system}. Main users: {actor}. They must be able to {goal}.",
    "We have a team of eight. {actor} will use {system} to {goal}.",
    "When work peaks at 500 requests per hour, {actor} still need to {goal} using {system}.",
    "Plan a small first release of {system}. {actor} will use it to {goal}.",
)

# Each clause describes one independently requested capability.
_REQUESTS = {
    "web": (
        "Provide a browser dashboard.",
        "They work through a website.",
        "Offer a web portal.",
        "Let staff open it in a desktop browser.",
    ),
    "mobile": (
        "Provide a native phone app.",
        "Ship an Android client.",
        "Include an iPhone app.",
        "Offer a mobile app for field work.",
    ),
    "api": (
        "Expose a REST API for client software.",
        "Offer a public JSON API.",
        "Client applications need an HTTP endpoint.",
        "Support API access for scripts.",
    ),
    "database": (
        "Keep searchable records for one year.",
        "Save each entry in a database.",
        "Retain a queryable history of all requests.",
        "Store the records across sessions.",
    ),
    "files": (
        "Retain attached PDFs.",
        "Keep uploaded photos for later download.",
        "Store supporting documents.",
        "Archive the original file attachments.",
    ),
    "queue": (
        "Queue work for a background worker.",
        "Process requests asynchronously.",
        "Run each task in the background.",
        "Accept jobs now and process them later.",
    ),
    "partner": (
        "Sync with a third-party CRM.",
        "Check identifiers with a third-party directory.",
        "Forward results to an external ERP.",
        "Check each entry against a vendor system.",
    ),
    "review": (
        "A manager must approve each result.",
        "Get human sign-off before completion.",
        "Require a manual approval step.",
        "Route exceptions to a supervisor for a decision.",
    ),
    "notifications": (
        "Email the requester on completion.",
        "Send an SMS with the outcome.",
        "Push an alert to the requester.",
        "Send confirmation emails.",
    ),
}

_EXCLUSIONS = {
    "web": "Leave the browser version for next year.",
    "mobile": "A phone app is out of scope.",
    "api": "No client API is needed.",
    "database": "Do not keep a database of requests.",
    "files": "Exclude document uploads.",
    "queue": "No background jobs are required.",
    "partner": "External integrations are a future option.",
    "review": "There is no manual approval step.",
    "notifications": "Do not send alerts.",
}

_SCOPES = (
    "",
    "web",
    "mobile",
    "api",
    "web database",
    "mobile files",
    "api queue",
    "web mobile database",
    "web review",
    "mobile notifications",
    "api partner",
    "web files database",
    "mobile database partner",
    "api database queue",
    "web files review",
    "web api database partner",
    "mobile queue partner notifications",
    "web mobile database review",
    "api files queue partner",
    "web database notifications",
    "web database queue partner review",
    "mobile database files review notifications",
    "web mobile api database queue notifications",
    "web database files queue review notifications",
    "api database files queue partner review notifications",
    "web mobile database partner notifications",
    "web database files partner",
    "mobile database queue",
    "api queue notifications",
    "web queue review notifications",
    "web api files queue",
    "mobile api database partner review",
    "web mobile api database files queue partner review notifications",
    "database",
    "queue partner",
    "web database review notifications",
)


def _example(brief, actor, system, features):
    selected = features.split()
    unknown = set(selected).difference(FEATURES)
    if unknown:
        raise ValueError(f"Unknown requirements: {unknown}")
    return brief, {
        "actor": actor,
        "system": system,
        "features": [f for f in FEATURES if f in selected],
    }


def train():
    """Return 216 repeatable briefs with different feature sets per business."""
    rng = Random(817)
    examples = []
    for index, (actor, system, goal) in enumerate(_CASES):
        openings = list(_OPENINGS)
        rng.shuffle(openings)
        for offset, opening in enumerate(openings):
            scope = _SCOPES[(index * len(openings) + offset) % len(_SCOPES)]
            selected = scope.split()
            clauses = [rng.choice(_REQUESTS[f]) for f in selected]
            excluded = [f for f in FEATURES if f not in selected]
            if excluded and (len(selected) <= 1 or rng.random() < 0.65):
                clauses.append(_EXCLUSIONS[rng.choice(excluded)])
            if not selected:
                clauses.append("Limit the design to the core service. Return results directly.")
            rng.shuffle(clauses)
            intro = opening.format(actor=actor, system=system, goal=goal)
            examples.append(_example(" ".join([intro, *clauses]), actor, system, scope))
    rng.shuffle(examples)
    return examples


def evaluation():
    """Separately authored scenarios with products absent from training."""
    return [
        _example(
            "Bakers scale recipes in Dough Ratio. Just calculate ingredient amounts and return "
            "the answer. No storage, communications or interface work is in scope.",
            "Bakers",
            "Dough Ratio",
            "",
        ),
        _example(
            "The coastal rescue charity wants Tide Timer. Lifeguards need an iOS application "
            "to calculate duty lengths offline. No browser version or saved history.",
            "Lifeguards",
            "Tide Timer",
            "mobile",
        ),
        _example(
            "Put a browser calculator called Fare Window on the depot intranet. Ticket clerks "
            "type a distance and see a price. There is no database or login requirement.",
            "Ticket clerks",
            "Fare Window",
            "web",
        ),
        _example(
            "Build Tax Band. Payroll teams call its REST endpoint from a spreadsheet to "
            "classify a figure. Reply in the same request. No background processing.",
            "Payroll teams",
            "Tax Band",
            "api",
        ),
        _example(
            "Sellers list used instruments through the Resale Booth website. Keep the listing "
            "details searchable, save several photos per item and require a moderator to "
            "approve each advert. No email or text messages.",
            "Sellers",
            "Resale Booth",
            "web database files review",
        ),
        _example(
            "Parcel Monitor is for Shop owners. Their Android app should look up live tracking "
            "information from a courier's system. No approval step. Keep nothing locally.",
            "Shop owners",
            "Parcel Monitor",
            "mobile partner",
        ),
        _example(
            "We receive large spreadsheets from Import staff through the Manifest Gate API. "
            "Keep the source files, enqueue validation so the client can disconnect, then "
            "email a summary. Do not retain a row history.",
            "Import staff",
            "Manifest Gate",
            "api files queue notifications",
        ),
        _example(
            "Our theatre calls the product Seat Swap. Subscribers can swap seats from the "
            "website or a native phone app. Retain the swap history and text both parties.",
            "Subscribers",
            "Seat Swap",
            "web mobile database notifications",
        ),
        _example(
            "The first version of Grain Grade lets Mill operators upload grain samples as "
            "images from a tablet app. Save those images. A quality officer must approve "
            "each grade, then issue a push notification to the operator.",
            "Mill operators",
            "Grain Grade",
            "mobile files review notifications",
        ),
        _example(
            "Procurement analysts need Tender Bridge to take bids via an API, store bid data "
            "for five years and check company details with a third-party registry. Hold the "
            "bid until a buyer approves it. A dashboard might come next year.",
            "Procurement analysts",
            "Tender Bridge",
            "api database partner review",
        ),
        _example(
            "Call it Sound Batch. Podcasters submit audio using a web form. Preserve the "
            "original recordings and let workers encode them after the request completes. "
            "An external distribution platform receives each episode. Email the creator when done.",
            "Podcasters",
            "Sound Batch",
            "web files queue partner notifications",
        ),
        _example(
            "We want a rota tool named Cover Link. Volunteers submit availability in a "
            "browser. Persist the rota for the whole season. A coordinator accepts or rejects "
            "each shift. When accepted, send the volunteer an SMS.",
            "Volunteers",
            "Cover Link",
            "web database review notifications",
        ),
        _example(
            "Survey crews use Plot Capture on Android phones. Store coordinates for each parcel, "
            "keep the uploaded maps and defer boundary calculations to a background worker. "
            "Mapping providers are explicitly excluded.",
            "Survey crews",
            "Plot Capture",
            "mobile database files queue",
        ),
        _example(
            "At month end, Finance clerks need to submit batches to Ledger Relay through a "
            "browser or via a client API. Keep an audit trail of entries and deliver them "
            "asynchronously to a vendor accounting package. No human sign-off.",
            "Finance clerks",
            "Ledger Relay",
            "web api database queue partner",
        ),
        _example(
            "Our next release is Seed Box. Gardeners record sowing dates on a website, "
            "reopen past entries and export a list immediately. Native apps are postponed.",
            "Gardeners",
            "Seed Box",
            "web database",
        ),
        _example(
            "Please sketch Code Check, used by Retail assistants to validate a coupon against "
            "an external loyalty service via a browser. A high traffic forecast does not "
            "change the requirement for an immediate reply without storage.",
            "Retail assistants",
            "Code Check",
            "web partner",
        ),
        _example(
            "Customers request custom labels through the Label Run web page. Store order "
            "records and original artwork. A person checks every proof before production. "
            "Print jobs run in the background and the customer gets an email at dispatch.",
            "Customers",
            "Label Run",
            "web database files queue review notifications",
        ),
        _example(
            "For Ramp Signal, Airline crews need both a native mobile client and a web "
            "console. Obtain gate updates from the airport's external feed. Forward gate "
            "changes to crew members as push alerts, without a permanent log.",
            "Airline crews",
            "Ramp Signal",
            "web mobile partner notifications",
        ),
        _example(
            "Design a tool called Container Register for Waste contractors to maintain a queryable "
            "register of container locations. Their software needs a read and write HTTP API. "
            "Defer the operator portal until next quarter.",
            "Waste contractors",
            "Container Register",
            "api database",
        ),
        _example(
            "Stamp Check is a service where Collectors submit scans over a JSON API. Retain "
            "the uploaded scans and have a specialist verify each item manually before "
            "returning its grade. A mobile client is outside this contract.",
            "Collectors",
            "Stamp Check",
            "api files review",
        ),
    ]
