#!/usr/bin/env node
/**
 * Build index.json (DSH plugin market index, format 1) and the README table
 * from sources.json and live GitHub metadata.
 *
 * Usage:
 *   GITHUB_TOKEN=$(gh auth token) node scripts/build-index.mjs
 *
 * Network is only used to read repository metadata, package.json, and icons.
 * Nothing is installed or executed.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SOURCES_FILE = path.join(ROOT, 'sources.json')
const INDEX_FILE = path.join(ROOT, 'index.json')
const README_FILE = path.join(ROOT, 'README.md')
const API = 'https://api.github.com'
const MAX_INLINE_ICON_BYTES = 32 * 1024

function getToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim()
  try {
    return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}

const token = getToken()
const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'dsh-plugin-trove-builder',
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

async function api(route, { notFound = null } = {}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(`${API}${route}`, { headers, signal: AbortSignal.timeout(30000) })
      if (response.status === 404 && notFound !== undefined) return notFound
      if (!response.ok) throw new Error(`${route} -> HTTP ${response.status}`)
      return response.json()
    } catch (error) {
      if (attempt === 2) throw error
      await sleep(1000 * (attempt + 1))
    }
  }
}

function headCommitDate(commit) {
  return Math.floor(Date.parse(commit.commit.committer.date) / 1000)
}

function authorOf(pkg, repo) {
  const author = pkg.author
  if (typeof author === 'string' && author.trim() !== '') return author.trim()
  if (author && typeof author === 'object' && typeof author.name === 'string' && author.name.trim() !== '') return author.name.trim()
  return repo.owner?.login ?? repo.full_name.split('/')[0]
}

function iconPathOf(pkg) {
  const candidates = [pkg.exports?.['./icon'], pkg.icon]
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue
    const cleaned = candidate.replace(/^\.\//u, '')
    if (cleaned === '' || cleaned.startsWith('/') || cleaned.split('/').includes('..')) continue
    if (/\.(svg|png|jpe?g|webp)$/iu.test(cleaned)) return cleaned
  }
  return undefined
}

/**
 * Latest published npm version. Entries whose repository uses non-SHA-1 git
 * objects (or that only ship through npm) can opt in with `"source": "npm"`
 * in sources.json; the DSH index format only accepts 40-hex commit IDs for
 * git sources.
 */
