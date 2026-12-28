#!/usr/bin/env node
/**
 * Validate index.json with the official DSH plugin market index validator.
 *
 * Resolution order:
 *   1. the local devDependency (@deepseek-ai/dsh-plugin-market-index)
 *   2. the running DSH installation ($DSH_INSTALL_DIR)
 *
 * The second path lets the script run before `npm install` on a machine that
 * already has DSH installed.
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const INDEX_FILE = path.join(ROOT, 'index.json')
const CHECKSUMS_FILE = path.join(ROOT, 'checksums.json')
const INDEX_SOURCE = 'git+https://github.com/ZRL4142142/dsh-plugin-trove.git'

async function loadValidator() {
  try {
    return await import('@deepseek-ai/dsh-plugin-market-index')
  } catch {
    // Fall through to the DSH installation.
  }
  const installDir = process.env.DSH_INSTALL_DIR
  if (installDir) {
    try {
      const require = createRequire(path.join(installDir, 'package.json'))
      const entry = require.resolve('@deepseek-ai/dsh-plugin-market-index')
      return await import(pathToFileURL(entry).href)
    } catch {
      // Fall through to the final error.
    }
  }
  throw new Error(
    'Cannot find @deepseek-ai/dsh-plugin-market-index. Run `npm install`, or set DSH_INSTALL_DIR to a DSH installation.',
  )
}

const { parseMarketIndex } = await loadValidator()
const index = JSON.parse(readFileSync(INDEX_FILE, 'utf8'))
const validated = parseMarketIndex(index, INDEX_SOURCE)

const versionCount = validated.plugins.reduce((sum, plugin) => sum + plugin.versions.length, 0)
const categories = new Set(validated.plugins.map(plugin => plugin.metadata.category ?? '(none)'))
const missingVersions = validated.plugins.filter(plugin => plugin.versions.length === 0)

if (missingVersions.length > 0) {
  throw new Error(`plugins without versions: ${missingVersions.map(plugin => plugin.name).join(', ')}`)
}

// Cross-check the checksum manifest against the index.
const checksums = JSON.parse(readFileSync(CHECKSUMS_FILE, 'utf8'))
if (checksums.schema !== 'dsh-plugin-trove/checksums/1') {
  throw new Error(`unsupported checksums schema: ${String(checksums.schema)}`)
}
if (checksums.algorithm !== 'dsh-plugin-tree-v1') {
  throw new Error(`unexpected checksum algorithm: ${String(checksums.algorithm)}`)
}
const expectedKeys = new Set()
for (const plugin of validated.plugins) {
  for (const version of plugin.versions) expectedKeys.add(`${plugin.name}@${version.version}`)
}
for (const key of expectedKeys) {
  if (!Object.hasOwn(checksums.entries, key)) throw new Error(`checksums.json is missing ${key}`)
  const entry = checksums.entries[key]
  if (!/^[0-9a-f]{64}$/u.test(entry.sha256)) throw new Error(`${key}: sha256 is not 64 lowercase hex characters`)
  if (!/^[0-9a-f]{32}$/u.test(entry.md5)) throw new Error(`${key}: md5 is not 32 lowercase hex characters`)
}

console.log(
  `index.json is valid: ${validated.plugins.length} plugins, ${versionCount} versions, `
  + `${categories.size} categories, ${Object.keys(validated.metadata.labels).length} labels, `
  + `${Object.keys(checksums.entries).length} checksums`,
)
