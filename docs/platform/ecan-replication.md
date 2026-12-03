# ECAN replication — THE-LAB NCP-E sample

Companion to [ecan-mapping.md](./ecan-mapping.md). Proves **token-proxy** savings for the Laboratory/Sidecar path without claiming joules or running a second live LLM for baseline.

## Method

1. Reference mode is **on by default** (Node ≥22). Opt out with `LAB_ECAN_REFERENCE=0`.
2. Conversational turns use OWM projection + hybrid tool offload (`src/backend/ecan/`).
3. Counterfactual baseline tokens = char÷4 over full history / fat tool bodies (logged sizes), not a second provider call.
4. Scripted battery (no provider required):

```bash
npm run ecan:ncp-sample
```

Writes [`docs/samples/ecan-ncp-e-sample.json`](../samples/ecan-ncp-e-sample.json).

## Quality floor

The sample asserts:

- At least three scripted turns (cold-start, OWM projection, tool offload).
- **`owm-projection`** and **`tool-offload`** labels report `savingsPercent > 0`.
- Aggregate **ε_gross** = `1 − Σ ecan / Σ baseline` (percent in JSON).

Live chat chips show the same spirit per turn when indicators are visible (Dexie toggle; no admin Settings).

## Citeable framing

| | Big Brain | THE-LAB |
|--|-----------|---------|
| Packages | `@ecan-framework/core` + `node` | Same `^0.1.0` |
| Win | Companion RAG + §7.4 NCP-E bands | Multi-persona Laboratory + Sidecar MCP token savings |
| UX | Chat indicators + ECAN lab | Chat indicators + Dexie show/hide only |

No energy/joules claims in v1.
