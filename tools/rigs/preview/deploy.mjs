/* PREVIEW DEPLOY (owner, 15 Dec 2026: "auto update based on the localhost the vercel link, and later after the final
   decision we can push based on roles").

   Two links:
   - Preview: the Vercel project `idp-policy-preview`. This script builds what localhost serves (the main checkout,
     uncommitted work included) and deploys it there with the Vercel CLI. Nothing goes to GitHub.
   - Live: `idp-policy-engine-zrhl`, deployed by Vercel from GitHub main, as before. It moves only on the owner's push,
     with his picks of what goes and to which lines.

   Run from anywhere in the repo or a worktree:  node tools/rigs/preview/deploy.mjs   (or npm run preview:vercel)

   - The build is `npm run build` in the main checkout, so a type error stops the deploy and the preview never breaks.
   - The deploy folder is local-archive/idp-policy-preview (git-ignored). Its .vercel/ link to the project is kept
     between runs; the first run creates the project, named after the folder.
   - NODE_OPTIONS=--use-system-ca: this machine's network re-signs HTTPS with a certificate Windows trusts but Node
     does not ("self-signed certificate in certificate chain"). Node reads the Windows store instead. Certificate
     checks stay on.
   - version.json in the deploy says which commit and how many uncommitted files it was built from. */

import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const sh = (cmd, cwd, env = process.env) => execSync(cmd, { cwd, env, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim()

const common = sh('git rev-parse --path-format=absolute --git-common-dir', process.cwd())
const root = path.dirname(common)
const stage = path.join(root, 'local-archive', 'idp-policy-preview')
const env = { ...process.env, NODE_OPTIONS: [process.env.NODE_OPTIONS, '--use-system-ca'].filter(Boolean).join(' ') }

const commit = sh('git log -1 --format=%h', root)
const uncommitted = sh('git status --short -- src public index.html', root).split('\n').filter(Boolean).length
console.log(`Building the main checkout at ${commit} (${uncommitted} uncommitted file${uncommitted === 1 ? '' : 's'})…`)
execSync('npm run build', { cwd: root, stdio: 'inherit' })

/* Fresh files every run; the project link stays. */
mkdirSync(stage, { recursive: true })
for (const f of readdirSync(stage)) if (f !== '.vercel') rmSync(path.join(stage, f), { recursive: true, force: true })
cpSync(path.join(root, 'dist'), stage, { recursive: true })
writeFileSync(path.join(stage, 'version.json'), JSON.stringify({ commit, uncommitted, builtAt: new Date().toISOString() }, null, 2))

console.log(existsSync(path.join(stage, '.vercel')) ? 'Deploying to idp-policy-preview…' : 'First run: creating the idp-policy-preview project…')
/* The deploy itself prints the deployment's own URL on stdout; the stable link is the project's alias. On its first
   run the CLI also connected the GitHub repo to the project (the folder sits inside the repo), which would have let a
   push to main rebuild the preview from GitHub; it was disconnected on 15 Dec (`vercel git disconnect`). */
const out = sh('npx --no-install vercel deploy --prod --yes', stage, env)
const deployment = out.match(/https:\/\/\S+\.vercel\.app/)?.[0]
console.log(`\nPreview deployed: https://idp-policy-preview.vercel.app  (this build: ${deployment ?? 'see the Vercel dashboard'})`)
