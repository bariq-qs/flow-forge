# FlowForge — AI-Powered Enhancement: Intelligent Failure Analysis

**Chosen option:** Intelligent Failure Analysis (Section G, option 2).

When a workflow run fails, a user can request an on-demand AI diagnosis: FlowForge gathers the failing step's context (workflow name, step name/type/config, error message, retry attempts) and sends it to Claude, returning a structured `{diagnosis, suggestedFix, confidence}` triple.

This option was chosen over the other two because it slots directly onto data FlowForge already collects (`step_runs.error`, the versioned DAG definition) with no new schema, and it has an unambiguous "done" state — the model either produces a useful diagnosis or the caller gets a clean error. The other two options (NL→DAG generation, smart scheduling) either require constrained-generation validation loops with a much larger blast radius, or hinge on having enough historical run volume to be meaningful — neither fit a fresh MVP as cleanly.

## Architecture

```
POST /api/v1/runs/:runId/analyze
        │
        ▼
workflow-runs.repository.ts → analyzeRunFailure()
  1. Load the run, reject with 400 unless status is "failed" or "timeout"
  2. Load the most recent failed step_run for that run
  3. Load the run's versioned DAG definition, look up the step's name/type/config
  4. Call pkg/llm.ts → analyzeFailure(context)
        │
        ▼
pkg/llm.ts
  - Builds a prompt from the failure context
  - Calls the Anthropic Messages API (claude-opus-4-8)
  - Validates the response against a Zod schema; retries once on failure
  - Returns a typed FailureAnalysis, or throws a clean LlmError
```

Endpoint: `POST /api/v1/runs/:runId/analyze` — [workflow-runs.route.ts](../apps/api/src/modules/v1/internal/workflow-runs/workflow-runs.route.ts). Open to any authenticated tenant member (same access level as viewing the run itself) but rate-limited at 30 req/min ([`strictRateLimit`](../apps/api/src/middleware/rate-limit.ts)) since each call is a paid, non-idempotent external API request.

Frontend: a `FailureAnalysisCard` renders on `RunDetailPage` whenever a run's status is `failed` or `timeout`, with an explicit "Diagnose with AI" trigger — analysis is never run automatically, since it costs money per click.

## Prompt engineering approach

The prompt ([`buildPrompt`](../apps/api/src/pkg/llm.ts)) is a single flat instruction, not a system/user split, kept intentionally narrow:

```
A step in a workflow orchestration engine (FlowForge) failed. Diagnose the
likely root cause and suggest a concrete, actionable fix.

Workflow: <name>
Step: "<name>" (type: <http|script|delay|condition>)
Retry attempts made: <n>
Step configuration: <JSON, truncated>
Error message: <text, truncated>

Respond with ONLY a single JSON object — no markdown code fences, no
commentary before or after — matching exactly this shape:
{"diagnosis": "...", "suggestedFix": "...", "confidence": "low"|"medium"|"high"}
```

Design choices:

- **No prefill, no `output_config.format`.** Claude Opus 4.8 rejects assistant-turn prefills, and adding structured-output schema enforcement for a 3-field object wasn't worth the extra request shape — a tight natural-language instruction plus a validation-and-retry loop (below) was simpler and just as reliable in testing.
- **Structured context, not a raw log dump.** The step's type and parsed config are included explicitly (pulled from the versioned DAG definition, not the free-text log) so the model reasons about *what the step was trying to do*, not just the error string in isolation.
- **`confidence` is part of the schema, not an afterthought.** It's surfaced in the UI as a badge so users can calibrate how much to trust a "low confidence" guess versus a "high confidence" one — this was a deliberate choice to avoid the UI presenting speculation with the same authority as a clear-cut diagnosis.
- **One model call per click, no conversation state.** Diagnosis is stateless and on-demand; there's no chat history to manage, which sidesteps an entire class of prompt-injection-via-history and context-bloat concerns.

## Token limit handling

Two independent caps, both in [`pkg/llm.ts`](../apps/api/src/pkg/llm.ts):

