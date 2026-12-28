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
import { hashTarball } from './hash-archive.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SOURCES_FILE = path.join(ROOT, 'sources.json')
const INDEX_FILE = path.join(ROOT, 'index.json')
const README_FILE = path.join(ROOT, 'README.md')
const CHECKSUMS_FILE = path.join(ROOT, 'checksums.json')
// Cache of archive fingerprints keyed by tarball URL; avoids re-downloading
// archives that were already hashed.
const HASH_CACHE_FILE = path.join(ROOT, '.checksum-cache.json')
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
    tarball: manifest.dist?.tarball,
  }
}

/** Weekly npm downloads for one package, or null when the package is not on npm. */
async function npmWeeklyDownloads(packageName) {
  const response = await fetch(
    `https://api.npmjs.org/downloads/point/last-week/${encodeURIComponent(packageName)}`,
    { signal: AbortSignal.timeout(30000) },
  )
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`npm downloads ${packageName} -> HTTP ${response.status}`)
  const data = await response.json()
  return Number.isInteger(data.downloads) && data.downloads >= 0 ? data.downloads : null
}

/** Fetch a tarball and return its dsh-plugin-tree-v1 SHA-256/MD5 fingerprint. */
async function fingerprintOf(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(90000) })
  if (!response.ok) throw new Error(`GET ${url} -> HTTP ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes.length < 2 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
    throw new Error(`GET ${url} did not return a gzip archive`)
  }
  return hashTarball(bytes)
}

/** Same-version npm tarball fingerprint, used when the GitHub archive is unavailable. */
async function npmTarballFingerprint(packageName, version) {
  const meta = await fetch(`https://registry.npmjs.org/${encodeURIComponent(packageName)}/${encodeURIComponent(version)}`, {
    signal: AbortSignal.timeout(20000),
  })
  if (!meta.ok) return null
  const data = await meta.json()
  const url = data.dist?.tarball
  if (typeof url !== 'string') return null
  return fingerprintOf(url)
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
const checksums = {}
let hashCache = {}
try {
  hashCache = JSON.parse(readFileSync(HASH_CACHE_FILE, 'utf8'))
  if (hashCache === null || typeof hashCache !== 'object' || Array.isArray(hashCache)) hashCache = {}
} catch {
  hashCache = {}
}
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
  let tarballUrl
  if (source.source === 'npm') {
    const npm = await npmVersion(pkg.name)
    tarballUrl = npm.tarball
    versionEntry = {
      version: npm.version,
      publishTimestamp: npm.publishTimestamp,
      source: { type: 'npm' },
      ...(typeof npm.engines === 'string' ? { engines: { dsh: npm.engines } } : {}),
    }
  } else {
    tarballUrl = `https://codeload.github.com/${source.repo}/tar.gz/${sha}`
    versionEntry = {
      version: pkg.version,
      publishTimestamp: headCommitDate(commit),
      source: { type: 'git', url: repo.html_url, commit: sha },
      ...(typeof pkg.engines?.dsh === 'string' ? { engines: { dsh: pkg.engines.dsh } } : {}),
    }
  }
  const weeklyDownloads = await npmWeeklyDownloads(pkg.name).catch(() => null)
  let fingerprint = typeof tarballUrl === 'string' && tarballUrl !== '' ? hashCache[tarballUrl] ?? null : null
  if (fingerprint === null && typeof tarballUrl === 'string' && tarballUrl !== '') {
    try {
      fingerprint = await fingerprintOf(tarballUrl)
    } catch (error) {
      const fallback = await npmTarballFingerprint(pkg.name, versionEntry.version).catch(() => null)
      if (fallback !== null) {
        fingerprint = fallback
        console.log(`~ ${pkg.name}@${versionEntry.version}: fingerprint from npm tarball (${error.message})`)
      } else {
        console.warn(`! ${pkg.name}@${versionEntry.version}: fingerprint unavailable (${error.message})`)
      }
    }
  }
  const sortKeys = { github_stars: repo.stargazers_count }
  if (weeklyDownloads !== null) sortKeys.npm_weekly_downloads = weeklyDownloads
  if (fingerprint !== null && tarballUrl) {
    hashCache[tarballUrl] = fingerprint
    checksums[`${pkg.name}@${versionEntry.version}`] = {
      sha256: fingerprint.sha256,
      md5: fingerprint.md5,
      files: fingerprint.files,
      bytes: fingerprint.bytes,
      source: tarballUrl,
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
      sortKeys,
    },
    versions: [versionEntry],
  }
  plugins.push({
    ...entry,
    _stars: repo.stargazers_count,
    _downloads: weeklyDownloads,
    _category: source.category,
    _repo: repo.html_url,
  })
  console.log(`✓ ${entry.name}@${versionEntry.version}  ${source.repo}  (${icon ? 'icon' : 'no icon'}${source.source === 'npm' ? ', npm' : ''}, ${weeklyDownloads === null ? 'no npm downloads' : `${weeklyDownloads} dl/week`}, ${fingerprint ? 'hashed' : 'no hash'})`)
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
      npm_weekly_downloads: {
        title: { zh: 'npm 周下载量', en: 'npm weekly downloads' },
        order: 'desc',
      },
    },
  },
  plugins: plugins.map(({ _stars, _downloads, _category, _repo, ...plugin }) => plugin),
}

writeFileSync(INDEX_FILE, `${JSON.stringify(index, null, 2)}\n`)
writeFileSync(CHECKSUMS_FILE, `${JSON.stringify({
  schema: 'dsh-plugin-trove/checksums/1',
  algorithm: 'dsh-plugin-tree-v1',
  generatedAt: new Date().toISOString(),
  entries: checksums,
}, null, 2)}\n`)
writeFileSync(HASH_CACHE_FILE, `${JSON.stringify(hashCache, null, 2)}\n`)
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
  rows.push('| 插件 | 说明 | 星标 | 周下载 | 仓库 |')
  rows.push('| --- | --- | ---: | ---: | --- |')
  for (const plugin of group) {
    const source = sources.sources.find(item => item.repo === plugin._repo.replace(/^https:\/\/github\.com\//u, ''))
    rows.push(`| **${escapeCell(plugin.title?.zh ?? plugin.name)}**<br>\`${escapeCell(plugin.name)}\` | ${escapeCell(source?.description?.zh ?? '')} | ${plugin._stars} | ${plugin._downloads === null ? '—' : plugin._downloads} | [${escapeCell(plugin._repo.replace(/^https:\/\/github\.com\//u, ''))}](${plugin._repo}) |`)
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
