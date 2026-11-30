# End-to-end tests

Playwright tests that drive the real frontend.

```sh
npm install               # in the repo root
npx playwright install    # browsers, once
npm run test:e2e          # starts the Vite dev server if it isn't running
```

- `home.spec.ts` needs only the frontend (with a valid `frontend/.env`).
- `files-and-editor.spec.ts` also needs the backend running and a Firebase test
  account. Set `E2E_EMAIL` and `E2E_PASSWORD` (for example in a root `.env` you source);
  without them these tests are skipped. Use a throwaway account: the tests upload and
  delete a file.
- `E2E_BASE_URL` points the tests at an already running or deployed frontend.
