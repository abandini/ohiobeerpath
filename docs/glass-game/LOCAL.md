# Play locally

From the worktree root, install the locked dependencies and prepare local D1 and R2.
The game ships with the Worker. The shared layout reads its styles and fonts from R2.

```sh
npm ci --ignore-scripts
npm run db:migrate:local
for file in assets/css/styles.css assets/css/mobile.css assets/css/pages/pages.css \
            assets/css/theme-2026-11.css assets/fonts/*.woff2 site.webmanifest service-worker.js
do
  npx wrangler r2 object put "ohio-beer-path-images/$file" --file="$file" --local
done
npm run dev -- --local
```

Open [Match the glass](http://127.0.0.1:8787/glass-game). The daily set changes at midnight Eastern.

## Verification

Run `npm run typecheck` and `npm test -- --run tests/unit/glass-game.test.ts`.
The repository's regression tests hard-code public hosts. Keep them local by routing those requests to local Workers.

For the keyboard walkthrough, use an existing Playwright installation with Chromium.
Set `NODE_PATH` to the directory containing the `playwright` package, such as another project's `node_modules`.
With Wrangler still running, run the following in a second terminal.

```sh
npx tsx tests/glass-game.browser.ts 8787
```

Set `GLASS_SCREENSHOTS=1` to regenerate the screenshots in this directory's `screens/` folder.
