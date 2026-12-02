import { ensureArray } from './array.js'
import { isNonEmptyString } from './is.js'
import type {
  IncomingOptions,
  ConnectionIncomingOptions,
  HttpChallenge,
} from '../types.js'

const lowercase = (path?: string) =>
  typeof path === 'string' ? path.toLowerCase() : undefined

const prepareChallenge = ({ scheme, realm, params = {} }: HttpChallenge) => ({
  scheme,
  realm,
  params,
})

// Note: We make `host` and `path` lowercase, as these are the values that will
// be compared with the incoming request -- where it is also lowercased.
// We lower case it here, even when `caseSensitivePath` is true, as that flag
// only affects the incoming action that is created from the request.
export const prepareIncoming = (
  incoming: IncomingOptions,
): ConnectionIncomingOptions => ({
  host: ensureArray(incoming.host).map(lowercase).filter(isNonEmptyString),
  path: ensureArray(incoming.path).map(lowercase).filter(isNonEmptyString),
  port: incoming.port || 8080,
  sourceService: incoming.sourceService,
  challenges: (incoming.challenges || []).map(prepareChallenge),
  caseSensitivePath: incoming.caseSensitivePath ?? false,
})
