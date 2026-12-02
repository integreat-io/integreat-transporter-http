import http from 'http'
import pThrottle from 'p-throttle'
import { isObject } from './utils/is.js'
import { prepareIncoming } from './utils/incoming.js'
import type { Connection, ServiceOptions } from './types.js'

const servers: Record<number, http.Server> = {}

const isInvalidThrottleOptions = (options: ServiceOptions) =>
  isObject(options.throttle) &&
  (typeof options.throttle.limit !== 'number' ||
    typeof options.throttle.interval !== 'number')

function prepareWaitFn(options: ServiceOptions) {
  if (options.throttle) {
    return pThrottle(options.throttle)(async () => undefined)
  } else {
    return undefined
  }
}

export default async function connect(
  options: ServiceOptions,
  _authentication: Record<string, unknown> | null,
  existingConnection: Connection | null,
): Promise<Connection | null> {
  if (existingConnection && existingConnection.status === 'ok') {
    return existingConnection
  }

  if (isInvalidThrottleOptions(options)) {
    // Return badrequest if we have throttle options, but they are invalid
    return { status: 'badrequest', error: 'Invalid throttle options' }
  }
  const waitFn = prepareWaitFn(options)
  const connection = {
    status: 'ok',
    ...(waitFn ? { waitFn } : {}), // Set `waitFn()` on the connections when calls to make `send()` wait for throttling
  }

  if (options.incoming) {
    const incoming = prepareIncoming(options.incoming)

    const server = servers[incoming.port] || http.createServer()
    servers[incoming.port] = server

    return { ...connection, server, incoming }
  }

  return connection
}
