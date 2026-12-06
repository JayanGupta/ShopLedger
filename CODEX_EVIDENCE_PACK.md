# Codex Evidence Pack

**Evidence boundary.** This pack distinguishes repository facts from Codex attribution. Git history, source files, project instructions, and the test run below are observable. No Codex transcript/session export, model-selection record, reasoning-effort setting, `.codex/` project directory, or `config.toml` was found at the repository root. Therefore historical Codex usage and exact model/effort choices are not inferred from commits or code. Fill-in fields identify the evidence needed to establish those claims.

## 1. Project & Submission Summary

ShopLedger is an internal wholesale and retail billing, inventory, and khata (customer credit ledger) application for Corner Shop, as described by `package.json`. Its repository supports product/catalog management, stock checks and reservations, pricing/tax/coupons, order processing/cancellation, customer balances, reports, and printable invoices. Likely users indicated by feature names and routes are shop operators and an accountant; no separate product brief is present to confirm a fuller persona.

The application is CommonJS Node.js with Express. `server.js` serves `public/`, mounts product/order/customer/report API routes, and renders `/orders/:id/invoice`. Request handlers are under `routes/`; reusable domain behavior and the JSON store are under `lib/`; local data is `data/db.json`; runtime/shop/tax settings are in `config.js`; browser assets are under `public/`; `docs/architecture.svg` documents module flow; tests are under `test/`.

`AGENTS.md` supplies repository-specific structure, commands, style, testing, commit, and security/data-handling guidance. It asks for CommonJS, single quotes, semicolons, `var`, and two-space indentation, and warns against casually overwriting persistent JSON data. Some statements are stale: it says no test directory exists and `npm test` is a placeholder, while tests now exist and `package.json` indeed still defines a placeholder `npm test`. The direct `node --test` command works.

**Runnable/live status:** `npm start` is defined and `server.js` defaults to port 3000, but the server was not started in this evidence run. `.invoice-workshop/repro/server.stdout.log` contains the historical line `ShopLedger listening on http://localhost:3107`; it does not prove a process is currently available. The configured Git remote is `https://github.com/Owskar/ShopLedger.git`; no public deployment URL or current availability check was established. **[FILL IN: live deployment URL and dated health/release evidence, if deployed]**.

## 2. Lifecycle Coverage & Model Discipline Matrix

The commits below establish project evolution only. Commit authorship does not establish Codex authorship. The checkout supplies no session metadata connecting model, effort, prompt, or tool use to those changes. For all stage-specific selections, provide a Codex session export or equivalent metadata before claiming a model or effort.

