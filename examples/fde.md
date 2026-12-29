# Workshop Flow — architecture draft

## System context

```mermaid
flowchart LR
actor["Garage owners · Person"]
reviewer["Reviewer · Person"]
notify["Notification provider · External system"]
system["Workshop Flow · Software system"]
actor -->|Submits requests| system
reviewer -->|Records decisions| system
system -->|Requests delivery via HTTPS| notify
```

## Containers

```mermaid
flowchart LR
actor["Garage owners · Person"]
reviewer["Reviewer · Person"]
notify["Notification provider · External system"]
subgraph boundary["Workshop Flow · Software system"]
app["Application service · Processes requests"]
web["Browser app · Captures requests"]
db["Relational database · Stores records"]
files["Object storage · Holds files"]
end
actor -->|Enters details| web
web -->|Submits via HTTPS| app
app -->|Reads and writes via SQL over TLS| db
app -->|Stores and retrieves files via HTTPS| files
reviewer -->|Approves or rejects via HTTPS| app
app -->|Requests delivery via HTTPS| notify
```

**Key** — Arrows point from the initiator to the destination. The boundary encloses applications and data stores. People and external systems sit outside it.

## Design assumptions

The design starts with one application service. The proposed protocols, storage types and division of work need technical review. Deployment and capacity planning are separate decisions.

## Questions for review

- Who can submit or change a request, and how is access verified?
- What peak request rate, response time and outage duration are acceptable?
- What retention, deletion and recovery rules apply to stored data?
- Who can approve each request, and how are decisions recorded?
- Which channels can recipients use, and how do they opt out?

Based on the C4 model's [system context](https://c4model.com/diagrams/system-context), [container](https://c4model.com/diagrams/container) and [notation](https://c4model.com/diagrams/notation) guidance.
