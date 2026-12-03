# ECAN mapping — THE-LAB (first-class reference)

THE-LAB is a **first-class open ECAN reference** (with [Big Brain](https://github.com/mikeballhaus-ambient/big-brain)). It bolts on **`@ecan-framework/core`** + **`@ecan-framework/node`** `^0.1.0` for the **Laboratory + Lab Sidecar** conversational path. Games / structural tools / banter stay out of ECAN.

Flag: **`LAB_ECAN_REFERENCE`** (default **on** when unset; set **`0`** / `false` / `off` to opt out). When off, chat behavior is unchanged.

## Agent families

| Family | Surfaces | ECAN v1 |
|--------|----------|---------|
| **A — Conversational** | Laboratory + Lab Sidecar → `ProviderService` → `ChatOrchestrator` → MCP | **In scope** |
| **B — Game one-shots** | `agentMoveAsync` / structural tools / Sidecar banter | **Out of scope** |

## SPINE → THE-LAB

| Plane | THE-LAB |
|-------|---------|
| P0 | Existing providers (no compact compiler in v1) |
| P1 | Chroma / KB RAG unchanged (durable log) |
| P2 | MCP + **persona allowlists** (source of truth) |
| P3 | OWM on main `db/the_lab.db` via `configureEcanSqlite` |
| P4 | Light `auditToolCall` composed **after** persona allowlist |

Dual-store: **Chroma** = durable conversation memory; **OWM** = compile/render slice when the flag is on.

## Token savings (primary)

1. OWM projection replaces full prior transcript on Laboratory/Sidecar turns.
2. Hybrid tool-result offload in conversational `executeToolSequence`.
3. Per-turn / cumulative ε via char÷4 proxy — **no second live LLM call** for baseline.

### ε definitions (NCP-E spirit)

- **ε_gross** ≈ `1 − ecanPromptTokens / counterfactualPromptTokens` (null if baseline is 0).
- Counterfactual = projected-off sizes (full history + fat tool bodies) from logged sizes / projection math.
- Quality floor: scripted battery must keep assistant turns coherent (sample under `docs/samples/`).

## UX (no admin Settings)

- Chat chips: ECAN savings vs baseline (Laboratory + Sidecar).
- Show/hide preference in **Dexie** `sessionState.labEcanSavingsIndicatorsVisible` (default visible).
- No Settings → ECAN lab / catalog / HA UI in v1.

## Glue

- Backend: `src/backend/ecan/`
- Config: `src/shared/config/lab-ecan.ts`
- Replication: [ecan-replication.md](./ecan-replication.md)
- Programme notes: `plans/ecan-lab-reference/`