| Stage | Exact Task Performed | Model Used | Reasoning Effort (`low` / `medium` / `high` / `xhigh`) | Why This Model & Effort Fit | Codex Capabilities/Tools Used (e.g., `/plan`, subagents, `apply_patch`, terminal commands, skills/plugins) | Artifact / Commit / File Proof |
|---|---|---|---|---|---|---|
| 1. Understand | The recorded project work is not described by a prompt in the repository. Current task: inspect repository, Git history, `AGENTS.md`, test output, and local Codex artifacts; write this evidence pack without changing app source or Git history. | **[FILL IN: session model record for historical work]** | **[FILL IN: recorded effort]** | No historical rationale record available. | Current inspection: terminal commands, filesystem reads, Git inspection. Historical capabilities cannot be established. | `AGENTS.md`, `package.json`, `server.js`, `config.js`; commits `93a89c3`–`e082c22` show project evolution, not Codex participation. |
| 2. Plan | No historical planning prompt or plan artifact verified. | **[FILL IN: model/session record]** | **[FILL IN: recorded effort]** | No evidence of selection or rationale. | **[FILL IN: verified planning tools, e.g. `/plan`]** | **[FILL IN: session transcript or plan artifact]** |
| 3. Build | Repository history records implementation increments across catalog, routes, UI, inventory, pricing/tax, ledger, reports, and invoices; agent involvement is unverified. | **[FILL IN: model/session record]** | **[FILL IN: recorded effort]** | Cannot explain historical choices without session evidence. | Commit diffs prove code changes, not Codex tool usage. **[FILL IN: verified tools/plugins/skills]** | `93a89c3`, `3a5cdfc`, `c3605f1`, `f6c7d17`, `a0a6fa0`, `cfc7803`, `49e3bc0`, `242e9ed`, `68c85a9`, `e082c22`; `lib/`, `routes/`, `public/`. |
| 4. Debug | Latest commit title says “Align invoice totals and order date handling”; no bug report or debugging transcript verifies a Codex diagnosis. | **[FILL IN: model/session record]** | **[FILL IN: recorded effort]** | Root-cause effort cannot be inferred from the fix or commit title. | **[FILL IN: verified debugging commands/tools and session evidence]** | `e082c226d12923b2d512b4eb237f05c4f054c449`; `lib/invoice.js`, `lib/dates.js`, `lib/orders.js`, `lib/ledger.js`; added tests. |
| 5. Test | During this evidence-gathering task, ran `node --test test/*.test.js`; 20 passed, 0 failed. This proves the current run only, not earlier lifecycle test activity. | **[FILL IN: session model metadata for the test run]** | **[FILL IN: recorded effort]** | The test command is straightforward; no recorded effort selection exists. | PowerShell terminal via `exec_command`; Node built-in test runner. | `test/inventory.test.js`, `test/invoice.test.js`, `test/orders-ledger.test.js`; output in §5; commit `e082c22` added the three files. |
| 6. Review | No historical review transcript or review artifact found. This inspection noticed the mismatch between `AGENTS.md` and actual tests/scripts. | **[FILL IN: model/session record]** | **[FILL IN: recorded effort]** | No security/edge-case review rationale is preserved. | Current review used file/Git inspection only; no review plugin or prior review tool is evidenced. | `AGENTS.md`, `package.json`, `test/`; latest commit diff. |
| 7. Document/Ship | Current request asks for this root-level evidence pack. Earlier release/shipping work is not established. | **[FILL IN: session model metadata]** | **[FILL IN: recorded effort]** | No session setting is available. | Current run: terminal inspection and Markdown file editing. Historical docs/shipping tools unknown. | `CODEX_EVIDENCE_PACK.md`; no deployment URL or release verification found. |
| 8. Automate | No Codex automation configuration or run log was found in the repository. The user requested assessment of this lifecycle stage. | **[FILL IN: model/session record, if automation occurred]** | **[FILL IN: recorded effort, if applicable]** | No automation activity or selection rationale can be verified. | No scheduled job/workflow/Codex automation evidence found in the inspected repository. | **[FILL IN: automation definition and execution evidence, if applicable]**; root listing has no workflow directory or `.codex/`. |

## 3. Detailed Stage-by-Stage Evidence

### 1. Understand

- **Prompt / Intent Summary:** No original project-understanding prompt is in the checkout. The current request asks for a verifiable inventory of repository, history, instructions, test outputs, and local Codex artifacts, with source and Git history left unchanged.
- **Execution Trace & Decisions:** Read the project instructions and package metadata; inspected server/config layout and commit history. Treated tracked source and commits as project evidence, not proof that Codex authored them. Compared `AGENTS.md` against the actual tree and noted its outdated testing statement.
- **Verification Evidence:** `package.json` names the project and scripts; `server.js` wires static assets, API routes, and invoice rendering; `config.js` defines runtime and shop settings. `git log --oneline --decorate --all -20` shows ten commits from `93a89c3` through `e082c22`. The repo root has `.git`; there is no root `.codex/` or `config.toml` in the listing.
- **Model/effort/tool attribution:** Historical values **[FILL IN: session export with exact model, effort, and task]**. Current check used terminal and filesystem inspection; no historical `/plan` or agent delegation is demonstrated.

### 2. Plan

- **Prompt / Intent Summary:** No historical plan prompt is available. The current task specifies the eight required stages, evidence fields, no-fabrication rule, and read-only application/history boundary.
- **Execution Trace & Decisions:** Organized the report around the requested matrix and stage evidence. Left unknown historical session attributes as explicit fill-in fields instead of assigning plausible values.
- **Verification Evidence:** This document follows the requested structure; no separate historical plan artifact is present in the repository listing or commit history examined.
- **Model/effort/tool attribution:** **[FILL IN: plan transcript/artifact and session metadata, including model, effort, and tools]**.

### 3. Build

