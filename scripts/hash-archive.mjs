#!/usr/bin/env node
/**
 * Compute SHA-256 / MD5 fingerprints of a plugin archive in the same
 * `dsh-plugin-tree-v1` format used by dsh-plugin-integrity-guard.
 *
 * Usage:
 *   node scripts/hash-archive.mjs <tarball-url-or-file>
 *
 * The archive is a tar.gz whose entries are read into memory as
 * { path, data } and hashed deterministically:
 *   header "dsh-plugin-tree-v1\0"
 *   for each entry in bytewise path order:
 *     frame "F", path, decimal size, file bytes   (regular file)
 *     frame "L", path, link target                (symlink)
 * where each frame is a 4-byte big-endian length followed by UTF-8 bytes.
 *
 * The top-level directory of a GitHub/npm tarball (e.g. `repo-abc123/`) is
 * stripped, matching the layout of the installed package directory.
 * `node_modules` and `.git` entries are skipped, as in the plugin guard.
 */
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'

const HEADER = Buffer.from('dsh-plugin-tree-v1\0', 'utf8')
const SKIPPED = new Set(['node_modules', '.git'])

function cString(header, start, end) {
  return header.subarray(start, end).toString('utf8').replace(/\0.*$/su, '')
}

/** Minimal POSIX tar reader: returns { path, type, data, link } entries. */
function readTar(buffer) {
  const entries = []
  let offset = 0
  while (offset + 512 <= buffer.length) {
    const header = buffer.subarray(offset, offset + 512)
    if (header.every(byte => byte === 0)) break
    const name = cString(header, 0, 100)
    const prefix = cString(header, 345, 500)
    const path = prefix ? `${prefix}/${name}` : name
    const size = parseInt(cString(header, 124, 136).trim() || '0', 8)
    const typeFlag = String.fromCharCode(header[156] || 48)
    const link = cString(header, 157, 257)
    const dataStart = offset + 512
    const data = buffer.subarray(dataStart, dataStart + size)
    if (path !== '') entries.push({ path: path.replace(/^\.\//u, ''), type: typeFlag, data, link })
    offset = dataStart + Math.ceil(size / 512) * 512
  }
  return entries
}

function frame(hashes, value) {
  const bytes = Buffer.isBuffer(value) ? value : Buffer.from(value, 'utf8')
  const size = Buffer.allocUnsafe(4)
  size.writeUInt32BE(bytes.length)
  for (const hash of hashes) {
    hash.update(size)
    hash.update(bytes)
  }
}

function stripTop(entries) {
  const first = entries[0]?.path ?? ''
  const slash = first.indexOf('/')
  if (slash <= 0) return entries
  const top = first.slice(0, slash)
  const nested = entries.filter(entry => entry.path === top || entry.path.startsWith(`${top}/`))
  return nested.map(entry => ({ ...entry, path: entry.path === top ? '' : entry.path.slice(top.length + 1) }))
}

function isSkipped(relative) {
  return relative === '' || relative.split('/').some(segment => SKIPPED.has(segment))
}

/**
 * @param {Buffer} tarball gzip-compressed tar bytes
 * @returns {{ sha256: string, md5: string, files: number, bytes: number }}
 */
export function hashTarball(tarball) {
  const entries = stripTop(readTar(gunzipSync(tarball)))
    .filter(entry => !isSkipped(entry.path) && entry.type !== '5' && entry.type !== 'x' && entry.type !== 'g' && entry.type !== 'K')
  entries.sort((left, right) => Buffer.compare(Buffer.from(left.path), Buffer.from(right.path)))
  const hashes = [createHash('sha256'), createHash('md5')]
  for (const hash of hashes) hash.update(HEADER)
  let files = 0
  let bytes = 0
  for (const entry of entries) {
    if (entry.type === '2') {
      frame(hashes, 'L')
      frame(hashes, entry.path)
      frame(hashes, entry.link)
      continue
    }
    frame(hashes, 'F')
    frame(hashes, entry.path)
    frame(hashes, String(entry.data.length))
    for (const hash of hashes) hash.update(entry.data)
    files += 1
    bytes += entry.data.length
  }
  return { sha256: hashes[0].digest('hex'), md5: hashes[1].digest('hex'), files, bytes }
}

async function readSource(source) {
  if (/^https?:\/\//u.test(source)) {
    const response = await fetch(source, { signal: AbortSignal.timeout(120000) })
    if (!response.ok) throw new Error(`GET ${source} -> HTTP ${response.status}`)
    return Buffer.from(await response.arrayBuffer())
  }
  return readFile(source)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const source = process.argv[2]
  if (!source) {
    console.error('Usage: node scripts/hash-archive.mjs <tarball-url-or-file>')
    process.exit(1)
  }
  console.log(JSON.stringify(hashTarball(await readSource(source)), null, 2))
}
