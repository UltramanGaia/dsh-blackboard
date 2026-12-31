/** Small shared helpers: time, ids, text, errors. */

export function nowSeconds() {
  return Math.floor(Date.now() / 1000)
}

/** Local `YYYY-MM-DD HH:mm:ss`, matching Cairn's export timestamp. */
export function formatTimestamp(seconds) {
  if (seconds === null || seconds === undefined || seconds === '') return null
  const date = new Date(Number(seconds) * 1000)
  if (Number.isNaN(date.getTime())) return String(seconds)
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} `
    + `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export function trimText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

/** Protocol failure with Cairn-compatible HTTP-ish status. */
export class ProtocolError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'ProtocolError'
    this.status = status
    this.code = code
  }
}

export function badRequest(message) {
  return new ProtocolError(422, 'invalid', message)
}

export function notFound(message = 'board not found') {
  return new ProtocolError(404, 'not_found', message)
}

export function forbidden(message = 'board is not active') {
  return new ProtocolError(403, 'inactive', message)
}

export function conflict(message) {
  return new ProtocolError(409, 'conflict', message)
}

/** Quote a string as a YAML double-quoted scalar. */
export function yamlString(value) {
  const text = value === null || value === undefined ? '' : String(value)
  return `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r')}"`
}

export function randomId(prefix) {
  return `${prefix}${globalThis.crypto.randomUUID().replaceAll('-', '')}`
}

/** A minimal async mutex for the few operations that cannot be synchronous. */
export class Mutex {
  constructor() {
    this.tail = Promise.resolve()
  }

  run(fn) {
    const result = this.tail.then(fn, fn)
    this.tail = result.then(() => undefined, () => undefined)
    return result
  }
}
