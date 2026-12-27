# Protected-content E2E (agent-browser)

This runbook uses `agent-browser` against a local production build served by
`@cloudflare/test-server` with mocked Turnstile/verifier responses and mock
Secret Store Workers.

1. Build production output and start the harness:

```sh
pnpm build
node tests/e2e/server.mjs
# E2E_URL=http://127.0.0.1:<port>/
```

2. Run the user flow with `agent-browser` (use a dedicated session):

```sh
agent-browser session id --scope worktree --prefix task
S=<session-name>
BASE=http://127.0.0.1:<port>

# Home lists protected entries with placeholders only.
agent-browser --session "$S" open "$BASE/"
agent-browser --session "$S" snapshot -i

# Protected post redirects to static unlock page.
agent-browser --session "$S" open "$BASE/posts/protected-demo"
agent-browser --session "$S" snapshot -i

# Submit wrong password -> persistent generic error.
agent-browser --session "$S" fill '#unlock-password' 'WrongPass123!'
agent-browser --session "$S" click '#unlock-submit'
agent-browser --session "$S" wait 1500
agent-browser --session "$S" eval "document.getElementById('unlock-error')?.textContent"

# Submit correct password -> redirect and protected body; reload stays unlocked.
agent-browser --session "$S" fill '#unlock-password' 'TestPass123!'
agent-browser --session "$S" click '#unlock-submit'
agent-browser --session "$S" wait 3000
agent-browser --session "$S" get url
agent-browser --session "$S" reload

# Gallery unlock and archive placeholder check.
agent-browser --session "$S" open "$BASE/gallery"
agent-browser --session "$S" open "$BASE/gallery/protected-demo"
# fill/unlock with TestPass123!

agent-browser --session "$S" close
```

# Phase 2 media checks:

# - unauthenticated /media/post/protected-demo/body.svg returns the SVG placeholder

# - after unlock, protected post/gallery HTML uses /media/... image URLs and the

# endpoint streams private R2 bytes directly; no _astro URL or real asset bytes leak.

Test credentials for the committed fixtures: password `TestPass123!`, pepper
`ERERERERERERERERERERERERERERERERERERERERERE=`. Replace or remove the
`protected-demo` demo fixtures before production deployment.
