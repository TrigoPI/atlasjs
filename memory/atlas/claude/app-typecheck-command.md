---
name: app-typecheck-command
description: "In apps/bump-royal and apps/tiled-sandbox, a bare `tsc --noEmit` checks NOTHING and always looks green — use `pnpm --filter <app> typecheck`."
type: reference
modified: 2027-01-01
---

The `tsconfig.json` of these apps is a solution file: `"files": []` plus `references`. So `npx tsc --noEmit` in the app folder typechecks **zero files** and exits 0. It is a no-op that looks like a pass.

The real command is:

```bash
pnpm --filter bump-royal typecheck   # = tsc -b, walks every referenced project
```

To check a single target, name it: `tsc --noEmit -p tsconfig.app.json`, from the app folder.

**Why:** found on dino-brawl (deleted on 2027-01-01), where a whole session reported "TSC OK" on the bare command. The right one showed a TS1484 that would have broken the build, plus 12 older errors.

**How to apply:** never claim an app typechecks on a bare `tsc`. The real check also catches what vitest never will, notably type-only imports (see [[vite-type-only-imports]]).