1. **Input side — `MAX_FIELD_CHARS = 4000`.** The step's error message and JSON-stringified config are each truncated to 4,000 characters before being interpolated into the prompt (`truncate()`). Execution errors can contain arbitrarily large payloads (a full HTML error page from a failed HTTP step, a long stack trace from a script step) — without this cap, one pathological failure could blow past reasonable request size or cost. Truncation is applied per-field, not to the whole prompt, so the structural parts of the prompt (workflow/step names, the instruction itself) are never at risk of being cut.
2. **Output side — `MAX_OUTPUT_TOKENS = 512`.** The diagnosis is capped at two short sentences plus one suggested fix, so the response is a bounded cost regardless of how verbose the model chooses to be. This also keeps the retry-on-malformed-output path (below) cheap — a bad response and its retry together cost at most ~1K output tokens.

Both are simple hard caps rather than a token-counting call — for a payload this small and this bounded in shape, `count_tokens()` would add a network round trip for no measurable benefit. If this feature grew to include much larger context (e.g. full execution logs across multiple steps), the next step would be to call `messages.count_tokens()` before sending and summarize or window the log instead of a flat character truncation.

## Guarding against malformed LLM output

Anthropic's Messages API does not guarantee valid JSON in free-text completions, and a model can wrap its answer in markdown fences, add a preamble, or omit a required field. The guard, in `analyzeFailure()`:

1. **Extract, don't parse-directly.** [`extractJsonCandidate`](../apps/api/src/pkg/llm.ts) regex-matches the first `{...}` block in the response text (handles markdown-fenced JSON, trailing commentary, etc.) and only then attempts `JSON.parse` — a parse failure returns `null` rather than throwing.
2. **Validate against a Zod schema.** `analysisSchema` requires all three fields (`diagnosis`, `suggestedFix` as non-empty strings; `confidence` as one of `low|medium|high`). `safeParse` means an invalid or missing field never reaches the caller as a partially-formed object.
3. **Retry once, with a corrective instruction.** On first-attempt validation failure, a second request is sent with the original prompt plus: *"Your previous response did not match the required JSON schema. Return ONLY the raw JSON object this time — no markdown, no code fences, no extra text."* This single retry resolved every malformed-output case observed during development (mostly markdown-fenced JSON).
4. **Fail closed, not open.** If the retry also fails validation, the function throws `LlmError` (HTTP 422/500 depending on cause) rather than returning a best-effort guess or partially-filled object. The frontend renders this as a dismissible error card with a manual retry button — never a silently wrong diagnosis.
5. **Upstream API failures are never forwarded raw.** `Anthropic.APIError` (auth failures, rate limits, network errors) carries the full upstream HTTP response — including Anthropic's own headers (`cf-ray`, `server`, `content-security-policy`, etc.) and a raw JSON error body with Anthropic's internal `request_id`. Early in manual testing this leaked verbatim onto FlowForge's own HTTP response (see `requestCompletion`'s `try/catch`) — the fix logs the real error server-side via `logger.error` and returns a single generic, safe message to the caller: *"AI diagnosis is temporarily unavailable — the model service could not be reached."*
6. **Missing configuration fails predictably.** If `ANTHROPIC_API_KEY` isn't set (e.g. a fresh local checkout), `getClient()` throws immediately with a clear 422 ("AI failure analysis is not configured") instead of attempting a network call — this is checked *outside* the try/catch above so it isn't masked by the generic-error fallback.

Both the schema-validation guard and the upstream-error guard are covered by unit tests in [`tests/unit/pkg/llm.test.ts`](../apps/api/tests/unit/pkg/llm.test.ts) (mocking the Anthropic SDK) and by an integration test in [`tests/integration/failure-analysis.test.ts`](../apps/api/tests/integration/failure-analysis.test.ts) (mocking `analyzeFailure` at the module boundary, since CI has no `ANTHROPIC_API_KEY`).

## Configuration

| Variable | Required | Default | Description |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | No (feature degrades to a 422) | — | Anthropic API key. Without it, `/analyze` returns a clean "not configured" error instead of crashing. |
| `AI_MODEL` | No | `claude-opus-4-8` | Overridable in case a cheaper/faster model is preferred for this workload. |

## What I'd improve with more time

- **Persist the diagnosis.** Currently every click re-runs the full LLM call, even for the same run — caching the result on `step_runs` (or a new `failure_analyses` table) would make repeat views free and let the diagnosis appear automatically the next time a user opens a failed run.
- **Feed in prior diagnoses for similar failures.** A simple "have we seen this error signature before" lookup (hash of the error message) could short-circuit the LLM call entirely for recurring, already-diagnosed failures.
- **Stream the response.** At `max_tokens: 512` latency is a non-issue today, but if this expands to multi-step root-cause analysis, streaming would keep the UI responsive.
