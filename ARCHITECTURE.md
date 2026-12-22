# ToneAge Agent — architecture & setup summary

ToneAge Agent is an **open agentic website**: a static companion assistant for ToneAge, a free web ear-age tone test. It answers questions about the test from a snapshot of the public ToneAge pages and acts only through two read-only site actions. Visitors bring their own LLM API key (BYOK); there is no server of its own.

## System design

```
 visitor browser
 ┌────────────────────────────────────────────────────────────────────────────┐
 │ toneage-agent page (index.html + assistant.css)                            │
 │   ├─ assistant section  (chat UI, settings, consent-free read actions)    │
 │   ├─ site.js            (mount + greeting + confirmation dialogs)          │
 │   ├─ content-actions.js (website_search_site_content, website_get_site_records) │
 │   ├─ site-content.json  (snapshot: 4 public ToneAge pages + 11 record sets) │
 │   └─ runtime/           (reference open agentic web browser runtime)        │
 │        ├─ engine + runner  (turn loop, tool calls, max_steps=12)            │
 │        ├─ hocon parser     (toneage_agent.network.json generated from .hocon) │
 │        ├─ provider layer   (Otari / OpenRouter / Google AI Studio / Groq /   │
 │        │                    OpenAI / Anthropic / OpenAI-compatible URL)     │
 │        └─ CRUSE renderer   (tables, choices, forms, info, charts)            │
 └────────────────────────────────────────────────────────────────────────────┘
              │ HTTPS                │ HTTPS (CORS *)
              ▼                      ▼
   LLM router chosen by visitor   static host (GitHub Pages)
   (key stays in browser)         agent-manifest.json, links.json,
                                  toneage_agent.network.json, agent-mcp.json,
                                  .well-known/nsdeploy*.json,
                                  bridge/action-bridge.html + bridge-actions.js
```

- **Network:** one front agent, `toneage_assistant` (in `toneage_agent.hocon`, compiled to `toneage_agent.network.json` by the challenge skill's `build_network.mjs`). No coded tools, no MCP servers, no partner sites. `max_steps` 12; CRUSE on.
- **Tools (grounded, read-only):** `website_search_site_content` (IDF keyword search over the snapshot pages; returns full text of the top matches plus source URLs) and `website_get_site_records` (structured records: `test_tones`, `test_age_bands`, `age_by_age_guide`, `faqs`, `test_tips`, `hearing_factors`, `protection_tips`, `volume_checklist`, `warning_signs`, `disclaimers`, `guides`).
- **Grounding contract:** facts come only from tool results and the conversation; never invent; cite the source page; say when the snapshot does not cover a question; say the snapshot is from 2026-12-22. ToneAge is not a medical test; the assistant declines diagnosis, cannot run/hear the test, and points to a hearing professional.
- **Openness:** `bridge/bridge-actions.js` shares the two public snapshot reads with other agent websites (`callerOrigins: ["*"]`, reads only — the snapshot is public page content and no visitor data exists). `agent-mcp.json`, `.well-known/nsdeploy.json` and `.well-known/nsdeploy-agent.json` are generated discovery files.
- **Manifest:** `agent-manifest.json` declares the site origin, network, site actions, BYOK providers (`byok_router` Otari default; OpenRouter/Google AI Studio/Groq/OpenAI/Anthropic also supported), CORS, and CSP. `links.json` declares cross-site links (none).

## Model / tool integration

- Model work happens in the visitor's browser; the key is stored in that origin's browser storage and sent only to the router the visitor selected. Default model: `alibaba/qwen3.8-flash` on hosted Otari. Provider list & CORS notes are in `runtime/README.md` and the challenge's `docs/providers/providers.md`.
- Tool loop: the runtime sends the network instructions + tool definitions to the router; tool calls are validated, executed locally against `content-actions.js`, and results are appended as tool messages. The agent then answers, optionally with a CRUSE component (short Markdown is the default; a table is used for the tone/age-band data).
- State/memory: per-conversation message history in the page; `New chat` clears it. There is no server-side state. The snapshot is immutable per deploy (date shown to the visitor).

## Error & edge-case handling

- **No key / bad key / rate limit / CORS / provider error:** the provider layer maps HTTP errors to clear visitor messages (e.g. "The AI provider at openrouter.ai has reached its limit (HTTP 429). Wait a minute and try again, or choose another provider in AI model settings."). A failed turn does not corrupt the chat; a new message retries.
- **Tool errors:** site actions return `{ok:false, reason}` for bad input (bad collection name, missing query, unknown id); the agent is told the site refused and why and asks for what is missing.
- **Empty tool results:** the agent is instructed to say it does not know and to offer what the site does cover; it must not guess.
- **Oversized/unknown questions:** instructions require declining outside-snapshot topics and medical/legal advice.
- **No write actions:** nothing irreversible exists, so nothing needs a confirmation dialog (see conformance check INFO P4). This removes the main agentic safety risk on a public static site.
- **Secrets:** conformance `F1 files.secrets` PASS — no API key in the public files; the key is only in the visitor's browser.
- **Freshness:** snapshot date (2026-12-22) is in the page copy and in the grounding rules; `README.md` documents how to re-crawl.
- **Hosting:** GitHub Pages sends `Access-Control-Allow-Origin: *`; `.nojekyll` ensures `.well-known/` is published. Subpath hosting (`/toneage-agent/`) was tested locally and is the live layout.

## How to test / run

Requirements: Node.js 22+; Chrome/Chromium for the conformance page check; a free LLM key (OpenRouter, Google AI Studio, Groq or Otari) to try it live.

```powershell
# build network + generated files (0 errors, 0 warnings)
node "agenticweb\repo\skills\agentify-website\scripts\build_network.mjs" `
  "agenticweb\toneage_agentic\toneage_agent.hocon" `
  --manifest "agenticweb\toneage_agentic\agent-manifest.json"

# confirm generated files are current
node "agenticweb\repo\skills\agentify-website\scripts\build_network.mjs" `
  "agenticweb\toneage_agentic\toneage_agent.hocon" `
  --manifest "agenticweb\toneage_agentic\agent-manifest.json" --check

# unit tests: 10 tests, 10 pass
node --test "agenticweb\toneage_agentic\tests\*.test.mjs"

# serve locally (CORS headers on public files)
node "agenticweb\repo\skills\agentify-website\scripts\serve_site.mjs" `
  "agenticweb\toneage_agentic" --port 8080

# judges' conformance check on the live hosted site → PASS
node "agenticweb\repo\conformance\check_site.mjs" `
  "https://mrkeltron.github.io/toneage-agent/" `
  --chrome "C:\Program Files\Google\Chrome\Application\chrome.exe"
```

Result on 2026-12-22: build 0 errors/0 warnings; 10/10 tests pass; conformance **PASS** on the hosted URL (all file and page checks; the real-Otari-key request is skipped when `CONFORMANCE_OTARI_API_KEY` is unset). Live model check: answered grounded questions and declined a diagnosis question with an OpenRouter free model (`nvidia/nemotron-3.5-super-vl:free`), as shown in the demo video.

## Live links

- Site: https://mrkeltron.github.io/toneage-agent/
- Source: https://github.com/MrKeltron/toneage-agent
- Original ToneAge site: https://mrkeltron.github.io/toneage/
- Demo video: https://youtu.be/lFrt_Cy8m5M
- Snapshot: 4 pages saved 2026-12-22; 11 record collections.
