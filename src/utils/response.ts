import type { Action, Response, Headers } from 'integreat'
import { RequestError, Response as GotResponse } from 'got'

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
) =>
  headers
    ? Object.fromEntries(
        Object.entries(headers)
          .filter(([, value]) => value !== undefined)
          .map(([key, value]) => [key.toLowerCase(), value]),
      )
    : undefined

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
