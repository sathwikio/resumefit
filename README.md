# ResumeFit

ResumeFit compares your resume with a job description for manual review. It sends one request to the [OpenRouter Decisions API](https://openrouter.ai/docs/guides/features/decisions) using the free Perplexity Decider model. ResumeFit is based on [ATS Resume Checker](https://github.com/ankii08/ats-checker) and distributed under the original [MIT license](LICENSE).

## Run locally

Use Node.js 22.13 or later. Copy `.env.example` to `.env.local` and set these server-side variables.

| Variable | Value |
| --- | --- |
| `OPENROUTER_API_KEY` | An OpenRouter API key |
| `OPENROUTER_MODEL` | `perplexity/pplx-decider-v1.3:free` by default. You can also pin a dated free v1.3 revision. |
| `APP_PASSWORD` | A long, randomly generated password used to sign in |

Run `npm ci` and `npm run dev`, then visit [localhost:3000](http://localhost:3000). For a production Node server, run `npm run build` and `npm start`.

## Deploy

**Vercel.** In the Vercel dashboard, select **Add New → Project**, import your GitHub repository, and keep the automatically detected **Next.js** preset. Add the variables above under **Environment Variables** for each environment you want enabled, then select **Deploy**. GitHub integration builds future commits automatically. The API routes use the Node.js runtime.

**Docker.** Build with `docker build -t resumefit .` and run with `docker run --rm --env-file .env.local -p 127.0.0.1:3000:3000 resumefit`. For remote access on a VM, put the Node or Docker app behind an HTTPS reverse proxy that sets the forwarded protocol. Use literal env values in a Docker env file.

## Evaluation and privacy

- Upload a text-based PDF, DOCX, TXT, or JSON file up to 3 MB, or paste the text. JSON can be a string or a structured document with text values. PDF supports up to 200 pages. Uploads warn when a PDF page has no extractable text. Paste any relevant text from those pages into the editor. Complex PDF layouts may need editing.
- The combined evaluation limit is 100,000 characters. The app rejects oversized requests and provider-reported truncation. It removes common contact details with heuristics. Review the final redacted resume and job description before confirming. Go back to edit either document if sensitive details remain. OpenRouter and its provider receive the resulting text under their own data handling policies.
- The app keeps documents and results in memory during the workflow. It neither keeps a history nor logs document content. The browser holds a 12-hour HTTP-only sign-in cookie. Changing the password invalidates existing cookies. The page blocks repeated submissions while a request runs, and the server blocks overlapping evaluations within each instance.
- Rubric `1.0.0` uses five levels from 0 to 4. Each applicable score is multiplied by 25, then combined using the applicable weights. Missing or refused answers stop the evaluation. An explicitly non-applicable dimension is excluded.
- Eligibility is separate. An eligible or ineligible judgment requires verified passages in both documents. Missing eligibility evidence or unstated conditions yield Unknown. Supporting excerpts are checked against source text, and skill gaps reflect available evidence. The score is a rubric-based estimate for manual review. It does not represent an employer ATS result, interview odds, or a rejection decision.

## Verify

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. Install Chromium with `npx playwright install chromium` and run `npm run test:e2e` against the production build. Set `PLAYWRIGHT_CHROMIUM_PATH` if using an existing Chromium executable.

The tests use a documented Decisions-shaped fixture in `tests/decisions-response.json`. The browser suite intercepts the server's OpenRouter fetch locally and rejects repeated provider calls in that flow. A live check requires a valid API key.
