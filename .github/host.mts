// The host's own install, check wrapper and reuse decision, each run in a fresh checkout and home, as in a Container.
import { execFileSync, spawnSync } from 'node:child_process'
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
const [, , origin, name] = process.argv as [string, string, string, string]
const at = process.cwd()
const Supersede = await import(`${at}/packages/ci/src/supersede.ts`)
const { BranchState, runSuperseded } = await import(
  `${at}/packages/cloudflare/src/branch-supersede.ts`
)
const { projectInstall } = await import(
  `${at}/apps/effect-ci/src/standalone-program.ts`
)
const values = new Map<string, unknown>()
const storage = {
  get: async (key: string) => values.get(key),
  put: async (key: any, value?: unknown) => {
    for (const [n, e] of typeof key === 'string'
      ? [[key, value] as const]
      : Object.entries(key))
      values.set(n, structuredClone(e))
  },
  delete: async (keys: any) => {
    for (const n of [keys].flat()) values.delete(n)
  },
  list: async ({ prefix }: { prefix: string }) =>
    new Map(
      [...values]
        .filter(([n]) => n.startsWith(prefix))
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    ),
}
const state = new BranchState(storage as any)
const options: any = {
  coordinator: Object.assign(state, {
    watch: async () => {},
    unwatch: async () => {},
  }),
  branch: 'feature',
  protected: false,
  environment: 'image',
  changes: async (from: string, to: string) =>
    Supersede.commitChanges(origin, from, to),
  subscribe: async () => async () => {},
}
const git = (...args: string[]) =>
  execFileSync(
    'git',
    ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args],
    { cwd: origin, encoding: 'utf8' },
  ).trim()
const checkout = '/workspace/repository'
const run = async (label: string, revision: string) => {
  await state.push(revision)
  rmSync(checkout, { recursive: true, force: true })
  rmSync('/workspace/.effect-ci-install', { recursive: true, force: true })
  rmSync('/workspace/.effect-ci-install.json', { force: true })
  const env: NodeJS.ProcessEnv = {
    ...Object.fromEntries(
      Object.entries(process.env).filter(
        ([n]) => !/^(GITHUB|RUNNER|EFFECT_CI|npm_|ACTIONS)/i.test(n),
      ),
    ),
    HOME: mkdtempSync('/tmp/home-'),
    PNPM_CONFIG_STORE_DIR: '/home/runner/form-store',
    PNPM_CONFIG_SIDE_EFFECTS_CACHE: 'false',
  }
  const shell = (command: string) => {
    const { status, stdout, stderr } = spawnSync('/bin/sh', ['-c', command], {
      cwd: checkout,
      encoding: 'utf8',
      env,
      maxBuffer: 1 << 28,
    })
    writeFileSync(`/tmp/host-${name}-${label}.log`, stdout + stderr, {
      flag: 'a',
    })
    return { exitCode: status ?? 1, stdout, stderr }
  }
  let ran = false,
    installed = 0,
    took = 0
  const result = await runSuperseded(options, {
    stepId: name,
    command: `env EFFECT_CI_NO_LOCAL=1 EFFECT_CI_HOSTED_APPROVALS=1 EFFECT_CI_HOST_WORKSPACE=1 effect-ci run ${name} --format=text`,
    root: checkout,
    cwd: checkout,
    run: label,
    commit: revision,
    interrupt: async () => {},
    execute: async (command: string) => {
      ran = true
      execFileSync('git', ['clone', '-q', origin, checkout])
      execFileSync('git', ['checkout', '-q', revision], { cwd: checkout })
      let s = Date.now()
      const install = shell(projectInstall('pnpm install --frozen-lockfile'))
      installed = Date.now() - s
      if (install.exitCode) throw Error(install.stdout + install.stderr)
      s = Date.now()
      const done = shell(command)
      took = Date.now() - s
      return done
    },
    readFile: async (path: string) =>
      existsSync(`${checkout}/${path}`)
        ? readFileSync(`${checkout}/${path}`, 'utf8')
        : undefined,
  })
  const last = [...values]
    .filter(([n, v]) => n.startsWith('attempt:') && (v as any).run === label)
    .map(([, v]) => v as any)[0]
  const reads = last?.reads
    ? `${Object.keys(last.reads.files).length} files, ${Object.keys(last.reads.dirs).length} folders`
    : 'reads not known'
  console.log(
    `${label.padEnd(14)} ${ran ? 'RAN   ' : 'REUSED'} exit ${result.exitCode}  install ${installed} ms, check ${took} ms; ${reads}`,
  )
  if (last?.reads)
    writeFileSync(
      `/tmp/host-${name}-${label}.reads.json`,
      JSON.stringify(last.reads),
    )
}
const edit = (file: string, text: string) => {
  appendFileSync(`${origin}/${file}`, text)
  git('add', '-A')
  git('commit', '-qm', file)
  return git('rev-parse', 'HEAD')
}
const back = () => {
  git('reset', '-q', '--hard', 'HEAD~1')
}
const base = git('rev-parse', 'HEAD')
await run('1-first', base)
await run('2-same-commit', base)
await run('3-readme', edit('README.md', '\nA line.\n'))
await run(
  '4-react-form',
  edit('packages/react-form/src/index.ts', '// a comment\n'),
)
await run(
  '5-form-core',
  edit('packages/form-core/src/index.ts', '// a comment\n'),
)
await run('6-docs', edit('docs/overview.md', '\nA line.\n'))
await run(
  '7-type-error',
  edit(
    'packages/form-core/src/index.ts',
    "export const broken: number = 'x'\n",
  ),
)
git('revert', '--no-edit', 'HEAD')
await run('8-fixed', git('rev-parse', 'HEAD'))
await run(
  '9-broken-test',
  edit(
    'packages/form-core/tests/broken.spec.ts',
    "import { expect, it } from 'vitest'\n\nit('is broken', () => {\n  expect(1).toBe(2)\n})\n",
  ),
)
console.log(
  (await state.timeline())
    .map((line: string) => line.slice(25, 420))
    .join('\n'),
)
