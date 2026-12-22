import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { zstdCompressSync } from 'node:zlib'
import { decompressAll, readSessionRecords } from '../src/session-store.js'

function compressed(value) {
  return zstdCompressSync(Buffer.from(value))
}

test('decompressAll decodes every concatenated zstd frame', () => {
  const buffer = Buffer.concat([compressed('first\n'), compressed('second\n'), compressed('third\n')])
  assert.equal(decompressAll(buffer).join(''), 'first\nsecond\nthird\n')
})

test('decompressAll keeps complete frames before a truncated live tail', () => {
  const last = compressed('unfinished\n')
  const buffer = Buffer.concat([compressed('first\n'), compressed('second\n'), last.subarray(0, 6)])
  assert.equal(decompressAll(buffer).join(''), 'first\nsecond\n')
})

test('decompressAll skips a damaged frame and keeps later frames', () => {
  const buffer = Buffer.concat([
    compressed('first\n'),
    compressed('damaged\n').subarray(0, 6),
    compressed('third\n'),
  ])
  assert.equal(decompressAll(buffer).join(''), 'first\nthird\n')
})

test('decompressAll handles thousands of frames without quadratic decompression', { timeout: 10000 }, () => {
  const frames = Array.from({ length: 3000 }, (_, index) => compressed(`{"seq":${index}}\n`))
  const records = decompressAll(Buffer.concat(frames)).join('').trim().split('\n')
  assert.equal(records.length, 3000)
  assert.equal(records[0], '{"seq":0}')
  assert.equal(records.at(-1), '{"seq":2999}')
})

test('readSessionRecords parses records spread across multiple zstd frames', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-plugin-feed-zstd-'))
  try {
    const file = join(dir, 'session.v4.jsonl.zstd')
    writeFileSync(file, Buffer.concat([
      compressed('{"seq":1,"type":"session"}\n'),
      compressed('{"seq":2,"type":"session/title"}\n'),
      compressed('{"seq":3,"type":"user/message"}\n'),
    ]))
    assert.deepEqual(readSessionRecords(file).map(record => record.seq), [1, 2, 3])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
