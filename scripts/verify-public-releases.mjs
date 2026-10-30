import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
const root = process.cwd();
const dir = path.join(root, "test-results", `github-publication-${Date.now()}`);
await fs.mkdir(dir, { recursive: true });
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const get = async (url) => {
  const result = await fetch(url, {
    headers: { "User-Agent": "DeckStudio-ReleaseValidation" },
    signal: AbortSignal.timeout(90000),
  });
  if (!result.ok) throw Error(`${result.status}: ${url}`);
  return result;
};
const repo = "https://api.github.com/repos/fagnerlemes/DeckStudio";
const latest = await (await get(repo + "/releases/latest")).json();
if (latest.tag_name !== "v1.0.1" || latest.draft || latest.prerelease)
  throw Error("Wrong latest stable release");
const report = {
  passed: false,
  anonymous: true,
  latest: latest.tag_name,
  releases: [],
};
for (const version of ["1.0.0", "1.0.1"]) {
  const release =
    version === "1.0.1"
      ? latest
      : await (await get(repo + "/releases/tags/v" + version)).json();
  const files = await fs.readdir(path.join(root, "output", version));
  if (release.assets.length !== files.length)
    throw Error(`Asset count mismatch for ${version}`);
  const checked = [];
  for (const name of files) {
    const asset = release.assets.find((a) => a.name === name);
    const local = await fs.readFile(path.join(root, "output", version, name));
    if (!asset || asset.size !== local.length || asset.state !== "uploaded")
      throw Error(`Missing/incomplete asset: ${name}`);
    const actual = asset.digest?.startsWith("sha256:")
      ? asset.digest.slice(7)
      : sha(
          Buffer.from(
            await (await get(asset.browser_download_url)).arrayBuffer(),
          ),
        );
    if (actual !== sha(local)) throw Error(`Hash mismatch: ${name}`);
    checked.push({ name, sha256: actual, bytes: asset.size });
  }
  report.releases.push({ version, url: release.html_url, files: checked });
  console.log(`Validated ${version}: ${checked.length} original assets`);
}
const feedUrl =
  "https://github.com/fagnerlemes/DeckStudio/releases/latest/download/latest.json";
const feed = Buffer.from(await (await get(feedUrl)).arrayBuffer());
if (
  sha(feed) !==
  sha(await fs.readFile(path.join(root, "output/1.0.1/latest.json")))
)
  throw Error("Public updater feed differs");
const parsed = JSON.parse(feed.toString());
if (parsed.version !== "1.0.1") throw Error("Wrong update version");
report.feedUrl = feedUrl;
report.passed = true;
await fs.writeFile(
  path.join(dir, "report.json"),
  JSON.stringify(report, null, 2),
);
console.log(
  JSON.stringify({
    dir,
    passed: true,
    latest: report.latest,
    files: report.releases.map((r) => r.files.length),
  }),
);
