# AFG AI — Integrated platform

AFG AI is a multilingual (Dari, Pashto, English) Next.js 15 / React 19 application. This release combines the planned development stages in one project while keeping optional services clearly configurable.

## Included modules

1. **Hybrid AI chat** — ordered OpenAI-compatible providers, automatic failover before streaming begins, streaming answers, Markdown, chat history in the browser.
2. **Accounts and cloud history** — optional Supabase email/password authentication and private chat synchronization with row-level security.
3. **Image studio** — optional OpenAI-compatible image generation endpoint.
4. **File analysis** — PDF, TXT, MD, CSV, JSON and LOG text extraction; send extracted content to the chat model.
5. **Web search** — server-side DuckDuckGo HTML search with result links.
6. **Operations** — environment-based secrets, request/file limits, mobile responsive interface, deployment guidance.

## Local run

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Configure hybrid chat

Set `AI_PROVIDERS` in `.env.local` or the hosting provider's environment settings. It must be a JSON array. Example shape:

```json
[
  {"name":"Primary","baseUrl":"https://provider.example/v1","apiKey":"YOUR_KEY","model":"MODEL_ID","enabled":true},
  {"name":"Backup","baseUrl":"https://backup.example/v1","apiKey":"YOUR_BACKUP_KEY","model":"BACKUP_MODEL","enabled":true}
]
```

Providers must expose `/chat/completions` with OpenAI-compatible streaming. The app tries providers in order when a provider fails before streaming starts. It cannot safely switch providers halfway through a streamed response. Never put real API keys in browser code or commit them to GitHub.

## Enable accounts and persistent chat sync

1. Create a Supabase project on its current free plan.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in local/deployment environment variables.
3. Run `supabase/schema.sql` in the Supabase SQL Editor.
4. Enable email/password authentication in Supabase Auth.

The app uses Supabase Auth and row-level security. The browser stores the access token locally. Configure Supabase email confirmation as desired. If Supabase variables are absent, local browser chat history still works; account and cloud-sync features report that they are not configured.

## Enable image generation

Set `IMAGE_API_KEY`, `IMAGE_BASE_URL`, and `IMAGE_MODEL` to an image-capable OpenAI-compatible provider. Image generation is not automatically free: many providers charge for images or do not include image generation in their free tier. Keep these variables server-side.

## File analysis

Supported formats: PDF, TXT, MD, CSV, JSON, LOG. Maximum upload size is 8 MB; extracted text is limited to 30,000 characters. Scanned/image-only PDFs may not contain extractable text and need OCR, which is not included in this release.

## Web search

The web search module uses DuckDuckGo's HTML results. Availability and markup can change, and search may be blocked by the deployment network. Search results are links/snippets; the app does not yet fetch and fact-check the full contents of every result.

## Deployment

Import the repository into a Next.js-compatible host such as Vercel. Add environment variables in the host dashboard, then redeploy. A free hosting plan has provider-defined build, runtime, bandwidth, and sleep/usage limits; it is not guaranteed to be unlimited.

## Known limitations / next hardening tasks

- Provider free quotas and model availability are controlled by third parties and can change.
- The temporary per-IP daily chat counter is in-memory; it resets when the server restarts and is not suitable for production abuse prevention. Add a persistent rate-limit store before public high-traffic launch.
- Cloud sync stores chat content in the user's Supabase project; apply retention and privacy policies before public launch.
- Authentication access tokens are kept in browser local storage in this implementation; for a higher-security public deployment, move sessions to secure, HTTP-only cookies and add refresh-token rotation.
- No OCR, audio transcription, voice, or native mobile app is included in this release.
