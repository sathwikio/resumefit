export class RequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

export function reply(body: unknown, status = 200, headers?: HeadersInit) {
  const responseHeaders = new Headers(headers)
  responseHeaders.set('Cache-Control', 'no-store')
  return Response.json(body, { status, headers: responseHeaders })
}

export async function readBody(request: Request, maxBytes: number, limitMessage: string) {
  const reader = request.body?.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  if (reader) {
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > maxBytes) {
          await reader.cancel()
          throw new RequestError(limitMessage, 413)
        }
        chunks.push(value)
      }
    } finally {
      reader.releaseLock()
    }
  }
  return Buffer.concat(chunks, size)
}

export function errorReply(error: unknown, message: string) {
  return error instanceof RequestError
    ? reply({ error: error.message }, error.status)
    : reply({ error: message }, 500)
}
