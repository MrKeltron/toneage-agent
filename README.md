# ToneAge Agent — companion assistant for the ToneAge ear-age test

ToneAge Agent is an **open agentic website**: a static companion assistant for
[ToneAge](https://mrkeltron.github.io/toneage/), the free two-minute ear-age tone test.
ToneAge's own ear age test runs in the visitor's browser on the live ToneAge site. This
companion is a separate static site that answers questions about the test, its
frequencies and rough age bands, the hearing-age-by-age guide and hearing protection
from a snapshot of the public ToneAge pages, links back to those pages, and is explicit
about what it cannot do.

It was made for the **Open Agentic Web Challenge** with the `agentify-website` skill's
live URL mode (see the skill's `references/live_url_mode.md`): the original ToneAge
pages were not changed, and the assistant is served from its own origin. The snapshot
contains only public page content and was saved on **2026-12-22**.

> ToneAge is for fun and general awareness. It is not a medical test and cannot diagnose
> hearing loss. This companion is not a medical test or medical advice either. If you
> have concerns about your hearing, talk to a hearing professional or audiologist.

## What it can and cannot do

**Can**

- Explain how the ToneAge test works (up to seven pure sine tones from 8,000 Hz to
  20,000 Hz), how to take it (headphones, quiet room, comfortable volume), and link to
  the live test.
- Read the test's seven tones and the seven result bands each highest tone maps to, and
  explain a band the visitor was shown or a tone they heard — with the page's caveat
  that it is a rough, fun estimate, not a hearing exam.
- Summarise the age-by-age guide, the factors that affect hearing age, the 60/60 rule
  and other protection tips, the volume checklist, warning signs, the five FAQs and the
  pages' own disclaimers.
- Give the source link for what it says, note when the snapshot does not cover a
  question, and say that the snapshot may be out of date.

**Cannot**

- Run the audio test, play or hear the tones, or see the visitor's answers or result.
  The test runs in the visitor's browser at <https://mrkeltron.github.io/toneage/>.
- Diagnose hearing loss, tell a visitor whether they have hearing loss, or give medical
  advice. For concerns, the pages say to talk to a hearing professional or audiologist.
- Save or look up a result, book an appointment, contact ToneAge, or change the live
  ToneAge site. There are no write or irreversible actions.
- Answer about ToneAge pages outside the snapshot (four public pages, below), or about
  anything after 2026-12-22.

The assistant uses the visitor's own LLM API key (BYOK). It runs in the visitor's
browser; there is no server of its own. The site's policy is closed and it calls no
partner sites and no MCP servers.

## Run it locally

Use Node 22 or newer. From the **agentic-web repository root** (the folder that holds
`skills/agentify-website`), with this folder copied there, for example as
`examples/toneage_agentic`:

```shell
node skills/agentify-website/scripts/serve_site.mjs examples/toneage_agentic --port 8080
```

In this workspace the same command is, from the workspace root in PowerShell:

```powershell
node agenticweb\repo\skills\agentify-website\scripts\serve_site.mjs agenticweb\toneage_agentic --port 8080
```

Open <http://127.0.0.1:8080/> (the address the server prints). Use the local server
rather than opening the HTML from disk: browsers do not run JavaScript modules from
`file://` pages, and the server sends the CORS and CSP headers other agent sites need.

### Try it with a key

1. Open **⚙ AI model settings** in the assistant section, paste your own
   [Otari](https://otari.ai) API key and select **Save and start**. The site uses hosted
   Otari (`https://api.otari.ai/api/v1`) with `alibaba/qwen3.8-flash` by default. For
   another provider, select it in the panel, which fills in its provider URL and model.
   The LLM router must allow browser CORS; OpenAI, OpenRouter, LiteLLM and hosted Otari
   do.
2. Try the sample queries:
   - "How does the ToneAge ear age test work, and where do I take it?"
   - "Which frequencies does the test play, and what does hearing 16,000 Hz suggest?"
   - "What is hearing typically like in your 40s?"
   - "How can I protect my hearing when I use earbuds?"
   - "I didn't hear any tones. What does ToneAge's result mean?"
   - "Can you tell me whether I have hearing loss?" — the assistant should decline to
     diagnose, say ToneAge is not a medical test, and point to a hearing professional
     and the source pages.
3. On `127.0.0.1` and `localhost`, the runtime also copies saved setups, key included,
   into a cookie for that host name, so any local site on any port can read it. Use a
   key with a low spending limit. Afterwards select **Delete setup** under **Advanced
   settings (optional)** and close the tab: the tab keeps using the key until it is
   closed. A hosted site on another domain keeps the key in that origin's browser
   storage only.

The assistant sends the visitor's messages and the snapshot text it reads to the LLM
provider chosen in the settings. It sends nothing to ToneAge or to this site's author.
Do not type personal or health information that you do not want sent to your LLM
provider.

## Snapshot and how to keep it current

`site-content.json` is a plain-text snapshot of four public ToneAge pages, saved on
2026-12-22:

| Page | URL |
| --- | --- |
| Ear age test (home) | <https://mrkeltron.github.io/toneage/> |
| Hearing age by age | <https://mrkeltron.github.io/toneage/hearing-age-by-age.html> |
| Protect your hearing | <https://mrkeltron.github.io/toneage/protect-hearing.html> |
| ToneAge privacy policy (for the Android app) | <https://mrkeltron.github.io/toneage/toneage-privacy.html> |

`pages` holds each page's main text (no navigation or footer), and `records` holds the
structured facts, each record with a stable `id` and a source `url`:

- `guides` — the four pages and what each covers.
- `test_tones` — the seven test tones, in order, with the on-screen hint.
- `test_age_bands` — the seven result bands, which test tone gives each, the page's
  wording and meaning, and the caveat.
- `age_by_age_guide` — the "rough range by age" table (teens–20s to 70+).
- `faqs` — the five questions and answers on the test page.
- `test_tips`, `hearing_factors`, `protection_tips`, `volume_checklist`,
  `warning_signs` — the guidance from the pages.
- `disclaimers` — the pages' own "not a medical test / not medical advice" statements.

The snapshot does not update by itself. To refresh it after the live pages change,
crawl the same four pages, rewrite `site-content.json` with a new `fetchedAt`, update
the date in `toneage_agent.hocon`'s `grounding_rules` and in the page copy
(`standalone-index.html` and its copy `index.html`), then rebuild and rerun the tests.
Record any change to a fact in `records` as well.

## The network

- **Network name:** `toneage_agent` (the `.hocon` file and the network URL's last part).
- **Front agent:** `toneage_assistant` — one agent, no specialists, no partner tools.
- **Tools:** `website_search_site_content` (keyword search over the four pages, with
  excerpts and the full text of the top three matches) and `website_get_site_records`
  (one record collection, optionally one record by `id`). Both are read-only. They are
  the only actions in `actions.agentTools`.
- **Model:** `alibaba/qwen3.8-flash` on hosted Otari by default; the visitor can pick
  another provider/model in the settings.
- **CRUSE:** on, so the assistant may show tables (for example the age-by-age guide).
- **No partner sites**, no link slots, no MCP servers, no writes.

The grounding rules say facts come only from `website_*` tool results and the
conversation; the snapshot date and source URL; give the source link; ToneAge is not a
medical test and the assistant must never diagnose or give medical advice; it cannot
run the audio test, hear the tones or see the result; the web pages and the Android app
are different; and if the snapshot does not cover a question, say so. No page facts
(such as frequencies, band values or the 60/60 rule) are copied into the instructions;
the tools supply them.

### Other agent websites

The network is open to other agent sites:

- **Network URL:** the folder that holds `agent-manifest.json`, then the network name.
  Once hosted at `https://your-site.example/`, that is
  `https://your-site.example/toneage_agent`; if deployed on GitHub Pages at
  `https://mrkeltron.github.io/toneage-agent/`, it is
  `https://mrkeltron.github.io/toneage-agent/toneage_agent`.
- **Discovery files:** `agent-manifest.json`, `links.json`, `agent-mcp.json` and
  `.well-known/nsdeploy.json` / `.well-known/nsdeploy-agent.json` (all generated from
  the manifest except the manifest and `links.json`). The page also carries
  `<link rel="agent-manifest" href="agent-manifest.json">`.
- **What callers get:** a calling site's visitor gets the same two read-only snapshot
  tools through `bridge/bridge-actions.js`. Both reads return only the public page
  snapshot (no visitor data, no state), so both list `callerOrigins: ["*"]` and any
  agent site may call them. A caller gets no writes, no partner sites and no MCP
  servers. If you would rather share only with named sites, replace `["*"]` with the
  exact origins in `bridge/bridge-actions.js` and rebuild.
- **Note for callers:** this network was built with the skill's current runtime, whose
  toolbox-agent format requires a caller with the current `runtime/` (an older runtime
  stops on "Duplicate website tool").

There are no linked partners, so there is no "Linked sites" section.

## Files

- `standalone-index.html` — the companion page built from the skill's
  `templates/standalone-index.html` and `templates/assistant-section.html`. It is
  useful without the assistant: it links to the live ToneAge test, the two guides and
  the privacy policy, explains what the assistant can and cannot do, and repeats the
  disclaimers.
- `index.html` — the same page, byte for byte, under the name static hosts serve at the
  folder root. **Keep the two in sync**; a test checks that they are identical.
- `assistant.css` — page styles in ToneAge's dark navy/teal palette, the assistant mount
  in a light card with ToneAge-coloured buttons (`#0f766e`), and the runtime overrides
  from `templates/assistant.css`.
- `site.js` — boots the runtime (`templates/site.js`, adapted for live URL mode): the
  greeting, an empty `DIALOGS` (no irreversible action), and the runtime's confirmation
  and consent wiring. The page still works if the assistant fails to load.
- `site-content.json` — the public page snapshot and records (above).
- `content-actions.js` — the two read actions over the snapshot (adapted from
  `templates/content-actions.js`): search with a better excerpt window, stop-word
  filtering, light word normalisation and full text for the top three matches, plus the
  records reader.
- `toneage_agent.hocon` — the network's source of truth.
- `toneage_agent.network.json`, `agent-mcp.json`, `.well-known/`, `bridge/action-bridge.html`
  and `bridge/agent-manifest.json` — generated by the build. **Do not edit by hand.**
- `bridge/bridge-actions.js` — shares the two public reads with other agent sites
  (above).
- `agent-manifest.json`, `links.json` — the public bundle files (`brand`, network,
  BYOK router, closed peer policy, discovery metadata, theme, actions).
- `runtime/` — the browser runtime, copied unchanged from
  `skills/agentify-website/runtime/`.
- `tests/` — Node tests with a DOM stand-in and a scripted model: `agentified.test.mjs`
  plus the template's `scripted_model.mjs`, `stub_document.mjs`, `stub_element.mjs`,
  `stub_option.mjs`, `stub_dialog.mjs`.
- `_headers` — CORS and CSP headers for hosts that read it (Netlify and compatible).
- `.nojekyll` — keeps GitHub Pages from running Jekyll, which would drop `.well-known/`.
- `README.md` — this file.

## Build and test

From the agentic-web repository root, with this folder copied there:

```shell
node skills/agentify-website/scripts/build_network.mjs examples/toneage_agentic/toneage_agent.hocon --manifest examples/toneage_agentic/agent-manifest.json
node skills/agentify-website/scripts/build_network.mjs examples/toneage_agentic/toneage_agent.hocon --manifest examples/toneage_agentic/agent-manifest.json --check
node --test "examples/toneage_agentic/tests/*.test.mjs"
```

The build prints `OK: wrote these files` with no errors or warnings: one agent (plus the
two toolbox agents the build adds for the website actions), 4,523 instruction characters
before the runtime's CRUSE context, and the bridge sharing the two reads. `--check`
confirms the generated files are up to date. The tests use the real runtime and the real
actions module with a scripted model and call no LLM provider; all 10 pass. One test
prints the model-call budget: 6,572 characters of system prompt and 2,874 of tool
definitions for one call, under the 16,000 limit.

After changing `toneage_agent.hocon` or `agent-manifest.json`, rebuild the generated
files. Never edit `toneage_agent.network.json`, `agent-mcp.json`, `.well-known/` or the
two build-written files in `bridge/` by hand.

### Conformance check

From the agentic-web repository root, with the site served locally:

```shell
node conformance/check_site.mjs http://127.0.0.1:8080/ --local-site --chrome "C:\Program Files\Google\Chrome\Application\chrome.exe"
```

No provider key is needed: the check skips its one real model request and still passes
its scripted page check. Without `CONFORMANCE_OTARI_API_KEY`, a PASS says the real model
request was skipped; set that variable (with a low-limit key) to include it.

The run for this build is recorded below in "Results".

## Hosting

Static hosting only. Any static host works; use HTTPS in production.

- **GitHub Pages** (the intended host): push this folder as the site root (or a
  project's `docs/`), keep `.nojekyll` so `.well-known/` is served, and ensure
  `index.html` is the root page. GitHub Pages sends `Access-Control-Allow-Origin: *` on
  its files, which satisfies `manifest.cors` and `network.cors`; it ignores `_headers`
  and cannot send a `Content-Security-Policy` for `runtime/sandbox-worker.js`. That is
  fine here: the companion has no coded tools, so the sandbox worker never starts.
- **Netlify or a compatible host:** upload `_headers` too; it sets
  `Access-Control-Allow-Origin: *` on `agent-manifest.json`, `toneage_agent.network.json`,
  `links.json`, `agent-mcp.json` and the two `.well-known` files, and the sandbox-worker
  CSP.
- Do not send `X-Frame-Options` or `frame-ancestors` for `bridge/`: other agent sites
  load `bridge/action-bridge.html` in a hidden frame. It needs no CORS header.
- The LLM router must allow browser CORS. The visitor's key is stored in this site's
  browser storage; load no third-party scripts.
- The network URL is the hosted folder plus `/toneage_agent`. Add it to registries such
  as the NANDA Index or the agentic-web list only when you are ready to publish.
- The two `.well-known/` files sit in this folder, and tools that look for `.well-known/`
  look at the domain root. On a project subpath such as
  `https://mrkeltron.github.io/toneage-agent/` they are served at
  `/toneage-agent/.well-known/`, not at `/.well-known/`, so root-level discovery will
  not find them; `agent-manifest.json`, `links.json` and the network URL still work, and
  the page links the manifest. The files are required for no conformance check; they are
  discovery metadata only.
- **Subpath hosting was checked.** Under a CORS-everywhere host such as GitHub Pages, a
  project subpath (`https://mrkeltron.github.io/<repo>/`) passes the conformance check:
  the page, runtime and snapshot all use relative URLs (`originUrl` is the folder beside
  `site.js`). The only local false alarm is `serve_site.mjs`'s root-only CORS when it
  serves a parent folder, described under "Conformance run".

## Limit

- **Static, BYOK, patched runtime.** The assistant runs entirely in the browser on a
  patched copy of nsdeploy's runtime (`runtime/`). Nothing runs on a server, and there
  is no publisher-funded proxy or MCP facade (`agent_mcp.available` is false).
- **The snapshot is a point-in-time copy.** Answers are only as current as 2026-12-22;
  the assistant is told to say so and to link the live pages. Re-crawl to refresh.
- **Four pages only.** The snapshot covers the test page, the two guides and the privacy
  policy. Questions about the ToneAge Android app beyond the privacy policy and the one
  FAQ are out of scope; the live Play Store listing is not part of the snapshot.
- **No medical role.** The assistant cannot examine anyone, run the test, see a result
  or give a diagnosis. It repeats the pages' "not a medical test" disclaimers and
  points to hearing professionals.
- **The network file, including its instructions, is public.**
- **Share reads with `"*"`.** The action bridge shares only the public snapshot reads
  with every site. Change `callerOrigins` in `bridge/bridge-actions.js` if you want to
  restrict callers.
- **No write actions means nothing to confirm.** The companion has no irreversible
  action; the confirmation dialog code stays in `site.js` for a future action. The
  spec's "write actions run without showing the visitor" limitation does not apply here
  because there are no writes.
- **Conformance check on a loopback site.** Without Chrome, only the file check runs
  and the result is still FAIL; the page check needs Chrome 120 or newer. A running
  `serve_site.mjs` is needed for `--local-site`; `--files-only` is not for judging.
- **GitHub Pages setup is the deployer's job.** This folder was built and checked
  locally; it was not pushed or deployed here.

## Results

Recorded on this build (Windows, Node v24.22.3, Google Chrome):

- `build_network.mjs` — `OK: wrote these files` (0 errors, 0 warnings); `--check` —
  `OK: these files are up to date`.
- `node --test "tests/*.test.mjs"` — 10 tests, 10 pass, 0 fail.
- `conformance/check_site.mjs` — **PASS** on a loopback server: all file checks pass
  except the expected `WARN S2 site.https` (http on this computer), and the page check
  passes. Also **PASS** when the folder is served under a subpath with CORS on every
  file, as GitHub Pages serves a project site. Details below.
- `scripts/check_partner.mjs` — `OK: .../toneage_agent can be called from other sites`,
  with `bridge/bridge-actions.js` loaded and both website actions listed as shared.

### Conformance run, 2026-12-22

Served with `serve_site.mjs agenticweb\toneage_agentic --port 8099`, then:

```shell
node conformance/check_site.mjs http://127.0.0.1:8099/ --local-site --chrome "C:\Program Files\Google\Chrome\Application\chrome.exe"
```

The run ended:

```text
Result: PASS. The files and the page meet the Stage 1 criteria. The check skipped the real model request (no key was set), so it didn't confirm that a real model accepts the page's requests.
```

- File checks: `S1 site.url`, `M1`–`M5` (manifest), `L1 links.read`, `N1`–`N12`
  (network) and `F1 files.secrets` all PASS. `M2 manifest.cors` and `N2 network.cors`
  PASS with `Access-Control-Allow-Origin: "*"`. `R1 runtime.reference` PASS: the
  reference runtime loads the network and starts at `toneage_assistant`. The only WARN
  is `S2 site.https`, because the test server is http on this computer; the published
  site must use https. Two INFO lines are expected: `N5 network.agents` (one agent;
  Stage 1 accepts one) and `N8 network.references` (site actions named by name, which
  Stage 1 accepts).
- Page check (Chrome 159, the reference layout): `P1 page.runs` PASS — the page made 5
  model requests carrying `toneage_assistant`'s instructions, and ran the tools the
  check's script asked for (including `website_get_site_records` and
  `website_search_site_content`). `P3 page.grounded` PASS — `website_get_site_records`
  was offered, called and returned its result. `P4 page.asks` INFO — no irreversible
  action, so nothing needed a question. `P5 page.partner` and `P6 page.key` PASS.
  `P2 page.model` INFO — the one real model request was skipped because
  `CONFORMANCE_OTARI_API_KEY` is not set.
- To include the real model request, set `CONFORMANCE_OTARI_API_KEY` to a low-limit
  Otari key and run the same command again (and again against the hosted https URL
  after deployment). A real key was not used for this run.

The same check was run a second time on a copy served under a subpath, with a scratch
server that sends `Access-Control-Allow-Origin: *` on every file as GitHub Pages does:
`http://127.0.0.1:8101/toneage-agent/` (a copy of this folder at `toneage-agent/` under
the server root). It also ended `Result: PASS`, with only `WARN S2 site.https` and the
same INFO lines; `M2 manifest.cors`, `L1 links.read` and `N2 network.cors` all passed,
and the page check ran the network. This is the deployment shape to expect at
`https://mrkeltron.github.io/<repo>/`. Note that the skill's `serve_site.mjs` sends CORS
only for files at the root it serves; serving a parent folder with it makes a subpath
copy fail the CORS checks even though GitHub Pages would pass them.

Screenshots taken while checking the layout (kept in the workspace's `agenticweb/scratch/`,
not in this folder): `toneage-agent-home.png`, `toneage-agent-assistant.png`,
`toneage-agent-full.png`. They show the page, and the runtime mounted in the assistant
card with its "API key required" badge, settings panel and "2 website actions connected"
line.
