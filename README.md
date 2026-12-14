# GET A JOB

Upload your CV, check the detected profile and get job openings from public sources, ranked by how well they match. Each one shows where it comes from and links to its posting.

Live at https://get-a-job.giblabs.dev.

## What it does

- Opens on a home screen that explains the three steps: CV, profile and jobs.
- Reads the PDF in the browser (up to 5 MB and 10 pages) and shows its first page. The file is never sent to the server.
- Removes email addresses, phone numbers and links from the text before sending it. The cleanup is automatic and may miss things: the name and address can be included.
- Suggests an editable profile (job title, experience, skills, languages). It can also be filled in by hand.
- Filters by country, state or city, and work mode.
- Scores the 12 best placed jobs from 0 to 100, with a reason and the missing requirements. Lists up to 60.
- Adds search links to sites it does not query, such as LinkedIn or Indeed.
- Interface in the browser's language: Spanish, English, Portuguese, French, German and Italian are included. Other languages are machine translated while there is Groq quota.
- Privacy page at `/privacidad`.

No accounts and no database.

## Architecture

```
Browser                          Next.js server                      External
PDF -> text -> cleanup     --->  /api/perfil    ------------------>  Groq
editable profile           --->  /api/vacantes  ------------------>  sources in parallel
                                   dedupe, filter, rank  --------->  Groq (scoring)
```

| Folder | Contents |
| --- | --- |
| `app/` | Page and API routes |
| `components/` | Interface |
| `lib/cv/` | PDF reading and cleanup |
| `lib/ai/` | Groq client: profile, search terms and scoring |
| `lib/sources/` | One file per source |
| `lib/jobs/` | Normalizing, filtering, ranking and external links |
| `lib/limits.ts` | Daily limits and file store |
| `config/` | Companies queried on Greenhouse, Lever, Ashby, Workable and Teamtailor |
| `messages/` | Interface texts |

Next.js (App Router), React, TypeScript, `zod` and `pdfjs-dist`. Model `openai/gpt-oss-120b` on Groq.

- If Groq is unavailable, the profile is filled in by hand, only the typed job title is searched and the jobs are ranked without a score.
- If a source fails or answers only in part, the page says so and shows the rest.
- The server does not store the CV text or the profile. `DATA_DIR` holds daily counters, keyed by a hash of the IP address, and translations of searched job titles.

## Daily limits

Defined in `lib/limits.ts`. The day is counted in UTC.

| Use | Per IP | Whole site |
| --- | --- | --- |
| CV analyses | 10 | 14 |
| CV analysis attempts, failed ones included | 20 | 28 |
| Searches | 20 | no cap |
| AI scoring of a search | no cap of its own | 22 |
| Translation of the searched job title | no cap of its own | 20 |
| Translation of the interface into another language | 3 | 3 |
| Jooble requests, per country | no cap of its own | 90 |

## Running it

Requires Node 24.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

| Variable | Used for | If missing |
| --- | --- | --- |
| `GROQ_API_KEY` | Profile, job title translation and scoring | Manual profile and ranking without scores |
| `DATA_DIR` | Folder for counters and cache | Everything stays in memory |
| `JOOBLE_KEYS` | Jooble source, per country: `{"MX":"key"}` | Jooble is not queried |

The other sources need no key.

Production build:

```bash
npm run build
cp -R .next/static .next/standalone/.next/
node .next/standalone/server.js
```

This server does not read `.env.local`: set the variables in the environment when you start it.

## Deployment

The site runs on a server with Coolify. Every change to `main` that passes the tests in GitHub Actions is deployed automatically. Setup and common failures are in [deploy/coolify.md](deploy/coolify.md).

## Monitoring

`.github/workflows/uptime.yml` checks the page and the API twice an hour and fails, which makes GitHub send an email, when either stops answering. GitHub may delay scheduled runs, and disables them after 60 days without activity in the repository. Server errors are logged as one JSON line each (`instrumentation.ts`), without request bodies or query strings.

## Tests

```bash
npm run typecheck
npm test
```

Unit tests (Vitest, in `tests/`) use sample responses.

Scoring quality (`npm run quality`) runs the three CVs in `tests/fixtures/cv/` against the real model and job sources, using `GROQ_API_KEY` from `.env.local`. It spends about 12,000 tokens per CV and takes four minutes because of the per-minute limit.

Browser tests (Selenium, in `e2e/`) start from the CV step, which is the home page. They need Chrome and the app running without `GROQ_API_KEY`, because they check the fall back to the manual form when there is no AI:

```bash
npm run dev
npm run test:e2e
```

Run the second command in another terminal. For a different address, set `E2E_URL`.

## Sources and attribution

Each job shows the name of its source and links to its posting. Jobs from Greenhouse, Lever, Ashby, Workable and Teamtailor link to the company's page. Jobs from Jooble go through Jooble before reaching the original site. Those Jooble takes from JobLeads and Cronoshare are discarded. Terms read on 2026-12-07.

| Source | Key | Terms and open points |
| --- | --- | --- |
| [Get on Board](https://www.getonbrd.com) | No | Allows showing jobs with attribution and a link. The full legal text was not reviewed. |
| [Himalayas](https://himalayas.app) | No | Allows showing them with attribution. Does not say whether sending them to an external model counts as passing them to third parties. |
| [Jobicy](https://jobicy.com) | No | Allows showing them and analyzing them with AI, with attribution. |
| [Greenhouse](https://www.greenhouse.com) | No | Public read API. Does not say whether third parties may display the jobs. |
| [Lever](https://www.lever.co) | No | Public read API. Does not expressly allow displaying them on another site. |
| [Ashby](https://www.ashbyhq.com) | No | Public read API. Does not say whether third parties may display the jobs. |
| [Workable](https://www.workable.com) | No | Documented public query. Does not say whether third parties may display the jobs. Strict request limits. |
| [Teamtailor](https://www.teamtailor.com) | No | Documented RSS feed. Does not say whether third parties may display the jobs. |
| [Jooble](https://jooble.org) | Yes | No terms specific to the API; the key is granted for one particular site. |

LinkedIn, Indeed, Computrabajo, OCC Mundial, Adzuna, Talent.com, Talenteca, Bumeran, Workana and Portal del Empleo appear only as links, depending on the country. No content is extracted from them. Careerjet was not integrated because it requires sending it the visitor's IP address and user agent.

## Status and known limits

- Jooble uses one key per country: `JOOBLE_KEYS={"MX":"key","US":"key"}`. Tested with Mexico and the United States.
- The site is public and the open points in the table above are still unconfirmed.
- Match scores are an estimate from the model, with no measured evaluation.
- Coverage depends on the sources: several focus on remote or tech jobs.
