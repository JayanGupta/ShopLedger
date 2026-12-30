# AGENTS.md

ShopLedger helps shop staff manage retail and wholesale billing, inventory, and customer balances. Prioritize reliable end-to-end workflows. Do not add unrequested dependencies.

Sections 1-4 apply to every change. For new code, follow the conventions below and defer to the surrounding file when styles differ. Use judgment for trivial tasks.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.
- Don't change UI, behaviour or folder structure beyond what the task asks.
- Never restyle existing code to match this file. The style rules below are for the lines you write.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" -> "Write tests for invalid inputs, then make them pass"
- "Fix the bug" -> "Write a test that reproduces it, then make it pass"
- "Refactor X" -> "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] -> verify: [check]
2. [Step] -> verify: [check]
3. [Step] -> verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

## 5. Before editing

- Read the relevant files and inspect the working tree. Preserve concurrent edits and untracked files. Never run `git stash`, `git reset --hard`, or `git checkout -- <file>`.
- Reproduce the issue or run a relevant baseline check. Inspect actual output and logs. Report unrelated failures separately and leave other people's work intact.
- Ask for missing requirements, configuration, or credentials when they block progress. Never invent values.
- Keep typo and cosmetic fixes brief. Trace a feature or bug through its callers. For architecture, concurrency, security, performance, or broad refactors, examine failure modes and data integrity before editing.

## 6. Project structure and commands

ShopLedger uses Node.js, Express, CommonJS, plain browser JavaScript, HTML, CSS, and JSON storage.

| Location | Responsibility |
| --- | --- |
| `server.js` | Serve static assets, mount routers under `/api`, and serve printable invoices at `/orders/:id/invoice`. |
| `routes/` | Parse requests and return HTTP responses for products, orders, customers, and reports. |
| `lib/` | Own business rules and invoice rendering. Use `lib/store.js` for access to `data/db.json`. |
| `public/` | Keep markup in `index.html`, browser behavior in `js/app.js`, and styles in `css/style.css`. |

Run `npm install` from the repository root to install dependencies. Run `npm start` to launch `node server.js` and open http://localhost:3000. To change the port in PowerShell, set `$env:PORT = 3001` before starting. Restart after changing server code or `config.js`. Refresh the browser after changing static assets.

## 7. Planning and implementation

- For multi-file or architectural work, include affected files, edge cases, and checks in the numbered plan from section 4.
- Trace a similar workflow first. Define request and response shapes, stored fields, and expected side effects before changing an interface.
- Implement the smallest complete change. Update affected callers together and preserve existing contracts unless the task requires a change.
- Review the final diff and any untracked files for unintended edits, security risks, dead code, unnecessary work, and formatting churn.

## 8. Structure and reuse

- Search for existing helpers first. Give each business rule one owner. Keep HTTP details out of business logic.
- Prefer plain functions for stateless work. Introduce a class only when shared behavior or state warrants it. Avoid speculative frameworks and inheritance.
- Reuse configuration and path constants. Avoid repeated reads of the same data within one operation.
- Leave third-party code untouched. Only move or rename files or add top-level directories when required by the task or these guidelines.

## 9. JavaScript conventions

- Use two spaces, single quotes, and semicolons. Follow existing CommonJS patterns with `require`, `exports`, and `module.exports`.
- Use lowercase filenames, camelCase functions and variables, PascalCase classes, and uppercase snake case constants such as `DB_FILE`. Prefer `is` or `has` for booleans.
- Keep field names and meanings consistent across stored records, APIs, and browser code. Document non-obvious input and return shapes.
- Use Node's `path` utilities for filesystem paths and UTF-8 for text. Avoid machine-specific paths.
- Handle expected failures explicitly. Preserve useful error context and never silently swallow exceptions.

## 10. Comments and documentation

- Explain non-obvious decisions in plain English above the code. Use sentence case, plain ASCII except for quoted UI text, and no trailing period for short comments.
- Keep explanations to two or three lines. Reserve inline comments for units or brief notes. Use short section headings in long files when helpful.
- Summarize module responsibilities and document unfamiliar function contracts briefly. If logic must be mirrored, reference the counterpart on both sides.
- Omit obvious narration, change history, commented-out code, and TODOs. Report unfinished work in the handoff.

## 11. Browser interface

- Reuse the existing HTTP helpers, event patterns, and CSS classes. Keep browser code aligned with API responses.
- Show actionable errors in plain language. Keep unrelated layout, styling, and behavior unchanged.
- Keep authoritative calculations on the server. Check the affected browser workflow after changing either side of an API.

## 12. Billing and stored data

- Before changing totals, inspect `lib/pricing.js`, `lib/tax.js`, and `lib/coupons.js`. Trace the result through order creation and invoice rendering.
- Check how a write affects inventory and customer balances. Validate inputs before mutating records.
- Before testing writes, back up `data/db.json`. Stop the test server before restoring the backup. Protect concurrent changes and keep backup files and test transactions out of commits.

## 13. Verification gate

- Check `package.json` for available scripts. Run configured lint, typecheck, test, and build checks before finishing. There is currently no linter, formatter, typecheck, build step, or automated suite. `npm test` is a placeholder that exits with an error.
- For JavaScript changes, run `node --check <file>` on each changed script. For documentation-only edits, verify the instructions against the repository and review the rendered structure.
- For application changes, start with `GET /api/products`, then exercise the affected workflow in the browser. Check successful, boundary, and invalid inputs. Verify rejected writes leave data unchanged.
- For billing changes, compare the saved total with the printable invoice and verify expected stock and ledger changes.
- Add or update focused regression tests when practical. Use descriptive behavior names and isolated fixtures. Where manual checks are needed, record reproducible steps and expected results.
- Fix failures introduced by the change and rerun affected checks. Never weaken rules, skip tests, or mock away core logic to force a pass. Report what passed, failed, or could not run.

## 14. Git, releases, and project records

- Keep each commit focused on one logical change. Separate documentation into a `docs:` commit. Never commit secrets, `.env` files, or build artifacts.
- Use `type(scope): imperative summary` with an optional scope, lowercase summary, no final period, and at most 72 characters. Example: `fix(orders): correct coupon rounding on invoices`.
- Use `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `build`, `chore`, or `ci`. Omit trailers. Add a body of up to three short lines only when essential.
- In pull requests, describe the behavior change, link related issues, and include verification steps and results. Attach screenshots for visible UI or invoice changes.
- Keep `README.md` run and deployment instructions and existing CI workflows current when their behavior changes.
- After a meaningful milestone, append a brief entry to `docs/DEVLOG.md`, creating it if missing. Include the date, lifecycle stage, task summary, approach and effort level, files changed, and verification commands and outcomes.

## 15. Readable code

- Use full words and consistent shop terminology in code, messages, and docs. Make counts, amounts, units, and identifiers clear. Reserve single letters for short loop indices.
- Keep functions short and name each for its purpose. Give intermediate values names and use a simple loop when nested operations obscure the logic.
- For complex workflows, label the major steps in order. Name each business rule after what it does and explain unusual rules in terms shop staff would recognize.
- Return related results as objects with named fields. Describe non-obvious collection shapes and keep each term's meaning consistent throughout the workflow.
