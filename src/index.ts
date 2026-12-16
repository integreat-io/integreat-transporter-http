import connect from './connect.js'
import send from './send.js'
import listen from './listen.js'
import stopListening from './stopListening.js'
import disconnect from './disconnect.js'
import { assertValidIncomingOptions } from './utils/server.js'
import type { Transporter } from 'integreat'
import type {
  ServiceOptions,
  HandlerCase,
  TransporterOptions,
} from './types.js'

export { actionFromRequest } from './utils/request.js'
export { httpResponseFromResponse } from './utils/response.js'
export type { HttpResponse } from './utils/response.js'
export type {
  IncomingOptions,
  HttpChallenge,
  TransporterOptions,
  TransporterIncomingOptions,
} from './types.js'

// Shared by all transporter instances, as they share the servers listening on
// each port.
const portHandlers = new Map<number, Set<HandlerCase>>()

/**
 * Create an HTTP Transporter for Integreat. Throws when the incoming options
 * are invalid.
 */
export function createHttpTransporter(
  transporterOptions: TransporterOptions = {},
): Transporter {
  assertValidIncomingOptions(transporterOptions.incoming)

  return {
    authentication: 'asHttpHeaders',

    authenticateBeforeListen: false,

    prepareOptions: (options: ServiceOptions) => options,

    connect: connect(transporterOptions),

    send: send(transporterOptions),

    shouldListen: (options: ServiceOptions) => !!options.incoming,

    listen: listen(portHandlers),

    stopListening: stopListening(portHandlers),

    disconnect: disconnect(portHandlers),
  }
}

/**
 * HTTP Transporter for Integreat
 */
export default createHttpTransporter()
