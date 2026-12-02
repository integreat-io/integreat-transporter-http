import http from 'http'
import type { TransporterIncomingOptions } from '../types.js'

export const serverOptionsFromIncoming = ({
  keepAliveTimeout,
  headersTimeout,
  requestTimeout,
}: TransporterIncomingOptions = {}): http.ServerOptions => ({
  ...(keepAliveTimeout === undefined ? {} : { keepAliveTimeout }),
  ...(headersTimeout === undefined ? {} : { headersTimeout }),
  ...(requestTimeout === undefined ? {} : { requestTimeout }),
})

// Lets Node validate the options by creating a server that is never started
export function assertValidIncomingOptions(
  incoming?: TransporterIncomingOptions,
) {
  const serverOptions = serverOptionsFromIncoming(incoming)
  if (Object.keys(serverOptions).length === 0) {
    return
  }
  try {
    http.createServer(serverOptions)
  } catch (error) {
    throw new Error(
      `Invalid incoming options for HTTP transporter: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    )
  }
}
