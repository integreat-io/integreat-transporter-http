import http from 'http'
import pThrottle from 'p-throttle'
import { isObject } from './utils/is.js'
import { prepareIncoming } from './utils/incoming.js'
import { serverOptionsFromIncoming } from './utils/server.js'
import type { Connection, ServiceOptions, TransporterOptions } from './types.js'

const servers = new Map<number, http.Server>()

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

function getOrCreateServer(
  port: number,
  transporterOptions: TransporterOptions,
) {
  const server =
    servers.get(port) ||
    http.createServer(serverOptionsFromIncoming(transporterOptions.incoming))
  servers.set(port, server)
  return server
}

export default (transporterOptions: TransporterOptions) =>
  async function connect(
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
      const server = getOrCreateServer(incoming.port, transporterOptions)
      return { ...connection, server, incoming }
    }

    return connection
  }
