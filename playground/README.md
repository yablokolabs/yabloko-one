# FDE playground

[Open the editor](https://fde.yablokolabs.com) to turn an English product brief into an editable diagram. Name the users, the product and what it must do. Use fictional data.

> Travel agents use Trip Atlas to organise bookings. Provide a web portal. Store booking records in a database.

## Where the brief goes

Choosing an example loads a prepared graph. Editing, undo, redo and export run in the browser. Reloading clears the in-memory history. Download SVG or PNG to keep the layout, or export Mermaid to edit the flowchart text elsewhere.

**Generate diagram** sends valid briefs of 10 or more characters after trimming to the [public Hugging Face Space](https://huggingface.co/spaces/yablokolabs/Yabloko-FDE), including during local preview. Briefs of 2–9 characters such as `AI in HR` or `Retail` stay in the browser. Include at least one letter. Keep personal information, private designs and customer records out of the demo. For remote requests, the browser omits cookies and the referrer but sends the full brief.

The Space accepts 10 to 2,400 characters. It rejects reserved chat markers, then runs [Yabloko-FDE-4B](https://huggingface.co/yablokolabs/Yabloko-FDE-4B) on shared ZeroGPU hardware. The browser submits a Gradio job, follows its event stream and ignores heartbeat events. Both the Space and the browser check that the actor and system occur in the brief and that the selected features are known and unique.

Check the source label above the diagram.

| Label | What produced the plan |
| --- | --- |
| Example | A built-in example selected in the editor |
| Yabloko-FDE-4B | A model response that passed validation |
| Local draft | Browser rules for a short brief or after a timeout, service error, quota limit or failed validation |

One public test took about 30 seconds. Queue time varies with [ZeroGPU availability and daily quota](https://huggingface.co/docs/hub/spaces-zerogpu). The browser waits up to 50 seconds for submission and completion together. Switching to a local draft cannot retract a brief already submitted. Cancel stops the browser from applying the result.

## Choosing a workflow

**+ design rules** means the browser added assumptions to a model response, example or local draft. It matches the task across industries. `AI for retail demand forecasting` suggests a prediction workflow. `Insurance wants AI to extract invoice data` suggests document processing. The model weights and output format are unchanged.

[Open the healthcare example](https://fde.yablokolabs.com/?example=healthcare). The brief `healthcare adopting AI` assumes a staff assistant. Care teams sign in, ask questions and review drafts that cite approved care guidelines. The diagram includes quality checks and an audit log of redacted events. It assumes no access to patient records or automated clinical decisions.

Use **Assumed workflow** to choose a staff assistant, prediction and analysis, document processing, model training, public guidance only, or guidance and personal services. Changing the selection rebuilds the draft locally. Undo restores your edits.

A bare industry name such as `Retail` can suggest request intake, handling and human review without AI or a database. An explicitly simple tool can keep just two nodes. If the editor asks for more detail, add a user, an action and the data involved.

## Banking scope

[Open the banking example with AI assistance](https://fde.yablokolabs.com/?example=banking). A vague brief like `a bank` assumes read-only account access. The editor adds AI only when requested. In the proposed design the assistant can read approved guidance and cannot access accounts or initiate payments.

Use the scope selector to choose public guidance only, read-only account access or account access with transfers. The transfer path shows the customer confirming the payee and amount, a risk check and the payment service posting the transfer. See the [OWASP transaction authorisation guidance](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html). The diagram makes no claim of regulatory compliance.

## Public and personal services

[Open the public service example](https://fde.yablokolabs.com/?example=public-services). An AI brief that asks for FAQs only uses public guidance and omits sign-in and private records.

The assistant reads approved information. When a brief also requests protected records, users access them through a separate authenticated service. A read-only request omits the write path. Review the proposed controls before implementation.

The review dialog links to the [UK Government AI Playbook](https://www.gov.uk/government/publications/ai-playbook-for-the-uk-government), [NIST digital identity risk management](https://pages.nist.gov/800-63-4/sp800-63/dirm/) and [OWASP guidance on excessive agency](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/). The diagram is a starting point for a design review. Confirm the jurisdiction, legal obligations, service impact, data boundaries and escalation process. A graph cannot establish whether security controls are implemented or effective.

## Local preview and tests

Run these commands from the repository root with Python 3.12 and Node.js 22. The static preview and the independent test suites below need no package installation or GPU.

```sh
npm --prefix playground start
```

Open [the local editor](http://127.0.0.1:4382). In another terminal, run the model contract tests, the Space input and output checks, and the graph and event stream tests independently.

```sh
python3 -m unittest discover -s tests
python3 -m unittest discover -s playground/tests
npm --prefix playground test
```

The JavaScript tests use a local HTTP server for the Gradio protocol. They exercise success, cancellation and fallback without using the public GPU.

### Build and check the browser editor

Install the build and test dependencies once. If you have Chromium, set `BROWSER_PATH` to its executable and skip the browser download.

```sh
npm --prefix playground install --no-package-lock
(cd playground && npx playwright install chromium)
```

Build before running Playwright, even when you target the deployed editor. The bundle test opens `playground/dist/index.html` directly from disk. It checks that the graph, examples and Mermaid source work without an HTTP server.

```sh
npm --prefix playground run build
npm --prefix playground run test:browser -- bundle.spec.cjs
```

The editor tests use the preview on port 4382 by default. Keep `npm --prefix playground start` running for the source preview. To exercise the production bundle over HTTP instead, stop the source preview and serve the build in its place.

```sh
python3 -m http.server 4382 --bind 127.0.0.1 --directory playground/dist
```

Run the local browser checks from a second terminal. The filter skips both tests that can reach the public Space.

```sh
npm --prefix playground run test:browser -- --grep-invert 'real brief|pending generation'
```

The full suite includes a fictional brief and a cancellation test. Both can submit data to the public Space. Choose the local preview or the deployed editor.

```sh
npm --prefix playground run test:browser
DEMO_URL=https://fde.yablokolabs.com npm --prefix playground run test:browser
```

The generation test accepts either a model result or a local draft. Check the reported source or submit the Trip Atlas brief and look for the **Yabloko-FDE-4B** label to confirm live inference.

## Reproduce the model service

Create a Gradio Space with ZeroGPU hardware. Stage just the Space entry point, validation code, dependency pins, Space metadata, shared model code and licence files. Run from the repository root.

```sh
stage=$(mktemp -d)
cp playground/space/app.py playground/space/service.py playground/space/requirements.txt playground/space/README.md "$stage/"
cp release.py train.py fde.py LICENSE NOTICE "$stage/"
ls -l "$stage"
```

Upload the contents of that directory to the root of the new Space. The Space README defines Python and Gradio versions. The app loads the base model and tokenizer at the revision in `release.py`. It reads the adapter on CPU before moving the model to CUDA under ZeroGPU. Only inference requests a GPU allocation. The Space serves one inference at a time. It requests 30 seconds of GPU time for a generation. Queue time is separate.

Once the Space is running, test the brief directly in Gradio. Expect a JSON object with `actor`, `system` and `features`. For a new Space, update the endpoint in `playground/public/generate.js`, the test endpoint in `playground/tests/generate.test.mjs` and the allowed connection origin in `playground/build.mjs`. Rebuild the editor after updating these values.

## Static deployment

The Cloudflare Worker serves `playground/dist` at [fde.yablokolabs.com](https://fde.yablokolabs.com). The build bundles the JavaScript with esbuild and embeds the script, stylesheet, fonts and logo in one HTML file. It writes the matching content security policy to `dist/_headers`. The policy uses SHA-256 hashes for the inline script and stylesheet. It permits embedded fonts and images, blob images for export and network connections to the Space.

Build and deploy both files together. Editing the generated script or stylesheet changes its hash and can block the page. Python's local preview does not apply Worker headers. Check the deployed headers and submit a fictional brief from the public origin after a change.

```sh
npm --prefix playground run build
wrangler deploy --config playground/wrangler.toml
curl -I https://fde.yablokolabs.com/
```
