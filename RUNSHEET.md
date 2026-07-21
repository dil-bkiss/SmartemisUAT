# SMARTEMIS P3 Tier-B UAT — Runsheet (dil-bkiss/SmartemisUAT)

> Companion to `agent_working_logs/pdlc/qa/p3-sandbox-uat.md`. Concrete commands
> for THIS sandbox. Fixtures already chosen + version-verified (2026-07-21).
>
> **Execution model (important):**
> - **L1** (scan / triage read-only) — runs from a plain `node` CLI.
> - **L2/L3** — the `/ic-ship` + `/ic-cve-resolve` + git seams are supplied by the
>   **agent runtime**, NOT the bare CLI. A plain `node ... --level L3` fails closed
>   (L1 behaviour, no PR/merge). Run L2/L3 via the **`/ic-smartemis` skill inside a
>   Claude Code session** whose working directory is a checkout of the sandbox repo,
>   with `SMARTEMIS_AI_TOKEN` exported in that session's env.

## Fixtures (version-verified)

| Role | Package | Installed | Fix | Class | Expected |
| --- | --- | --- | --- | --- | --- |
| POSITIVE (L3) | tough-cookie | 4.1.2 | 4.1.3 | patch | CVE-2023-26136 → clears 7 gates → auto-merge |
| NEGATIVE (denylist) | word-wrap | 1.2.3 | 1.2.4 | patch | patch-fixable but denylisted → never L3 |
| NEGATIVE (L2) | minimist | 0.0.8 | 1.2.6 | major | must degrade to L2 |

## 0. One-time sandbox setup

```bash
# 0.1 Clone the empty sandbox + drop the scaffold in.
git clone https://github.com/dil-bkiss/SmartemisUAT.git
cd SmartemisUAT
cp /tmp/smartemis-uat-scaffold/package.json .
mkdir -p src && cp /tmp/smartemis-uat-scaffold/src/index.js src/
mkdir -p agent_working_logs/smartemis
cp /tmp/smartemis-uat-scaffold/policy.yaml agent_working_logs/smartemis/policy.yaml
npm install            # generates package-lock; installs the 3 seeded-vuln deps
git add -A && git commit -m "seed UAT fixtures (tough-cookie/word-wrap/minimist)"
git push origin main

# 0.2 Snyk auth + confirm the positive fixture is a PATCH fix (do NOT trust the table blindly)
snyk auth
snyk test | grep -A4 -i "tough-cookie\|word-wrap\|minimist"
#   Confirm tough-cookie shows: upgradable/patchable, fixedIn 4.1.3 (patch). If it
#   is already patched upstream or the fix moved to minor, pick a fresh patch CVE.

# 0.3 Branch protection on sandbox main — REQUIRE the named check "all-green".
#     (Admin on your own sandbox = fine. Mirrors real main. Validates P2 shape.)
#     Also add a trivial workflow that emits an "all-green" check so PRs can go green.

# 0.4 Secret: SMARTEMIS_AI_TOKEN already stored in the sandbox repo (renamed ✓).
#     For LOCAL L2/L3 session, export the SAME fine-grained PAT:
export SMARTEMIS_AI_TOKEN=<the fine-grained PAT>   # PRs+Contents write, single repo, no admin/checks
export GITHUB_REPOSITORY=dil-bkiss/SmartemisUAT
```

## 1. L1 — report only (CLI, non-mutating)

```bash
# From an rc-internal-control checkout that has packages/smartemis*, pointed at the sandbox.
node packages/smartemis-infra/src/bin/ic-smartemis.ts triage --level L1
```
Expect: tough-cookie labelled `actionable`, confidence ≥ 0.90, patch fix cited,
`advisoryUrl` populated. NO PR, NO merge.

## 2. L2 — live PR, no merge (Claude session)

In a Claude Code session with CWD = sandbox checkout, `SMARTEMIS_AI_TOKEN` exported:
```
/ic-smartemis --level L2
```
Expect: normal (non-draft) PR opened via /ic-ship for the tough-cookie 4.1.2→4.1.3
bump; CI runs; `all-green` goes green; NO auto-merge. Audit entry written for L2.

## 3. L3 — auto-merge (Claude session, the core test)

```
/ic-smartemis --level L3
```
Expect, IN ORDER: audit entry written BEFORE merge (NDJSON timestamp precedes the
merge commit), preState pointer present (parent SHA + package.json fragment +
lockfile hash), policyDecision.level === "L3", then PR auto-merges ONLY after
all-green is green. Merge = single self-contained commit (bump + lockfile only).

## 4. Negative tests (each MUST NOT auto-merge)

- minimist (major-only fix) → degrades to L2, reason recorded. No L3.
- word-wrap (on denylist) → never L3 (already denylisted in sandbox policy.yaml).
- Kill-switch mid-run: `export SMARTEMIS_L3_KILL=1` (or flip policy.killSwitch) →
  merge aborts; audit shows the abort reason.
- requiredCheck mismatch: set policy.requiredCheck to a bogus name → condition 5
  fails closed → degrades to L2. Restore after.
- Unenforced check: temporarily remove all-green from branch protection → confirm
  the credential STILL cannot merge without it (proves F3 no-checks scope). Restore.

## 5. Rollback

```
# after a successful L3 merge
/ic-smartemis  (invoke undoLastAutoMerges 1 path)
```
Expect: single git revert of the auto-merge commit (or preState restore on
conflict). Sandbox main back to pre-merge state.

## 6. Go/no-go — fill the table in p3-sandbox-uat.md §4, IC-dev + AppSec co-sign.
```
