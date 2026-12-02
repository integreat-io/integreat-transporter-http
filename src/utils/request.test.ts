import test from 'node:test'
import assert from 'node:assert/strict'
import type { IncomingMessage } from 'http'

import { createAction, actionFromRequest } from './request.js'

// Setup

const createRequest = (url: string, host = 'localhost') =>
  ({
    method: 'GET',
    url,
    headers: { host },
    [Symbol.asyncIterator]() {
      return {
        next() {
          return Promise.resolve({ value: undefined, done: true })
        },
      }
    },
  }) as IncomingMessage

// Tests

test('should lowercase host when creating action from request', async () => {
  const port = 9060
  const request = {
    method: 'GET',
    url: '/ENTRIES?filter=all&format=json',
    headers: {
      host: 'LOCALHOST',
      'content-type': 'application/json',
    },
    [Symbol.asyncIterator]() {
      return {
        next() {
          return Promise.resolve({ value: undefined, done: true })
        },
      }
    },
  } as IncomingMessage
  const expectedAction = {
    type: 'GET',
    payload: {
      method: 'GET',
      hostname: 'localhost',
      port,
      path: '/ENTRIES',
      queryParams: {
        filter: 'all',
        format: 'json',
      },
      contentType: 'application/json',
      headers: {
        'content-type': 'application/json',
        host: 'LOCALHOST', // We don't touch the casing here
      },
    },
    meta: {},
  }

  const ret = await createAction(request, port)

  assert.deepEqual(ret, expectedAction)
})

test('should treat query params ending in brackets as an array', async () => {
  const port = 9061
  const request = {
    method: 'GET',
    url: '/entries?ids[]=ent1&ids[]=ent2&archived=true&pageSize=100',
    headers: {
      host: 'localhost',
      'content-type': 'application/json',
    },
    [Symbol.asyncIterator]() {
      return {
        next() {
          return Promise.resolve({ value: undefined, done: true })
        },
      }
    },
  } as IncomingMessage
  const expectedAction = {
    type: 'GET',
    payload: {
      method: 'GET',
      hostname: 'localhost',
      port,
      path: '/entries',
      queryParams: {
        ids: ['ent1', 'ent2'],
        archived: 'true',
        pageSize: '100',
      },
      contentType: 'application/json',
      headers: {
        'content-type': 'application/json',
        host: 'localhost',
      },
    },
    meta: {},
  }

  const ret = await createAction(request, port)

  assert.deepEqual(ret, expectedAction)
})

test('should return undefined when url is invalid', async () => {
  const port = 9062
  const request = {
    method: 'GET',
    url: '//',
    headers: {
      host: 'localhost',
    },
    [Symbol.asyncIterator]() {
      return {
        next() {
          return Promise.resolve({ value: undefined, done: true })
        },
      }
    },
  } as IncomingMessage

  const ret = await createAction(request, port)

  assert.equal(ret, undefined)
})

test('should return undefined when host header is invalid', async () => {
  const port = 9063
  const request = {
    method: 'GET',
    url: '/entries',
    headers: {
      host: 'local host',
    },
    [Symbol.asyncIterator]() {
      return {
        next() {
          return Promise.resolve({ value: undefined, done: true })
        },
      }
    },
  } as IncomingMessage

  const ret = await createAction(request, port)

  assert.equal(ret, undefined)
})

// Tests -- actionFromRequest

test('should create action from request with lower case path', async () => {
  const port = 9064
  const request = createRequest('/ENTRIES?filter=all')
  const expectedAction = {
    type: 'GET',
    payload: {
      method: 'GET',
      hostname: 'localhost',
      port,
      path: '/entries',
      queryParams: { filter: 'all' },
      contentType: undefined,
      headers: { host: 'localhost' },
    },
    meta: {},
  }

  const ret = await actionFromRequest(request, port)

  assert.deepEqual(ret, expectedAction)
})

test('should keep path case when caseSensitivePath is true', async () => {
  const port = 9065
  const request = createRequest('/ENTRIES')
  const options = { caseSensitivePath: true }

  const ret = await actionFromRequest(request, port, options)

  assert.equal(ret?.payload.path, '/ENTRIES')
})

test('should lower case path when caseSensitivePath is false', async () => {
  const port = 9066
  const request = createRequest('/ENTRIES')
  const options = { caseSensitivePath: false }

  const ret = await actionFromRequest(request, port, options)

  assert.equal(ret?.payload.path, '/entries')
})

test('should return undefined from actionFromRequest when url is invalid', async () => {
  const port = 9067
  const request = createRequest('//')

  const ret = await actionFromRequest(request, port)

  assert.equal(ret, undefined)
})
