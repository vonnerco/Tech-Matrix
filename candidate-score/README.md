# Candidate Score — Zoho Recruit read flow

Node integration that pulls candidates from Zoho Recruit for scoring.

## Setup

```sh
npm install
cp .env.example .env   # then fill in real values
```

Required environment variables:

| Variable | Purpose |
| --- | --- |
| `ZOHO_CLIENT_ID` | OAuth self-client ID |
| `ZOHO_CLIENT_SECRET` | OAuth self-client secret |
| `ZOHO_REFRESH_TOKEN` | Long-lived refresh token |
| `ZOHO_API_DOMAIN` | Region host, e.g. `https://www.zohoapis.com` |
| `ZOHO_ACCOUNTS_DOMAIN` | Optional. Accounts host for token refresh; derived from `ZOHO_API_DOMAIN` when omitted |
| `ZOHO_RECRUIT_API_DOMAIN` | Optional. Recruit host for API calls; derived as `https://recruit.zoho.<region>` when omitted |

`.env` holds credentials and is git-ignored. Never commit it.

Verify the OAuth setup at any time:

```sh
npm run auth:check   # prints OK + a masked access token
```

## Token handling

`src/auth.js` exchanges `ZOHO_REFRESH_TOKEN` for an access token and caches it in memory, refreshing automatically five minutes before expiry. Concurrent callers share one refresh request.

```js
const { getAccessToken, clearTokenCache } = require('./src/auth');

async function run() {
    const token = await getAccessToken();              // cached while valid
    const fresh = await getAccessToken({ forceRefresh: true });
    clearTokenCache();                                 // after changing credentials
}
```

## Zoho client

`src/zoho-client.js` adds the `Zoho-oauthtoken` header, refreshes once on `401`, and retries `429` using `Retry-After` (capped, with exponential fallback). Recruit uses `recruit.zoho.<region>`, derived from `ZOHO_API_DOMAIN`.

```js
const {
    getApplicationsForJob,
    getCandidatesForJob,
    getCandidate,
    updateCandidate
} = require('./src/zoho-client');

const apps = await getApplicationsForJob('ZR_1_JOB');   // numeric id or Job_Opening_ID
const candidates = await getCandidatesForJob('ZR_1_JOB');
const one = await getCandidate(candidates[0].id);
await updateCandidate(one.id, { Candidate_Status: 'Qualified' });
```

`getCandidatesForJob()` returns hydrated candidate records; pass `{ hydrate: false }` to get unique candidate ids only.

## Scoring input

`src/scoring-input.js` maps a Zoho candidate record to the scoring engine's input (C4.1):

```js
const { extractScoringInput } = require('./src/scoring-input');

const input = extractScoringInput(candidate, jobDescription);
// {
//   candidate_id: '1234567890',
//   name: 'Sarah Chen',
//   skills: ['python', 'django', 'aws'],
//   experience_years: 6,
//   current_title: 'Senior Backend Engineer',
//   education: 'MS Computer Science, Stanford',
//   job_requirements: {
//     required_skills: ['python', 'aws'],
//     min_experience: 3,
//     title_keywords: ['backend', 'senior']
//   }
// }
```

`Skill_Set`, `required_skills`, and `title_keywords` accept comma-separated strings or arrays; skills and keywords are trimmed and lowercased. `Years_of_Experience` / `min_experience` accept numbers or strings (`"5"`, `"5.5"`, `"5 years"`). `jobDescription` is optional; missing fields yield `''`, `[]`, or `0` instead of throwing.

## Inspecting a real candidate

Read-only: list candidate ids, or fetch one candidate, print the raw fields and the mapped input.

```sh
npm run inspect:candidate -- --list
npm run inspect:candidate -- --list 25
npm run inspect:candidate -- --first
npm run inspect:candidate -- 879320000000594001   # sandbox test candidate
npm run inspect:candidate -- <numeric-candidate-id>
```

## Verifying C4.3

Map one real candidate and check the result against the scoring engine's `ScoringInput` contract (`candidate_id`, `name`, `skills`, `experience_years`, `current_title`, `education`, `job_requirements`). Prints `PASS` or `FAIL` and exits non-zero on a shape mismatch.

```sh
npm run verify:c4.3 -- --first
npm run verify:c4.3 -- <numeric-candidate-id>
```

The verifier is read-only and reuses the inspector output. Empty `Skill_Set` or `Years_of_Experience` values still pass the contract (`[]` / `0`) and are reported as warnings. No job description is fetched, so `job_requirements` defaults to empty arrays / `0`.

## Manual testing

