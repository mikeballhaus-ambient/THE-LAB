# ECAN mapping — THE-LAB (first-class reference)

THE-LAB is a **first-class open ECAN reference** (with [Big Brain](https://github.com/mikeballhaus-ambient/big-brain)). It bolts on **`@ecan-framework/core`** + **`@ecan-framework/node`** `^0.2.0` for the **Laboratory + Lab Sidecar** conversational path. Games / structural tools / banter stay out of ECAN.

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
| P2 | MCP + **persona allowlists** (source of truth); built-in tools registered on ECAN `ToolRegistry` with per-tool `buildDigest` / `digestSummary` (`src/backend/ecan/tool-digests/`, void harness layout — **no generic fallback** for builtins) |
| P3 | OWM on main `db/the_lab.db` via `configureEcanSqlite` |
| P4 | `auditHostToolInvocation` via [`lab-ecan-bridge.ts`](../../src/backend/ecan/lab-ecan-bridge.ts) (_null-void_ bridge parity), composed **after** persona allowlist |

Dual-store: **Chroma** = durable conversation memory; **OWM** = compile/render slice when the flag is on.

## Token savings (primary)

1. OWM projection via `projectMessagesForOwm` (`preserveLastToolTurn: true`, `agentInteractionType: 'chat'`) — synthetic user block + latest assistant/tool slice, not full history replay.
2. Hybrid tool-result offload in conversational `executeToolSequence`; every offload’s `digestSummary` is retained in Neural memory for the chat tab (pointer ring in `lab-tool-offload-store.ts`, no last-N window).
3. **`memory_get`** MCP replays one OWM tool-result ledger row by `owmLedgerId` (void harness name — not ECAN `memory_ledger_get`, not Chroma episodic memory).
4. Per-turn / cumulative ε via char÷4 proxy — **no second live LLM call** for baseline.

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
- Config: `src/shared/config/lab-ecan.ts` (flag + token proxy); env-only effective merge in `lab-ecan-effective.ts`
- Host adapters (0.2): `lab-ecan-runtime.ts` (`createEcanRuntime` + custom tool surface `buildDigest` for plain-text `read_file` + JSON bodies); `registerLabMcpToolsWithEcan` after `loadDefaultServers`; hybrid offload via `renderAndLedgerToolResult` with `toolArgs` in ledger payload; P4 via **`lab-ecan-bridge.ts`** (`preArgAudit` names host spawn primitive `persona_manager_activate_persona`; stock `auditToolCall` spawn regex still applies to generic tool names); OWM commit uses resolved **`AssurancePolicy`** — env `LAB_ECAN_ASSURANCE_PROFILE` (`baseline` default, `standard`, `high-assurance`) or optional `LAB_ECAN_ASSURANCE_POLICY_ID` (`lab.baseline-spawn`, `lab.high-assurance-spawn`, …) from [`lab-assurance-policy-catalog.ts`](../../src/backend/ecan/lab-assurance-policy-catalog.ts). v1 does **not** wire void `auditSubAgentDelegation` on activate (different delegation model).
- **KB dual channel:** slot-A Chroma RAG pre-inject (`kb-rag-preinject.ts`) vs explicit `lab_kb_*` MCP. `lab_kb_search` / `lab_kb_get` / `lab_kb_app_context` stay **inline** under hybrid offload (search hits are prose + slugs the agent must see to call `lab_kb_get`). Large opaque tool bodies use ledger pointers; recall full payloads with **`memory_get`** when digests are not enough.
- **Tests:** `lab-ecan-void-parity.test.ts`, `lab-ecan-proof-matrix.test.ts`, `lab-digest-owm-coverage.test.ts`, `lab-tool-digests.test.ts`, `lab-digest-catalog-parity.test.ts` — `npm run test:path -- "lab-ecan-void|lab-ecan-proof|lab-digest"`
- **Session todos:** Lab `todo_list_*` host SoT is `lab-todo-list-store.ts`: `chatTabSessionId → todoListId → TodoList` (not a global map on `todoListId`). OWM visibility still uses `resolveLabOwmContext` (`lab-owm-session-scope.ts`): parent tabs use `owmSessionId` = tab id + `agentScope` `root`; persona delegation child tabs use parent `owmSessionId` + `delegate.<childSessionId>`. MCP list/get/mutate and `{{ACTIVE_TODO_LISTS}}` (`fetchTodoListItems` → `listLabTodoListsForChatTab`) must never return another tab’s lists. When ECAN is on, mutations mirror into OWM via `syncOwmTodosFromForeignList` (`labTodoId=` in `lab-owm-todo-sync.ts`); Neural projection uses **host** item ids. Checkpoints/offload use the same OWM partition (`project-messages.ts`, `finalize-turn.ts`, `tool-offload.ts`). Tests: `npm run test:path -- "lab-todo-partition|lab-todo-list-store|lab-owm-session"`.
- Replication: [ecan-replication.md](./ecan-replication.md)
- Programme notes: `plans/ecan-lab-reference/`
