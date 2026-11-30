# Research: default AI provider and the AI port surface

Answers issue #3 (parent map #1). Researched 2026-11-30 against official provider docs and pricing pages; every price and term below can change, so re-check the linked page before quoting it in the spec.

Each claim carries its basis: **[source]** (read on the linked primary page), **[inferred]** (reasoned from sourced facts), or **[guess]** (an estimate to be measured).

## Recommendation

1. **Default provider: Anthropic Claude through the Claude API**, two tiers behind one adapter:
   - `claude-haiku-5-5` for the interactive, high-volume calls: natural-language capture, task triage, note action-item extraction.
   - `claude-sonnet-5-5` for the grounded, longer outputs: Daily Briefing and question answering over notes.
2. **Grounding (BR-18, BR-19) is enforced by the app, not trusted to any provider.** Every statement the model returns carries the IDs of the records it rests on, and the app drops any statement whose IDs were not in the input. This keeps the guarantee identical across providers.
3. **BR-22 is enforced above the port.** With AI off, the composition root wires a null adapter that makes no network call; provider terms only matter while AI is on.
4. **Fallback provider: any of the other three fits the same port.** If the team must bill through Azure, Claude is also sold in Microsoft Foundry at the same per-token rates, so the choice of cloud does not force a change of model.

Why Claude by default: the best-documented Arabic number of the four candidates, the cheapest small tier that also does strict structured output, no training on API data by default with no paid-tier condition, and an Azure billing route if needed. The deciding factors are summarized in the comparison below.

## Comparison

| Criterion | Anthropic Claude | OpenAI | Azure OpenAI | Google Gemini |
|---|---|---|---|---|
| Structured output for capture | JSON-schema structured outputs (`output_config.format`) and `strict: true` tools on every platform [source: claude-api skill, platform availability table] | Structured Outputs constrain output to a supplied JSON Schema [source 5] | Same OpenAI models and features, Azure-hosted [inferred] | JSON-schema structured outputs [source 7] |
| Arabic quality | Published: Arabic Global-MMLU at 99.3% of English on Opus 5.5, 98.3% on Sonnet 5.5, 96.6% on Haiku 5.5 [source 3] | No per-language figure found on the docs pages read [inferred] | Same as OpenAI [inferred] | No per-language figure found on the docs pages read [inferred] |
| Grounding aids | Native citations on document blocks, but they return a 400 with `output_config.format` [source: claude-api skill]; so app-side ID validation is the portable route [inferred] | App-side validation [inferred] | "On your data" retrieval feature [source 6] | Grounding with Google Search, $14 per 1,000 requests after 5,000 free [source 8]; web grounding is the wrong kind for BR-18 [inferred] |
| Small-tier price (in / out per 1M tokens) | Haiku 5.5: $0.10 / $0.50 for prompts up to 100K tokens [source 1] | gpt-6-luna: $0.10 / $0.50; gpt-5-nano $0.05 / $0.40 [source 4] | Azure price list not read; expect parity with OpenAI [guess] | Gemini 3.1 Flash-Lite: $0.25 / $1.50 [source 8] |
| Mid-tier price | Sonnet 5.5: $2 / $10 [source 1] | gpt-6.2-sol: $2 / $10 [source 4] | not read | Gemini 3.8 Flash: $0.75 / $3.75 through 2026-12-31, then $1.50 / $7.50 [source 8] |
| Training on user content | Not by default for commercial (API) use [source 2b] | Not by default for API data [source 9] | Prompts and completions not used to train base models [source 6] | Paid tier: not used to improve products. **Free tier: used** [source 8] |
| Retention | Inputs and outputs deleted within 30 days, with exceptions (Files API, policy violations) [source 2a]; zero retention by agreement [source 2a] | Abuse-monitoring logs up to 30 days; zero retention needs OpenAI approval [source 9] | Abuse-monitoring store in the customer geography; modified abuse monitoring by approval [source 6] | Retention not stated on the pricing page [source 8] |
| Data residency | `inference_geo: "us"` at 1.1x price; Foundry US Data Zone at the same 1.1x [source 1] | Regional options via a separate guide [source 9] | Regional and Data Zone deployments [source 6] | not checked |

### Latency for the capture box

No provider page read publishes a time-to-first-token figure, so latency is **unmeasured**. What is sourced: the small tiers above exist for this load, and Claude Haiku 5.5 defaults to `medium` effort with adaptive thinking on [source: claude-api skill]. Setting `effort: "low"` for capture should cut the thinking pause [inferred]. Before the spec fixes a latency budget, run a probe: 20 Arabic and 20 English capture sentences against the chosen model, report p50 and p90 time to complete. That probe is the first task of phase 1.

### Cost at demo scale [guess, from source 1 prices]

Assumptions: 10 demo users for 30 days, 30 captures and 1 briefing per user per day. A capture is about 1,500 input and 300 output tokens; a briefing about 8,000 input and 800 output tokens. Arabic text and the newer Claude tokenizer can raise token counts (the pricing page says about 30% more tokens than older Claude models for the same text) [source 1], so read these as order-of-magnitude numbers.

| Line | Calls | Per call | Total |
|---|---|---|---|
| Capture on Haiku 5.5 | 9,000 | about $0.0003 | about $2.70 |
| Briefing on Sonnet 5.5 | 300 | about $0.024 | about $7.20 |
| **Month** | | | **about $10** |

