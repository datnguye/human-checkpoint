const MAX_BODY = 256 * 1024;

async function answer(fetch, incoming, outgoing) {
  const chunks = [];
  let size = 0;
  for await (const chunk of incoming) {
    size += chunk.length;
    if (size > MAX_BODY) {
      outgoing.writeHead(413, { connection: 'close' }).end();
      return;
    }
    chunks.push(chunk);
  }
  const { method, url, headers } = incoming;
  const request = new Request(new URL(url.replace(/^\/+/, '/'), 'http://localhost'), {
    method,
    headers: { authorization: headers.authorization ?? '' },
    body: size ? Buffer.concat(chunks) : undefined,
  });
  const response = await fetch(request);
  outgoing.writeHead(response.status, Object.fromEntries(response.headers));
  outgoing.end(Buffer.from(await response.arrayBuffer()));
}

/** Serve a fetch handler with node:http or Express. One bad request closes its connection, never the process. */
export const nodeListener = (fetch) => (incoming, outgoing) =>
  answer(fetch, incoming, outgoing).catch((error) => {
    console.error('human-checkpoint:', error.message);
    outgoing.destroy();
  });