- **Prompt / Intent Summary:** Original implementation requests are not present; commit messages and diffs describe delivered repository changes only.
- **Execution Trace & Decisions:** History progresses from orders API/JSON storage (`93a89c3`), catalog/tax/stock (`3a5cdfc`), API routes (`c3605f1`), POS UI (`f6c7d17`), stock reservation (`a0a6fa0`), HSN/GST and coupon caps (`cfc7803`), customer credit ledger/cancellation (`49e3bc0`), reports/date filters (`242e9ed`), accountant invoices (`68c85a9`), then invoice totals and order-date handling (`e082c22`). These are technical milestones, not evidence of agent identity.
- **Verification Evidence:** `git log --stat --oneline --all` records files per commit. The latest commit `e082c226d12923b2d512b4eb237f05c4f054c449` adds `docs/architecture.svg`, `lib/dates.js` (12 lines), and three test files, among other changes. Current working tree shows `AGENTS.md` and this report as untracked; neither changes the committed app.
- **Model/effort/tool attribution:** **[FILL IN: implementation transcripts/session logs tying tasks to exact model, effort, and tools]**.

### 4. Debug

- **Prompt / Intent Summary:** No original bug report or debugging session was found.
- **Execution Trace & Decisions:** The latest commit message states “Align invoice totals and order date handling.” Its changed files include `lib/invoice.js`, `lib/dates.js`, `lib/orders.js`, and `lib/ledger.js`; tests exercise invoice totals and mixed date formats. This supports that a code change and regression tests exist, but not the cause, debugging process, or Codex involvement.
- **Verification Evidence:** `git show --stat e082c22` reports 10 files changed, 1265 insertions and 35 deletions. `test/invoice.test.js` and `test/orders-ledger.test.js` cover relevant outputs; current direct test run passes.
- **Model/effort/tool attribution:** **[FILL IN: bug prompt, root-cause trace, fix session, exact model/effort, and verification record]**.

### 5. Test

- **Prompt / Intent Summary:** The user asked to inspect test outputs and include exact executed commands and statuses. This run directly invoked Node's built-in test runner.
- **Execution Trace & Decisions:** Ran `node --test test/*.test.js` because there are three test files. Did not treat `npm test` as the suite: the script remains a deliberate failing placeholder (`echo "Error: no test specified" && exit 1`). The test files include several assertions explicitly labeled `CURRENT BEHAVIOUR`, so passing tests characterize current behavior and do not necessarily endorse it.
- **Verification Evidence:** Exit status 0; TAP summary was `1..20`, `# tests 20`, `# pass 20`, `# fail 0`, `# cancelled 0`, `# skipped 0`, `# todo 0`. The observed duration in this run was 272.476 ms. Coverage includes inventory/stock reservation, invoice figures/tax totals, mixed order dates and date filters, and customer settlements.
- **Model/effort/tool attribution:** **[FILL IN: session metadata recording model and effort for the run]**. The current observed execution method was a terminal command and Node's test runner.

### 6. Review

- **Prompt / Intent Summary:** No prior code-review request or review report was found.
- **Execution Trace & Decisions:** In this evidence task, checked repository guidance against actual package scripts/tests, and checked Git history and working-tree status. The discrepancy is factual: `AGENTS.md` says there is no test directory, while `test/` exists; the package script does remain a failing placeholder. This is not a full code/security review.
- **Verification Evidence:** `Get-Content AGENTS.md`, `Get-Content package.json`, `Get-ChildItem test -Recurse -File`, `git status --short`, and `git log --stat --oneline --all`. The tree initially reported `?? AGENTS.md` and `?? CODEX_EVIDENCE_PACK.md`.
- **Model/effort/tool attribution:** **[FILL IN: review transcript, exact model, effort, and any review plugin/tool output]**.

### 7. Document/Ship

- **Prompt / Intent Summary:** The user requested a complete, verifiable `CODEX_EVIDENCE_PACK.md` at the repository root and prohibited application-source or history changes.
- **Execution Trace & Decisions:** Replaced the pre-existing untracked draft because it contained incorrect claims (it said Git metadata was absent and gave a different test-run duration). Used the actual commit graph and this run's output; did not attribute repository work to Codex absent session evidence. This report is the only file intentionally written in this task.
- **Verification Evidence:** `CODEX_EVIDENCE_PACK.md` is the requested artifact. Commit `e082c22` is current `HEAD` on `main`, tracking `origin/main`; no deployment check was performed. The pre-existing `.invoice-workshop/repro/server.stdout.log` says `ShopLedger listening on http://localhost:3107`, and `server.stderr.log` is empty; these logs are historical artifacts, not a current service check.
- **Model/effort/tool attribution:** **[FILL IN: exact session model/effort for document creation, if the session metadata is available]**.