At this scale cost does not separate the candidates: OpenAI's small tier is priced the same, and Gemini Flash-Lite would cost a few dollars more on capture [inferred].

### Provider-specific constraints the adapter must handle

- **Forced tool choice is rejected** on Claude Sonnet 5.5 and Opus 5.5 (`tool_choice` `any` or `tool` returns a 400). Use `output_config.format` for structured replies instead [source: claude-api skill].
- **Refusals return HTTP 200 with `stop_reason: "refusal"`**; check it before reading content. Haiku 5.5 has no server-side fallback for refusals [source: claude-api skill]. The port maps this to a `refused` result.
- **No assistant prefill** on current Claude models; state the response language in the system prompt, which the multilingual guide also recommends [source 3].
- **Gemini free tier must not be used**, even in development with real user content, because free-tier content is used to improve Google products [source 8].

## Proposed port surface

The brief names five AI features: Daily Briefing, natural-language capture, scheduling assistance, note intelligence, and priority triage. Two rules shape every operation: the assistant never writes data directly, only fills a creation or edit screen the user confirms (BR-17); and every statement must link to a real record (BR-18, BR-19).

Common input to every call: `AiContext { locale: "ar" | "en", timezone, now }`.
Common output: `AiResult<T> = { ok: T } | { refused: reason } | { unavailable: reason }`. The app treats the last two the same as AI being off for that action: the module keeps working (BR-22, graceful degradation).

| Operation | Feature | Input | Output |
|---|---|---|---|
| `interpretCapture` | NL capture; also the parsing half of scheduling | free text, `AiContext` | `CaptureProposal { kind: event \| task \| note, title, start?, end?, due?, body?, ambiguities[] }`, used to prefill a creation screen |
| `composeBriefing` | Daily Briefing | records for the day `{ id, type, fields }[]` (events, tasks, weather, prayer times, items due), `AiContext` | `{ statements: { text, recordIds[] }[] }` |
| `answerFromNotes` | Note intelligence: Q and A | question, candidate notes `{ id, title, body }[]` chosen by app-side search, `AiContext` | `{ answered: boolean, statements: { text, noteIds[] }[] }`; `answered: false` when the notes do not hold the answer (BR-18, BR-19) |
| `processNote` | Note intelligence: summary and action items | one note, `mode: summarize \| extractActions` | `{ summary? , actionItems?: { title, due? }[] }`, action items become task proposals |
| `proposeTaskOrder` | Priority triage | tasks `{ id, due?, effort?, importance? }[]`, `AiContext` | `{ order: id[], reasons: { id, text }[] }`, shown as a suggestion the user may reorder |

Scheduling assistance needs no operation of its own [inferred]: `interpretCapture` turns the described commitment into a duration and window, and free slots are computed in code from existing events, working hours and quiet hours. That keeps a correctness-critical step deterministic and testable.

Outside the port, in the app:

- **Grounding validator**: drops any statement whose `recordIds` or `noteIds` were not in the call's input, and shows "cannot answer" when nothing survives.
- **AI switch**: when off, a null adapter returns `unavailable` without a network call (BR-22).
- **Data disclosure**: each operation's input list above is the plain description of what is sent, for the privacy view.
- **Interaction log**: the brief's data model already has an AI-interaction record (feature, input, interpretation, referenced entities, confirmed or not); each port call writes one.

## Open questions for the map

- Does the team have Azure credits or a policy that requires Azure billing? If yes, use Claude in Microsoft Foundry (same models, Azure Marketplace billing) rather than switching model family.
- Is voice capture in scope for the MVP? The map lists it as a stretch goal, so the port takes text only.
- Measure capture latency (probe above) before the spec writes a number.

## Sources

1. Anthropic, Pricing: https://platform.claude.com/docs/en/about-claude/pricing (model prices, Haiku 5.5 long-prompt tier, tokenizer note, data residency 1.1x, Foundry billing).
2. Anthropic Privacy Center: (a) retention https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data ; (b) training https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training
3. Anthropic, Multilingual support (Global-MMLU per language): https://platform.claude.com/docs/en/build-with-claude/multilingual-support
4. OpenAI, Pricing: https://developers.openai.com/api/docs/pricing
5. OpenAI, Structured model outputs: https://developers.openai.com/api/docs/guides/structured-outputs
6. Microsoft Learn, Data, privacy, and security for Models sold by Azure in Microsoft Foundry: https://learn.microsoft.com/azure/foundry/responsible-ai/openai/data-privacy and Abuse monitoring: https://learn.microsoft.com/azure/foundry/openai/concepts/abuse-monitoring
7. Google, Gemini API structured outputs: https://ai.google.dev/gemini-api/docs/structured-output
8. Google, Gemini API pricing (models, free versus paid data use, Search grounding price): https://aistudio.google.com/docs/pricing ; billing tiers: https://ai.google.dev/gemini-api/docs/billing
9. OpenAI, Data controls: https://developers.openai.com/api/docs/guides/your-data
10. Claude API facts marked "claude-api skill" come from Anthropic's bundled Claude API reference (models, structured outputs, citations, refusals, effort defaults), dated 2026-11-03.
