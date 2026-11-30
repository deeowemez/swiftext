# Swiftext

[![CI](https://github.com/deeowemez/swiftext/actions/workflows/ci.yml/badge.svg)](https://github.com/deeowemez/swiftext/actions/workflows/ci.yml)

Highlight a PDF in colours, and Swiftext turns the highlights into a formatted outline as you
go. Each colour is a style you choose (heading level, list, bold, size, indent and so on), so a
yellow highlight can become a Heading 2 and a green one a bullet point. Export the outline to
Word, PDF or Markdown, or copy it.

## Features

- **Upload PDF or Word files** (up to 10 MB). Word files are converted to PDF on upload.
- **Colour profiles:** up to 15 colours, each with a label and a text style. Pick a colour from
  the right-click menu or with the keys 1–9.
- **Live outline** in reading order. Rearrange it by dragging, or sort it back by position.
- **Area highlights** (hold Alt and drag) for figures and tables; they appear as images.
- **Undo and redo** (⌘Z / ⇧⌘Z or Ctrl+Z / Ctrl+Y), an eraser, comments on highlights.
- **Autosave**, with a status label and a warning before you leave with unsaved changes.
- **Export** to Word (.docx), PDF, Markdown, or copy as rich text.
- **Files page:** search, sort, tags, rename, thumbnails, and delete with confirmation.

## How it fits together

| Part | Stack |
| --- | --- |
| `frontend/` | React 18, TypeScript, Vite, Tailwind, `react-pdf-highlighter-extended` (pdf.js), Quill for the outline |
| `backend/` | Node 22, Express, PostgreSQL (users, files, highlights), DynamoDB (colour profiles) |
| Auth | Firebase Authentication. The browser sends the Firebase ID token; the API verifies it and takes the user from the token, never from the request. |
| Conversion | LibreOffice, run without a shell and with a timeout, for Word → PDF |

Uploaded PDFs and area-highlight images are stored on the API server's disk under
`STORAGE_PATH`. Highlights are saved as JSON per file.

### API

All routes except `/health` need `Authorization: Bearer <Firebase ID token>`. Errors are JSON
`{ "error": "…" }`.

| Method and path | What it does |
| --- | --- |
| `GET /health` | Database and DynamoDB check |
| `GET /api/me`, `PUT /api/me` | Current user (created on first call with default colours); set the username |
| `GET /api/files`, `POST /api/files` | List files; upload one (multipart field `file`) |
| `GET /api/files/:id/content` | The PDF |
| `PATCH /api/files/:id`, `DELETE /api/files/:id` | Rename or tag; delete with its highlights |
| `GET /api/files/:id/highlights`, `PUT …` | Load or save the file's highlights |
| `GET /api/profile`, `PUT /api/profile` | Load or replace the colour profiles |
| `POST /api/export/pdf` | Convert an exported .docx to PDF |

## Running it locally

You need Node 22, Docker (for Postgres), a Firebase project with Email/Password and Google
sign-in enabled, DynamoDB (an AWS account, or the DynamoDB Local container in the compose file), and LibreOffice for Word files.

```sh
# Backend
cd backend
cp .env.example .env          # fill in; see the comments in the file
npm install
docker compose up -d postgres dynamodb-local   # 127.0.0.1:5432 and :8000
npm run dynamo:create-table   # once (set AWS_DYNAMO_ENDPOINT for DynamoDB Local)
npm start                     # applies migrations, then listens on PORT (5000)

# Frontend (another terminal)
cd frontend
cp .env.example .env          # Firebase web config and VITE_BACKEND_URL
npm install
npm run dev                   # http://localhost:5173
```

`docker compose up` without a service name also runs the API in a container. It needs
`backend/.env` and the Firebase service-account key at `backend/firebase-service-account.json`
(passed in as a compose secret; it is gitignored).

## Scripts and tests

| Where | Command | What |
| --- | --- | --- |
| `frontend/` | `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` | ESLint, TypeScript, Vitest unit tests (outline and undo history), production build |
| `backend/` | `npm test` | Vitest and supertest against a real Postgres (`TEST_DATABASE_URL`; the schema is wiped on each run) with Firebase and DynamoDB faked |
| root | `npm run test:e2e` | Playwright: signed-out pages, and the editor against a fake backend. See [`tests/e2e/README.md`](tests/e2e/README.md). |

For the backend tests, start a throwaway database first:

```sh
docker run -d --rm --name swiftext-test-pg -e POSTGRES_PASSWORD=test -p 127.0.0.1:55432:5432 postgres:16
```

GitHub Actions runs all of these on every push and pull request (`.github/workflows/ci.yml`),
plus `npm audit` and a Docker build. Dependabot opens grouped update PRs weekly.

## Deploying

- **Frontend:** `npm run build` and upload `frontend/dist` to static hosting (S3 + CloudFront,
  Netlify, …). It is a single-page app: the host must serve `index.html` for unknown paths
  (on CloudFront, map 403 and 404 to `/index.html` with status 200), or reloading `/files` or
  `/edit/12` fails.
- **Backend:** the `backend/Dockerfile` image (Node 22 with LibreOffice, runs as a non-root
  user). Give it a persistent volume for `STORAGE_PATH`, set `CORS_ORIGINS` to the frontend's
  origin, and provide the Firebase key through `FIREBASE_SERVICE_ACCOUNT` or
  `GOOGLE_APPLICATION_CREDENTIALS`.
- In the Google Cloud console, restrict the Firebase web API key to your site's domains.

## Limits

- Files live on one server's disk, so the API can't be scaled out as it is.
- Files and highlights are kept until you delete them; there's no account deletion in the app yet.
- Exports use Quill's formats: Word export supports headings 1–2, bullet and numbered lists and
  images; other styles are approximated.
