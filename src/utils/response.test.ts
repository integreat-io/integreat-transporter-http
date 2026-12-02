import test from 'node:test'
import assert from 'node:assert/strict'

import { httpResponseFromResponse } from './response.js'

// Setup

const challenges = [
  {
    scheme: 'Basic',
    realm: 'Our wonderful API',
    params: { charset: 'UTF-8' },
  },
]

// Tests -- httpResponseFromResponse

test('should return status code, headers, and body from response', () => {
  const response = { status: 'ok', data: [{ id: 'ent1' }] }
  const expected = {
    statusCode: 200,
    headers: { 'content-type': 'application/json' },
    body: '[{"id":"ent1"}]',
  }

  const ret = httpResponseFromResponse(response)

  assert.deepEqual(ret, expected)
})

test('should map response status to status code', () => {
  assert.equal(httpResponseFromResponse({ status: 'queued' }).statusCode, 201)
  assert.equal(httpResponseFromResponse({ status: 'notfound' }).statusCode, 404)
  assert.equal(
    httpResponseFromResponse({ status: 'noaccess', reason: 'noauth' })
      .statusCode,
    401,
  )
  assert.equal(httpResponseFromResponse({ status: 'error' }).statusCode, 500)
})

test('should return string data as body', () => {
  const response = { status: 'ok', data: '<p>Hello</p>' }

  const ret = httpResponseFromResponse(response)

  assert.equal(ret.body, '<p>Hello</p>')
})

test('should return undefined body when response has no data', () => {
  const response = { status: 'ok' }

  const ret = httpResponseFromResponse(response)

  assert.equal(ret.body, undefined)
})

test('should normalize response headers and let them override content-type', () => {
  const response = {
    status: 'ok',
    data: '<p>Hello</p>',
    headers: {
      'Content-Type': 'text/html',
      'X-Correlation-Id': '12345',
      'x-empty': undefined,
    },
  }
  const expectedHeaders = {
    'content-type': 'text/html',
    'x-correlation-id': '12345',
  }

  const ret = httpResponseFromResponse(response)

  assert.deepEqual(ret.headers, expectedHeaders)
})

test('should set www-authenticate header from challenges on noauth', () => {
  const response = { status: 'noaccess', reason: 'noauth' }
  const options = { challenges }
  const expectedHeaders = {
    'content-type': 'application/json',
    'www-authenticate': 'Basic realm="Our wonderful API", charset="UTF-8"',
  }

  const ret = httpResponseFromResponse(response, options)

  assert.deepEqual(ret.headers, expectedHeaders)
})

test('should set www-authenticate header from challenge without params', () => {
  const response = { status: 'noaccess', reason: 'noauth' }
  const options = { challenges: [{ scheme: 'Bearer' }] }

  const ret = httpResponseFromResponse(response, options)

  assert.equal(ret.headers['www-authenticate'], 'Bearer')
})

test('should not set www-authenticate header for other statuses', () => {
  const response = { status: 'noaccess', reason: 'unauthorized' }
  const options = { challenges }

  const ret = httpResponseFromResponse(response, options)

  assert.equal(ret.headers['www-authenticate'], undefined)
})
