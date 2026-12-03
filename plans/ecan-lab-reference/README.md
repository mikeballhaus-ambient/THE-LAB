# ECAN lab reference — programme notes

THE-LAB is the **second official ECAN reference** (after Big Brain): Laboratory + Sidecar conversational CCP only.

| Phase | Status | Notes |
|-------|--------|-------|
| 0 Deps/docs | Done | Node ≥22, `@ecan-framework/*` ^0.1.0, `LAB_ECAN_REFERENCE` default on (opt out `=0`), [ecan-mapping.md](../../docs/platform/ecan-mapping.md) |
| 1 Thin hooks | Done | `src/backend/ecan/` — OWM, offload, light P4, finalize metrics |
| 2 NCP-E | Done | `npm run ecan:ncp-sample` → [ecan-replication.md](../../docs/platform/ecan-replication.md) |
| 3 Chat indicators | Done | Savings chips + Dexie `labEcanSavingsIndicatorsVisible` |
| 4 Publish | Done | Cross-links in platform docs |

Owner decisions locked 2026-12-02: Sidecar in v1; npm packages only; no ECAN admin Settings.

**Ship:** code on branch `Mick` (ECAN on by default; `LAB_ECAN_REFERENCE=0` to opt out; Node ≥22). Company / DOI cross-links: https://ambienttechnologygroup.com/ · https://doi.org/10.5281/zenodo.24703888
