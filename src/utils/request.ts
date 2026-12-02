import type http from 'http'
import { prepareIncoming } from './incoming.js'
import type { Action } from 'integreat'
import type { IncomingOptions } from '../types.js'

async function readDataFromRequest(request: http.IncomingMessage) {
  const buffers = []
  for await (const chunk of request) {
    buffers.push(chunk)
  }
  return Buffer.concat(buffers).toString()
}

function searchParamsToObject(searchParams: URLSearchParams) {
  const queryParams: Record<string, string | string[]> = {}
  for (const [key, value] of searchParams.entries()) {
    if (key.endsWith('[]')) {
      const bareKey = key.slice(0, -2)
      const arr = queryParams[bareKey] ?? [] // eslint-disable-line security/detect-object-injection
      queryParams[bareKey] = [...arr, value] // eslint-disable-line security/detect-object-injection
    } else {
      queryParams[key] = value // eslint-disable-line security/detect-object-injection
    }
  }
  return queryParams
}

function createUrl(url: string, host: string) {
  try {
    return new URL(url, `http://${host}`)
  } catch {
    return undefined // Invalid url
  }
}

function parseUrl(request: http.IncomingMessage) {
  if (request.url && request.headers.host) {
    const parts = createUrl(request.url, request.headers.host)
    if (!parts) {
      return undefined
    }
    return [
      parts.hostname,
      parts.port && Number.parseInt(parts.port, 10),
      parts.pathname,
      searchParamsToObject(parts.searchParams),
    ] as const
  }

  return []
}

const actionTypeFromRequest = (request: http.IncomingMessage) =>
  typeof request.method !== 'string' ||
  ['GET', 'OPTIONS'].includes(request.method)
    ? 'GET'
    : 'SET'

function contentTypeFromRequest(request: http.IncomingMessage) {
  const header = request.headers['content-type']
  if (typeof header === 'string') {
    return header.split(';')[0]
  }

  return undefined
}

export const lowerCaseActionPath = (action: Action): Action => ({
  ...action,
  payload: {
    ...action.payload,
    path:
      typeof action.payload.path === 'string'
        ? action.payload.path.toLowerCase()
        : undefined,
  },
})

export async function createAction(
  request: http.IncomingMessage,
  incomingPort: number,
): Promise<Action | undefined> {
  const parts = parseUrl(request)
  if (!parts) {
    return undefined
  }
  const [hostname, port, path, queryParams] = parts
  const data = await readDataFromRequest(request)

  // Note: We make `host` and `path` lowercase, as these will be compared with
  // the match values from the `incoming` options -- where it is also
  // lowercased. If `caseSensitivePath` is true, we don't lowercase `path`.
  return {
    type: actionTypeFromRequest(request),
    payload: {
      ...(data && { data }),
      method: request.method,
      hostname:
        typeof hostname === 'string' ? hostname.toLowerCase() : undefined,
      port: port || incomingPort,
      path: typeof path === 'string' ? path : undefined,
      queryParams,
      contentType: contentTypeFromRequest(request),
      headers: request.headers as Record<string, string>,
    },
    meta: {},
  }
}

/**
 * Create an action from an incoming http request, the way the transporter
 * does it when listening. `port` is used when the request has no port in
 * its host header.
 */
export async function actionFromRequest(
  request: http.IncomingMessage,
  port: number,
  options: IncomingOptions = {},
): Promise<Action | undefined> {
  const action = await createAction(request, port)
  return !action || prepareIncoming(options).caseSensitivePath
    ? action
    : lowerCaseActionPath(action)
}
