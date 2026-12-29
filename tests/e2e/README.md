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

# - unauthenticated /media/post/protected-demo/body.webp returns the WebP placeholder

# - after unlock, protected post/gallery HTML uses /media/... image URLs and the

# endpoint streams private R2 bytes directly; no _astro URL or real asset bytes leak.

# Spoiler + Video.js + PhotoSwipe caption checks (agent-browser):

agent-browser --session "$S" open "$BASE/posts/feature-showcase"
agent-browser --session "$S" snapshot -i
agent-browser --session "$S" eval "Boolean(customElements.get('video-player')) && Boolean(document.querySelector('.mdx-video video-player video'))"
agent-browser --session "$S" eval "document.querySelector('.mdx-spoiler-toggle').click(); document.querySelector('.mdx-spoiler-content').style.filter"
agent-browser --session "$S" open "$BASE/gallery/sample-album"
agent-browser --session "$S" snapshot -i
agent-browser --session "$S" click '.gallery-grid img'
agent-browser --session "$S" wait --fn "Boolean(document.querySelector('.pswp__dynamic-caption'))"
agent-browser --session "$S" eval "document.querySelector('.pswp__dynamic-caption')?.textContent"
agent-browser --session "$S" press Escape
agent-browser --session "$S" open "$BASE/posts/feature-showcase"
agent-browser --session "$S" click '.markdown-content img'
agent-browser --session "$S" wait --fn "Boolean(document.querySelector('.pswp__dynamic-caption'))"
agent-browser --session "$S" eval "document.querySelector('.pswp__dynamic-caption')?.textContent"
agent-browser --session "$S" press Escape

# Protected video: establish a session via the unlock API from the browser origin

# (the harness mocks Turnstile server-side), then verify the /media URL and a 206

# byte-range response in the authenticated page.

agent-browser --session "$S" open "$BASE/"
agent-browser --session "$S" eval "fetch('/api/unlock', { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.5' }, body: JSON.stringify({ type: 'post', slug: 'protected-demo', password: 'TestPass123!', turnstileToken: 'ok-token' }) }).then(r => r.text())"
agent-browser --session "$S" open "$BASE/posts/protected-demo"
agent-browser --session "$S" wait --fn "Boolean(document.querySelector('.mdx-video video'))"
agent-browser --session "$S" eval "document.querySelector('.mdx-video video')?.getAttribute('src')"
agent-browser --session "$S" eval "fetch('/media/post/protected-demo/clip.mp4', { headers: { Range: 'bytes=0-9' } }).then(r => [r.status, r.headers.get('content-range')])"

Test credentials for the committed fixtures: password `TestPass123!`, pepper
`ERERERERERERERERERERERERERERERERERERERERERE=`. Replace or remove the
`protected-demo` demo fixtures before production deployment.
