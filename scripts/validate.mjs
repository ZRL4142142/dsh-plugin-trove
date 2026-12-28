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

console.log(
  `index.json is valid: ${validated.plugins.length} plugins, ${versionCount} versions, `
  + `${categories.size} categories, ${Object.keys(validated.metadata.labels).length} labels`,
)
