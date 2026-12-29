"""Turn a validated FDE plan into two editable C4-style Mermaid views."""

import re


def _label(value: str) -> str:
    # Keep model text out of Markdown and Mermaid syntax, including directives.
    words = re.sub(r"[^\w .'-]|_", " ", value)
    cleaned = " ".join(words.split()).strip(" .'-")
    if not cleaned:
        raise ValueError("Diagram labels must contain letters or numbers")
    return cleaned[:96]


def render(plan: dict) -> str:
    """Produce a Markdown draft. Only the actor and system labels are dynamic."""
    actor, system = _label(plan["actor"]), _label(plan["system"])
    features = set(plan["features"])
    people = [f'actor["{actor} · Person"]']
    context = [
        f'system["{system} · Software system"]',
        "actor -->|Submits requests| system",
    ]
    inside = ['app["Application service · Processes requests"]']
    flows = []
    questions = [
        "Who can submit or change a request, and how is access verified?",
        "What peak request rate, response time and outage duration are acceptable?",
    ]

    if "web" in features:
        inside.append('web["Browser app · Captures requests"]')
        flows.extend(["actor -->|Enters details| web", "web -->|Submits via HTTPS| app"])
    if "mobile" in features:
        inside.append('mobile["Mobile app · Captures requests"]')
        flows.extend(["actor -->|Enters details| mobile", "mobile -->|Submits via HTTPS| app"])
    if "api" in features:
        people.append('client["Client application · External system"]')
        context.append("client -->|Submits requests via HTTPS| system")
        flows.extend(
            [
                "actor -->|Initiates request| client",
                "client -->|Calls public API via HTTPS| app",
            ]
        )
    if not flows:
        flows.append("actor -->|Submits request| app")
        questions.append("Which interface should people use to submit requests?")

    if "database" in features:
        inside.append('db["Relational database · Stores records"]')
        flows.append("app -->|Reads and writes via SQL over TLS| db")
    if "files" in features:
        inside.append('files["Object storage · Holds files"]')
        flows.append("app -->|Stores and retrieves files via HTTPS| files")
    if features & {"database", "files"}:
        questions.append("What retention, deletion and recovery rules apply to stored data?")
    if "queue" in features:
        inside.extend(
            [
                'queue["Message queue · Buffers jobs"]',
                'worker["Worker service · Runs jobs"]',
            ]
        )
        flows.extend(
            [
                "app -->|Publishes jobs via AMQP over TLS| queue",
                "queue -->|Delivers jobs via AMQP over TLS| worker",
            ]
        )
        questions.append("Which jobs can be retried safely, and who handles repeated failures?")
    if "review" in features:
        people.append('reviewer["Reviewer · Person"]')
        context.append("reviewer -->|Records decisions| system")
        flows.append("reviewer -->|Approves or rejects via HTTPS| app")
        questions.append("Who can approve each request, and how are decisions recorded?")
    processor = "worker" if "queue" in features else "app"
    if "partner" in features:
        people.append('partner["Partner · External system"]')
        context.append("system -->|Exchanges records via HTTPS| partner")
        flows.append(f"{processor} -->|Exchanges records via HTTPS| partner")
        questions.append(
            "Which fields may leave the system, and what happens if the partner is offline?"
        )
    if "notifications" in features:
        people.append('notify["Notification provider · External system"]')
        context.append("system -->|Requests delivery via HTTPS| notify")
        flows.append(f"{processor} -->|Requests delivery via HTTPS| notify")
        questions.append("Which channels can recipients use, and how do they opt out?")

    def diagram(lines):
        return "\n".join(["```mermaid", "flowchart LR", *people, *lines, "```"])

    containers = [
        f'subgraph boundary["{system} · Software system"]',
        *inside,
        "end",
        *flows,
    ]
    checks = "\n".join("- " + q for q in questions)
    return f"""# {system} — architecture draft

## System context

{diagram(context)}

## Containers

{diagram(containers)}

**Key** — Arrows point from the initiator to the destination. The boundary encloses applications and data stores. People and external systems sit outside it.

## Design assumptions

The design starts with one application service. The proposed protocols, storage types and division of work need technical review. Deployment and capacity planning are separate decisions.

## Questions for review

{checks}

Based on the C4 model's [system context](https://c4model.com/diagrams/system-context), [container](https://c4model.com/diagrams/container) and [notation](https://c4model.com/diagrams/notation) guidance.
"""
