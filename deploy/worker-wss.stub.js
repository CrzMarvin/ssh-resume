/**
 * STUB — not deployed, not referenced by wrangler.toml.
 *
 * Later: a Cloudflare Worker that accepts WSS on 443 (orange cloud) and
 * forwards bytes to the VPS SSH listener (grey-cloud :22). grok.me cannot
 * do this. Pages today only serves ../web/public/.
 *
 * Do not open a TCP connection to port 22 from this file. Do not set
 * `main` in wrangler.toml to this path until the protocol, host-key pin,
 * and VPS are real.
 */

export default {
  async fetch() {
    return new Response("ssh-resume WSS proxy is not enabled", { status: 501 })
  },
}