async function npmVersion(packageName) {
  const response = await fetch(`https://registry.npmjs.org/${encodeURIComponent(packageName)}`, {
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error(`npm registry ${packageName} -> HTTP ${response.status}`)
  const metadata = await response.json()
  const version = metadata['dist-tags']?.latest
  const manifest = version === undefined ? undefined : metadata.versions?.[version]
  const published = version === undefined ? undefined : metadata.time?.[version]
  if (manifest === undefined || typeof version !== 'string' || typeof published !== 'string') {
    throw new Error(`npm registry ${packageName}: latest version or publish time is unavailable`)
  }
  if (manifest.name !== packageName) {
    throw new Error(`npm registry ${packageName}: manifest names ${String(manifest.name)}`)
  }
  return {
    version,
    publishTimestamp: Math.floor(Date.parse(published) / 1000),
    engines: manifest.engines?.dsh,
  }
}

const MIME = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}

async function inlineIcon(repoFullName, sha, iconPath) {
  if (iconPath === undefined) return undefined
  const encoded = iconPath.split('/').map(encodeURIComponent).join('/')
  const file = await api(`/repos/${repoFullName}/contents/${encoded}?ref=${sha}`, { notFound: null })
  if (!file || typeof file.content !== 'string') return undefined
  const bytes = Buffer.from(file.content, 'base64')
  if (bytes.length === 0 || bytes.length > MAX_INLINE_ICON_BYTES) return undefined
  const mime = MIME[path.extname(iconPath).toLowerCase()]
  if (!mime) return undefined
  return `data:${mime};base64,${bytes.toString('base64')}`
}

const sources = JSON.parse(readFileSync(SOURCES_FILE, 'utf8'))
const categoryIds = new Set(Object.keys(sources.categories))
const labelIds = new Set(Object.keys(sources.labels))

if (sources.schema !== 'dsh-plugin-trove/1') {
  throw new Error(`unsupported sources schema: ${String(sources.schema)}`)
}

const plugins = []
for (const source of sources.sources) {
  if (!categoryIds.has(source.category)) {
    throw new Error(`${source.repo}: category ${source.category} is not declared in sources.json`)
  }
  for (const label of source.labels ?? []) {
    if (!labelIds.has(label)) {
      throw new Error(`${source.repo}: label ${label} is not declared in sources.json`)
    }
  }

  const repo = await api(`/repos/${source.repo}`)
  const branch = repo.default_branch
  const commit = await api(`/repos/${source.repo}/commits/${encodeURIComponent(branch)}`)
  const sha = commit.sha
  const contents = await api(`/repos/${source.repo}/contents/package.json?ref=${sha}`, { notFound: null })
  if (!contents || typeof contents.content !== 'string') {
    throw new Error(`${source.repo}: no package.json at ${branch}@${sha.slice(0, 7)}`)
  }
  const pkg = JSON.parse(Buffer.from(contents.content, 'base64').toString('utf8'))
  if (pkg.dsh?.bundle?.patch === undefined) {
    throw new Error(`${source.repo}: package.json does not declare dsh.bundle.patch`)
  }
  if (typeof pkg.name !== 'string' || typeof pkg.version !== 'string') {
    throw new Error(`${source.repo}: package.json is missing name or version`)
  }

  const icon = await inlineIcon(source.repo, sha, iconPathOf(pkg)).catch(() => undefined)
  let versionEntry
  if (source.source === 'npm') {
    const npm = await npmVersion(pkg.name)
    versionEntry = {
      version: npm.version,
      publishTimestamp: npm.publishTimestamp,
      source: { type: 'npm' },
      ...(typeof npm.engines === 'string' ? { engines: { dsh: npm.engines } } : {}),
    }
  } else {
    versionEntry = {
      version: pkg.version,
      publishTimestamp: headCommitDate(commit),
      source: { type: 'git', url: repo.html_url, commit: sha },
      ...(typeof pkg.engines?.dsh === 'string' ? { engines: { dsh: pkg.engines.dsh } } : {}),
    }
  }
  const entry = {
    name: pkg.name,
    title: source.title,
    description: source.description,
    ...(icon === undefined ? {} : { icon }),
    author: authorOf(pkg, repo),
    homepage: typeof pkg.homepage === 'string' && /^https?:\/\//u.test(pkg.homepage) ? pkg.homepage : repo.html_url,
    repository: { url: repo.html_url },
    metadata: {
      category: source.category,
      labels: source.labels ?? [],
      sortKeys: { github_stars: repo.stargazers_count },
    },
    versions: [versionEntry],
  }
  plugins.push({ ...entry, _stars: repo.stargazers_count, _category: source.category, _repo: repo.html_url, _engines: pkg.engines?.dsh })
  console.log(`✓ ${entry.name}@${versionEntry.version}  ${source.repo}  (${icon ? 'icon' : 'no icon'}${source.source === 'npm' ? ', npm' : ''})`)
}

const declare = entries =>
  Object.fromEntries(Object.entries(entries).map(([id, text]) => [id, { title: text }]))

const index = {
  format: 1,
  title: sources.title,
  description: sources.description,
  metadata: {
    categories: declare(sources.categories),
    labels: declare(sources.labels),
    sortKeys: {
      github_stars: {
        title: { zh: 'GitHub 星标', en: 'GitHub stars' },
        order: 'desc',
      },
    },
  },
  plugins: plugins.map(({ _stars, _category, _repo, _engines, ...plugin }) => plugin),
}

writeFileSync(INDEX_FILE, `${JSON.stringify(index, null, 2)}\n`)
console.log(`\nindex.json written: ${plugins.length} plugins, ${token ? 'authenticated' : 'unauthenticated'} GitHub API`)

// Refresh the human-readable table between the README markers.
function escapeCell(text) {
  return String(text).replace(/\|/gu, '\\|').replace(/\n/gu, ' ')
}
const rows = []
for (const [categoryId, category] of Object.entries(sources.categories)) {
  const group = plugins.filter(plugin => plugin._category === categoryId)
  if (group.length === 0) continue
  rows.push(`### ${category.zh} · ${category.en}`)
  rows.push('')
  rows.push('| 插件 | 说明 | 仓库 |')
  rows.push('| --- | --- | --- |')
  for (const plugin of group) {
    const source = sources.sources.find(item => item.repo === plugin._repo.replace(/^https:\/\/github\.com\//u, ''))
    rows.push(`| **${escapeCell(plugin.title?.zh ?? plugin.name)}**<br>\`${escapeCell(plugin.name)}\` | ${escapeCell(source?.description?.zh ?? '')} | [${escapeCell(plugin._repo.replace(/^https:\/\/github\.com\//u, ''))}](${plugin._repo}) |`)
  }
  rows.push('')
}
const table = rows.join('\n').trim()
try {
  const readme = readFileSync(README_FILE, 'utf8')
  const start = '<!-- CATALOG:START -->'
  const end = '<!-- CATALOG:END -->'
  if (readme.includes(start) && readme.includes(end)) {
    const next = readme.replace(
      new RegExp(`${start}[\\s\\S]*?${end}`, 'u'),
      `${start}\n${table}\n${end}`,
    )
    writeFileSync(README_FILE, next)
    console.log('README table refreshed')
  }
} catch {
  console.log('README.md not found; skipped table refresh')
}