### 8. Automate

- **Prompt / Intent Summary:** No automation task or historical automation log appears in the repository evidence; the current task asks to account for the stage.
- **Execution Trace & Decisions:** Inspected the repository root; no `.github/workflows/`, Codex automation definition, or `.codex/` project directory is present. A normal `npm start` script is a run command, not evidence of scheduled automation.
- **Verification Evidence:** Root directory listing and `rg --files` inventory; no automation artifact found. This only describes the inspected checkout, not account-level automations elsewhere.
- **Model/effort/tool attribution:** **[FILL IN: automation definition/run log and associated session metadata, if applicable]**.

## 4. Model & Reasoning-Effort Discipline Rationale

The repository does not record model-selection policy or reasoning effort. None of the commit messages, source files, package metadata, or local repro logs identify an OpenAI model, a `low`/`medium`/`high`/`xhigh` setting, or model switches. Therefore it is not supportable to claim that fast/lower-effort models handled scaffolding or that high-effort reasoning was reserved for planning, debugging, or security review. The matrix leaves these as fill-in fields for session evidence.

To make this section auditable, add the relevant Codex session export/configuration showing the exact model, effort setting, task association, and any switches. If that evidence documents a policy, describe the policy then; do not backfill a rationale from commit complexity alone.

## 5. Verification & Reproducibility Log

### Checks actually executed in this evidence-gathering run

Commands below were executed from the repository root. “Status” is the observed process exit status; for PowerShell inspection commands, the displayed output was read successfully.

| Command | Exit status | Key output / result |
|---|---:|---|
| `Get-ChildItem -Force` and `rg --files -g AGENTS.md -g '!node_modules' -g '.codex/**' -g '*log*' -g '*test*' -g 'package.json' -g 'config.toml' -g 'README*' -g 'CODEX*'` | 0 | Root listing includes `.git`, `.invoice-workshop`, `test`, `AGENTS.md`, and `CODEX_EVIDENCE_PACK.md`; no root `.codex/` or `config.toml` surfaced. |
| `git status --short` | 0 | `?? AGENTS.md` and `?? CODEX_EVIDENCE_PACK.md` (both untracked before this task's final update). |
| `git log --oneline --decorate --all -20` | 0 | Ten commits; `e082c22 (HEAD -> main, origin/main, origin/HEAD) Align invoice totals and order date handling`. |
| `git log --format="%H%n%ad%n%s" --date=iso-strict -10` | 0 | Full hashes, dates, and subjects; newest full hash `e082c226d12923b2d512b4eb237f05c4f054c449`. |
| `git log --stat --oneline --all` and `git show --format=fuller --stat e082c22` | 0 | Per-commit file summaries; latest commit has 10 files changed, 1265 insertions(+), 35 deletions(-). |
| `Get-Content AGENTS.md`; `Get-Content package.json`; `Get-Content server.js`; `Get-Content config.js` | 0 | Read guidance, script definitions, application wiring, and runtime/shop configuration. |
| `Get-ChildItem -Force .invoice-workshop\repro -Recurse` | 0 | Found snapshot and `server.stdout.log` / `server.stderr.log`; stdout contains `ShopLedger listening on http://localhost:3107`. |
| `Get-Content .invoice-workshop\repro\server.stdout.log`; `Get-Content .invoice-workshop\repro\server.stderr.log` | 0 | One historical listen message; stderr empty. |
| `git remote -v` | 0 | `origin https://github.com/Owskar/ShopLedger.git` (fetch/push). |
| `node --test test/*.test.js` | 0 | TAP: 20 tests, 20 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo; duration 272.476 ms. |

### Checks not executed or not verifiable

- `npm test` was **not executed**; its current script explicitly prints `Error: no test specified` and exits 1. `AGENTS.md` also warns that it is a placeholder.
- `npm start` was **not executed**. The saved localhost log does not establish current server health.
- No build, lint, type-check, CI, integration/API smoke test, or release verification command is defined or executed here.
- No live URL was discovered or tested.
- No `.codex/`, `config.toml`, Codex session/transcript, exact model selection, reasoning-effort record, or model-switch log was found in the project root and inspected project artifacts. **[FILL IN: provide session/config exports if available]**.
- This run did not modify application source, data, or Git history. `CODEX_EVIDENCE_PACK.md` was the requested document update; `AGENTS.md` was already untracked and was not modified by the evidence task.
