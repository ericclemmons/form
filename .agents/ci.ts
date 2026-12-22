import * as CI from '@effect-ci/ci'

const install = CI.step('install', function* () {
  const source = yield* CI.Source
  const workspace = yield* source.checkout()
  return yield* workspace.exec('pnpm install --frozen-lockfile')
})

// As on any CI. No Nx Cloud, and no Nx process that outlives the check.
const env = 'CI=true NX_NO_CLOUD=true NX_DAEMON=false'
const nx = (target: string) =>
  `${env} pnpm nx run-many --target=${target} --exclude='examples/**'`

export const format = CI.step('format', function* () {
  const workspace = yield* install
  yield* workspace.exec(
    "pnpm prettier --experimental-cli --ignore-unknown --check '**/*'",
  )
})

export const lint = CI.step('lint', function* () {
  const workspace = yield* install
  yield* workspace.exec(nx('test:eslint'))
})

export const types = CI.step('types', function* () {
  const workspace = yield* install
  yield* workspace.exec(nx('test:types'))
})

export const test = CI.step('test', function* () {
  // react-form's tests run in Chrome.
  yield* CI.image(new URL('./ci/Dockerfile', import.meta.url))
  const workspace = yield* install
  yield* workspace.exec(nx('test:lib'))
})

export const build = CI.step('build', function* () {
  const workspace = yield* install
  yield* workspace.exec(`${env} pnpm build:all`)
})

const checks = CI.all([format, lint, types, test, build])

export default CI.on({
  Push: () => checks,
  PullRequest: () => checks,
  MergeQueue: () => checks,
})
