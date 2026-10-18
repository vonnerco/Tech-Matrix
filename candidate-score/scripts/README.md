# Scripts

## Manual test checklist

Run from `candidate-score/`. No credentials are needed unless a step says `--live`.

| # | Task | Command | Expected |
| --- | --- | --- | --- |
| 1 | C2–C4 | `npm run test:all` | `PASS  offline checks` |
| 2 | C4.3 | `npm run test:all -- --live` | `PASS  offline + live checks` (8 smoke checks + `PASS  C4.3`) |
| 3 | C4.1–C4.3 | `npm run inspect:candidate -- --list` | Table with a numeric `id` |
| 4 | C4.3 | `npm run verify:c4.3 -- --first` | `PASS  C4.3` |
| 5 | C4.3 | `npm run verify:c4.3 -- <id>` | `PASS  C4.3` |
| 6 | C4.1–C4.3 | `npm test` | `34 passed, 0 failed` |
| 7 | C4.1/C4.2 | `npm run test:fuzz -- 20000 12345` | `PASS  20000 cases (seed 12345)` |
| 8 | C2/C3 | `npm run smoke` | `8 passed, 0 failed` |

Full C4.3 flow:

```sh
npm run inspect:candidate -- --list        # copy a numeric id
npm run verify:c4.3 -- <numeric-id>        # shape contract
npm run verify:c4.3 -- --first             # first candidate in the org
```

Expected tail for either verifier form:

```text
Scoring engine contract:
  ScoringInput = { candidate_id, name, skills, experience_years, current_title, education, job_requirements }
PASS  C4.3 — mapped input matches the scoring engine shape
```

Warnings for empty `Skill_Set` / `Years_of_Experience` are expected and still pass (`[]` / `0`). A mismatch prints `FAIL  C4.3 — <reason>` and exits `1`.

## `test-all.js` — C2–C4 — manual test runner

Run from `candidate-score/`:

```sh
npm run test:all
npm run test:all -- --live
npm run test:all -- --live --iterations 20000 --seed 12345
```

Default runs the unit and fuzz suites. `--live` adds the read-only Zoho smoke test and verifies the first candidate against the scoring contract (requires `.env`). Prints a final `PASS` or `FAIL` summary and sets exit code `1` if any suite fails.

## `test-scoring-input.js` — C4.1/C4.2 + C4.3 — unit tests

Run from `candidate-score/`:

```sh
npm test
```

Pure, offline tests for `extractScoringInput()`: identity fields, comma/array skills, lowercasing, numeric/prose experience, job-description mapping, and missing or malformed fields. Also covers `validateScoringInput()`: required keys, string fields, skill arrays, numeric experience, nested `job_requirements`, and unknown keys. No Zoho credentials required.

Exit code `0` when all tests pass; `1` when any fail.

## `fuzz-scoring-input.js` — C4.1/C4.2 — seeded fuzz test

Run from `candidate-score/`:

```sh
npm run test:fuzz
npm run test:fuzz -- 20000 12345   # iterations, seed
```

Generates random Zoho-shaped records (strings, arrays, numbers, nulls, malformed values) and asserts the output contract: the seven `ScoringInput` keys, string identity fields, lowercased trimmed skill arrays, a finite non-negative `experience_years`, and complete `job_requirements`. Deterministic per seed, so failures are reproducible. No credentials required.

## `inspect-candidate.js` — C4.1/C4.2 support, C4.3 prep — real candidate inspector

Run from `candidate-score/`:

```sh
npm run inspect:candidate -- --list
npm run inspect:candidate -- --list 25
npm run inspect:candidate -- --first
npm run inspect:candidate -- 879320000000594001   # sandbox test candidate
npm run inspect:candidate -- <numeric-candidate-id>
```

Read-only: `--list [count]` lists up to 10 candidates by default (capped at 200) with their numeric `id`, `Candidate_ID`, name, and email. `--first` fetches and maps the first candidate in the org. With an id, it fetches one candidate and prints `Candidate_ID`, name, email, title, `Skill_Set`, and `Years_of_Experience` with their types, then prints the mapped scoring input. Warns when no skills or zero experience are extracted. Requires `.env` credentials.

## `verify-c4-3.js` — C4.3 — real-candidate scoring contract

Run from `candidate-score/`:

```sh
npm run verify:c4.3 -- --first
npm run verify:c4.3 -- <numeric-candidate-id>
```

Fetches one candidate (read-only), prints the same raw/mapped view as the inspector, then validates the mapped input against `ScoringInput` from `src/scoring-engine.js`: `candidate_id`, `name`, `skills`, `experience_years`, `current_title`, `education`, and `job_requirements` (with `required_skills`, `min_experience`, `title_keywords`). Prints `PASS  C4.3` or `FAIL  C4.3` and exits `1` on a mismatch. Empty Zoho fields map to `''` / `[]` / `0` and produce warnings, not failures. Requires `.env` credentials.

## `smoke.js` — C2.1–C2.3 + C3.1–C3.3 — read-only Zoho smoke test

Run from `candidate-score/`:

```sh
npm run smoke
```

Target a specific job opening (numeric record id or `Job_Opening_ID`):

```sh
# Git Bash / WSL / macOS / Linux
ZOHO_SMOKE_JOB_ID=ZR_1_JOB npm run smoke
```

```powershell
# PowerShell
$env:ZOHO_SMOKE_JOB_ID="ZR_1_JOB"; npm run smoke
Remove-Item Env:ZOHO_SMOKE_JOB_ID
```

If unset, the first job opening in the org is used. If the org has no jobs, job checks are skipped.

### What it checks

| Check | Verifies |
| --- | --- |
| API base URL | Region maps to `https://recruit.zoho.<region>/recruit/v2` |
| `GET /Candidates` | Token works and the response has `data[]` |
| `getCandidate()` | Returns the requested candidate id |
| `GET /Job_Openings` | Job module is readable |
| `getApplicationsForJob()` | Applications load for the chosen job |
| `getCandidatesForJob()` | Applications hydrate into candidate records |
| `updateCandidate()` guard | Empty fields are rejected before any HTTP request |
| 429 handling | `Retry-After` is honored and the request is retried |

### Safety

- Read-only: no create/update/delete calls reach Zoho.
- Uses credentials from `candidate-score/.env`.
- The 429 test runs against a local `127.0.0.1` mock server.

### Output and exit code

```text
PASS  <check> — <detail>
FAIL  <check> — <error>
SKIP  <check> — <reason>

N passed, M failed
```

Exit code `0` when all checks pass; `1` when any fail.

### Common failure

`too many requests` from the token endpoint: Zoho accounts rate-limits rapid refreshes. Wait a few minutes and rerun.
