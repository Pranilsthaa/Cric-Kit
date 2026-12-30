import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? "dist/client";
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(root.length).replaceAll("\\", "/"))
  .sort();
const assets = files.filter((path) =>
  /^\/(?:_expo\/static\/(?:js\/web|css)|assets)\/.+\.(js|css|ttf|woff2?|png|svg|webp|jpg)$/.test(path)
);
if (!assets.some((path) => path.endsWith(".js"))) {
  throw new Error("Expected Expo web bundles in the client export");
}
const hash = createHash("sha256");
const worker = readFileSync("public/sw.js", "utf8");
hash.update(worker);
for (const path of files) {
  if (path !== "/sw.js") hash.update(path).update(readFileSync(join(root, path)));
}
writeFileSync(join(root, "sw.js"),
  `self.releaseId = "${hash.digest("hex").slice(0, 16)}";\n` +
  `self.expoAssets = ${JSON.stringify(assets)};\n` + worker);
console.log(`Prepared ${assets.length} assets for offline use`);
