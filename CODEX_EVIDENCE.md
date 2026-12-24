# Codex evidence pack

## Stages completed

1. **Repository inspection** — reviewed the ShopLedger modules and sample records to map invoice pricing, order dates, customer settlements, and inventory cancellation behavior.
2. **Fix planning** — traced each reported symptom to the smallest relevant library change and kept test data in memory.
3. **Implementation** — aligned invoice figures with checkout pricing; normalized dates for sorting and filtering; converted and validated settlement amounts; corrected final-unit stock checks and cancellation restoration.
4. **Verification** — added Node's built-in test coverage and ran `node --test` successfully (11 tests passed).
5. **Review and submission** — checked the diff with `git diff --check`, committed the work, pushed the branch to the public fork, and opened the pull request.

## Model and tool record

- **Model:** GPT-6-based Codex agent, as identified by the runtime.
- **Reasoning-effort setting:** not exposed to this session, so it is not reported.
- **Tools used:** local shell and Git, Node.js `node:test`, GitHub CLI, and repository/web access.

## Run the project

```sh
npm install
npm start
```

By default, the app listens at `http://localhost:3000`. To run the regression tests:

```sh
npm test
```

This runs Node's built-in `node --test` runner.
