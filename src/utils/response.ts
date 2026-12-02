import type { Action, Response, Headers } from 'integreat'
import { RequestError, Response as GotResponse } from 'got'
import { prepareIncoming } from './incoming.js'
import type { IncomingOptions, ConnectionIncomingOptions } from '../types.js'

export const dataFromResponse = (response: Response) =>
  typeof response.data === 'string'
    ? response.data
    : response.data === null || response.data === undefined
      ? undefined
      : JSON.stringify(response.data)

export function statusCodeFromResponse(response: Response) {
  switch (response.status) {
    case 'ok':
    case 'noaction':
      return 200
    case 'queued':
      return 201
    case 'badrequest':
      return 400
    case 'autherror':
      return 401
    case 'noaccess':
      return response.reason === 'noauth' ? 401 : 403
    case 'notfound':
      return 404
    case 'timeout':
      return 408
    case 'toomany':
      return 429
    default:
      return 500
  }
}

export const normalizeHeaders = (
  headers?: Record<string, string | string[] | undefined>,
): Record<string, string | string[]> | undefined =>
  headers
    ? Object.fromEntries(
        Object.entries(headers)
          .filter(
            (entry): entry is [string, string | string[]] =>
              entry[1] !== undefined,
          )
          .map(([key, value]) => [key.toLowerCase(), value]),
      )
    : undefined

function wwwAuthHeadersFromOptions({ challenges }: ConnectionIncomingOptions) {
  if (Array.isArray(challenges) && challenges.length > 0) {
    // There may be more than one challenge, but we only support one for now
    const challenge = challenges[0]
    const params = [
      ...(challenge.realm ? [`realm="${challenge.realm}"`] : []),
      ...Object.entries(challenge.params).map(
        ([key, value]) => `${key}="${value}"`,
      ),
    ].join(', ')
    return {
      ['www-authenticate']: `${challenge.scheme}${params ? ` ${params}` : ''}`,
    }
  }

  return {}
}

function getHeadersAndSetAuthHeaders(
  response: Response,
  options: ConnectionIncomingOptions,
) {
  if (response.status === 'noaccess' && response.reason === 'noauth') {
    return { ...response.headers, ...wwwAuthHeadersFromOptions(options) }
  } else {
    return response.headers
  }
}

export interface HttpResponse {
  statusCode: number
  headers: Record<string, string | string[]>
  body?: string
}

export const createHttpResponse = (
  response: Response,
  options: ConnectionIncomingOptions,
): HttpResponse => ({
  statusCode: statusCodeFromResponse(response),
  headers: {
    'content-type': 'application/json',
    ...normalizeHeaders(getHeadersAndSetAuthHeaders(response, options)),
  },
  body: dataFromResponse(response),
})

/**
 * Create the http status code, headers, and body to respond with from an
 * Integreat response, the way the transporter does it when listening.
 */
export const httpResponseFromResponse = (
  response: Response,
  options: IncomingOptions = {},
): HttpResponse => createHttpResponse(response, prepareIncoming(options))

export const createResponse = (
  action: Action,
  status: string,
  data: unknown,
  error?: string,
  headers?: Headers,
): Response => ({
  ...action.response,
  status,
  ...(data !== undefined && data !== '' ? { data } : {}),
  ...(error !== undefined ? { error } : {}),
  ...(headers ? { headers } : {}),
})

const isGotResponse = (response: unknown): response is GotResponse =>
  !!response &&
  typeof response === 'object' &&
  typeof (response as GotResponse).statusCode === 'number'

interface ErrorDetails {
  statusCode?: number
  statusMessage?: string
  data?: unknown
  headers?: Headers
}

const extractFromRequestError = ({
  code,
  message,
  response,
}: RequestError): ErrorDetails => ({
  statusCode: code === 'ETIMEDOUT' ? 408 : undefined,
  statusMessage: message,
  headers: response?.headers,
})

const extractFromError = (error: unknown): ErrorDetails =>
  isGotResponse(error)
    ? {
        statusCode: error.statusCode,
        statusMessage: error.statusMessage,
        data: error.body,
        headers: error.headers,
      }
    : error instanceof RequestError
      ? extractFromRequestError(error)
      : error instanceof Error
        ? { statusMessage: error.message } // TODO: Return error.message in debug mode only?
        : { statusMessage: 'Unknown response' }

function responseStatusFromCode(statusCode?: number) {
  switch (statusCode) {
    case 400:
      return 'badrequest'
    case 401:
    case 403:
      return 'noaccess'
    case 404:
      return 'notfound'
    case 408:
      return 'timeout'
    case 429:
      return 'toomany'
    default:
      return 'error'
  }
}

function errorFromStatus(
  status: string,
  hasAuth: boolean,
  url: string,
  statusCode?: number,
  statusMessage?: string,
) {
  if (statusCode === undefined) {
    return `Server returned '${statusMessage}' for ${url}`
  } else {
    switch (status) {
      case 'noaccess':
        return hasAuth
          ? `Not authorized (${statusCode})`
          : `Service requires authentication (${statusCode})`
      case 'notfound':
        return `Could not find the url ${url}`
      default:
        return `Server returned ${statusCode} for ${url}`
    }
  }
}

export function createResponseWithError(
  action: Action,
  url: string,
  err: unknown,
) {
  const { statusCode, statusMessage, data, headers } = extractFromError(err)

  const status = responseStatusFromCode(statusCode)
  const error = errorFromStatus(
    status,
    !!action.meta?.auth,
    url,
    statusCode,
    statusMessage,
  )

  return createResponse(action, status, data, error, headers)
}