Prerequisites: `npm install`, and a filled `.env` for the live steps (see [Setup](#setup)). Run everything from `candidate-score/`.

### 1. Offline suite (no credentials)

```sh
npm run test:all
```

Expected tail:

```text
PASS  offline checks
```

Covers C4.1/C4.2 mapping and the C4.3 `ScoringInput` contract tests.

### 2. Live read-only checks (requires `.env`)

```sh
npm run test:all -- --live
```

Expected tail:

```text
PASS  offline + live checks
```

Runs the 8-check Zoho smoke test, then C4.3 against the first candidate in the org. Add `--iterations 20000 --seed 12345` to stress the fuzzer.

### 3. C4.3 against a specific candidate

```sh
npm run inspect:candidate -- --list
npm run inspect:candidate -- <numeric-candidate-id>
npm run verify:c4.3 -- <numeric-candidate-id>
```

Expected tail:

```text
Scoring engine contract:
  ScoringInput = { candidate_id, name, skills, experience_years, current_title, education, job_requirements }
PASS  C4.3 — mapped input matches the scoring engine shape
```

`WARN` lines for empty `Skill_Set` / `Years_of_Experience` are expected and do not fail the check. A real mismatch prints `FAIL  C4.3 — <reason>` and exits `1`.

### Manual checklist

| # | Command | Expected |
| --- | --- | --- |
| 1 | `npm run test:all` | `PASS  offline checks` |
| 2 | `npm run test:all -- --live` | `PASS  offline + live checks` (8 smoke checks + `PASS  C4.3`) |
| 3 | `npm run inspect:candidate -- --list` | Table with a numeric `id` |
| 4 | `npm run verify:c4.3 -- <id>` | `PASS  C4.3` |
| 5 | `npm test` | `34 passed, 0 failed` |
| 6 | `npm run test:fuzz -- 20000 12345` | `PASS  20000 cases (seed 12345)` |

## Testing

Unit tests for `extractScoringInput()` (C4.1/C4.2) and the scoring contract (C4.3):

```sh
npm test
```

Seeded fuzz test for malformed inputs and output invariants:

```sh
npm run test:fuzz
npm run test:fuzz -- 20000 12345   # iterations, seed
```

Read-only smoke test (no writes to Zoho):

```sh
npm run smoke
```

Optional target job:

```sh
ZOHO_SMOKE_JOB_ID=ZR_1_JOB npm run smoke
```

Without it, the first job opening in the org is used. Details: [`scripts/README.md`](scripts/README.md).

## Layout

C2, C3, and C4 are implemented. `scoring-engine.js` has the `ScoringInput` contract validator; `scoreCandidate()` and `integration.js` remain scaffolds until end-to-end wiring.

```text
candidate-score/
├── .env                 # credentials (git-ignored)
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
├── scripts/
│   ├── test-all.js            # C2–C4 runner, npm run test:all
│   ├── test-scoring-input.js  # C4.1/C4.2/C4.3 unit tests, npm test
│   ├── fuzz-scoring-input.js  # C4.1/C4.2 fuzz test, npm run test:fuzz
│   ├── inspect-candidate.js   # C4.1/C4.2 output + C4.3 prep
│   ├── verify-c4-3.js         # C4.3 contract, npm run verify:c4.3
│   └── smoke.js               # C2/C3 smoke test
└── src/
    ├── auth.js          # C2.1–C2.3 token management — complete
    ├── zoho-client.js   # C3.1–C3.3 API client — complete
    ├── scoring-input.js # C4.1/C4.2 mapping — complete
    ├── scoring-engine.js # C4.3 contract + scoreCandidate scaffold
    └── integration.js   # post-C4 orchestrator, npm start — scaffold
```

### Script → task map

All scripts live in Phase C. Subtask IDs match the build guide.

| File | Task | Subtasks |
| --- | --- | --- |
| `src/auth.js` | C2 — token management | C2.1–C2.3 |
| `src/zoho-client.js` | C3 — API client | C3.1–C3.3 |
| `src/scoring-input.js` | C4 — scoring inputs | C4.1, C4.2 |
| `src/scoring-engine.js` | C4 — scoring inputs | C4.3 contract |
| `src/integration.js` | post-C4 | end-to-end wiring |
| `scripts/test-all.js` | C2–C4 | runs C4.3 (live) |
| `scripts/test-scoring-input.js` | C4 | C4.1, C4.2, C4.3 |
| `scripts/fuzz-scoring-input.js` | C4 | C4.1, C4.2 |
| `scripts/inspect-candidate.js` | C4 | C4.1, C4.2, C4.3 |
| `scripts/verify-c4-3.js` | C4 | C4.3 |
| `scripts/smoke.js` | C2, C3 | C2.1–C2.3, C3.1–C3.3 |
