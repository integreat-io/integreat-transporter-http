import test from 'node:test'
import assert from 'node:assert/strict'

import { prepareIncoming } from './incoming.js'

// Tests

test('should prepare incoming options with defaults', () => {
  const options = { challenges: [{ scheme: 'Bearer' }] }
  const expected = {
    host: [],
    path: [],
    port: 8080,
    sourceService: undefined,
    challenges: [{ scheme: 'Bearer', realm: undefined, params: {} }],
    caseSensitivePath: false,
  }

  const ret = prepareIncoming(options)

  assert.deepEqual(ret, expected)
})
