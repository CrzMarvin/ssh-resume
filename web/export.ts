/**
 * Copy ghostty-web's JS + WASM into public/ so the folder is a static site.
 *
 *   bun run export
 *   # then any static host: CF Pages / grok.me / `bunx serve public`
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs"
import { join } from "node:path"

const root = import.meta.dir
const nm = join(root, "node_modules/ghostty-web")
const dist = join(nm, "dist")
const dest = join(root, "public/vendor")

const js = join(dist, "ghostty-web.js")
const wasmDist = join(dist, "ghostty-vt.wasm")
const wasmRoot = join(nm, "ghostty-vt.wasm")
const wasm = existsSync(wasmDist) ? wasmDist : wasmRoot

if (!existsSync(js)) {
  console.error("ghostty-web is not installed — run bun install first")
  process.exit(1)
}
if (!existsSync(wasm)) {
  console.error("ghostty-vt.wasm missing under node_modules/ghostty-web")
  process.exit(1)
}

mkdirSync(dest, { recursive: true })
for (const name of readdirSync(dist)) {
  if (!name.endsWith(".js") && !name.endsWith(".wasm")) continue
  copyFileSync(join(dist, name), join(dest, name))
  console.log("  public/vendor/" + name)
}
copyFileSync(wasm, join(root, "public/ghostty-vt.wasm"))

console.log("exported ghostty-web into public/")
console.log("  public/ghostty-vt.wasm")
console.log("serve public/ as the site root (no bun server required)")
