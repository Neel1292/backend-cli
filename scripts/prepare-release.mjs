import { execFileSync } from "node:child_process";

const owner = process.env.GITHUB_REPOSITORY_OWNER;
const repository = process.env.GITHUB_REPOSITORY?.split("/")[1];
const token = process.env.GITHUB_TOKEN;
const baseline = process.env.NPM_RELEASE_BASELINE_SHA;
const promotionPr = Number(process.env.PROMOTION_PR_NUMBER);
const productionSha = process.env.PROMOTION_MERGE_SHA;

if (!owner || !repository || !token || !baseline || !productionSha || !promotionPr) {
  throw new Error("Missing required release-preparation environment values. Set NPM_RELEASE_BASELINE_SHA and use the GitHub App token.");
}

const api = async (path, options = {}) => {
  const response = await fetch(`https://api.github.com/repos/${owner}/${repository}${path}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`GitHub API ${response.status} for ${path}: ${JSON.stringify(body)}`);
  return body;
};

const registryResponse = await fetch("https://registry.npmjs.org/create-server-setup");
if (!registryResponse.ok) throw new Error("Could not read the npm registry. Release preparation stopped.");
const registry = await registryResponse.json();
const publishedVersion = registry["dist-tags"]?.latest;
if (!publishedVersion || !registry.versions?.[publishedVersion]) throw new Error("Could not determine the latest published npm version.");

const parse = (value) => {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(value ?? "");
  if (!match) throw new Error(`Expected a stable MAJOR.MINOR.PATCH version, received "${value}".`);
  return match.slice(1).map(Number);
};
const [major, minor, patch] = parse(publishedVersion);

const comparison = await api(`/compare/${baseline}...${productionSha}`);
if (comparison.status === "diverged" || comparison.status === "behind") {
  throw new Error("The configured npm release baseline is not an ancestor of the production promotion. Update NPM_RELEASE_BASELINE_SHA only after verifying the published source.");
}
if (comparison.total_commits > (comparison.commits ?? []).length) {
  throw new Error("The promotion contains more commits than GitHub returned. Split the promotion or review the baseline; refusing an incomplete release calculation.");
}

const pullRequests = new Map();
for (const commit of comparison.commits ?? []) {
  const associated = await api(`/commits/${commit.sha}/pulls`);
  for (const pr of associated) {
    // Only feature/fix/chore PRs merged into development are release inputs.
    // Skip all branch-promotion PRs (development -> staging and staging -> production).
    if (pr.number === promotionPr) continue;
    const environmentBranches = new Set(["development", "staging", "production"]);
    if (
      pr.merged_at &&
      pr.base?.ref === "development" &&
      !environmentBranches.has(pr.head?.ref)
    ) {
      pullRequests.set(pr.number, pr);
    }
  }
}

const validLabels = new Set(["release:patch", "release:minor", "release:major", "release:none"]);
const invalid = [];
const classified = [];
const included = [];
let bump = "none";
const rank = { none: 0, patch: 1, minor: 2, major: 3 };

for (const pr of [...pullRequests.values()].sort((a, b) => a.number - b.number)) {
  const labels = (pr.labels ?? []).map((label) => label.name).filter((name) => validLabels.has(name));
  if (labels.length !== 1) {
    invalid.push(`#${pr.number} ${pr.title}: expected exactly one release label; found ${labels.length ? labels.join(", ") : "none"}`);
    continue;
  }
  const classification = labels[0].slice("release:".length);
  const entry = { number: pr.number, title: pr.title, url: pr.html_url, classification };
  classified.push(entry);

  // release:none PRs are validated and reported, but do not appear in a package release changelog.
  if (classification === "none") continue;

  included.push(entry);
  if (rank[classification] > rank[bump]) bump = classification;
}

if (invalid.length) throw new Error(`Release labels are missing or conflicting. Fix these original PRs and rerun the production promotion workflow:\n${invalid.join("\n")}`);
if (bump === "none") {
  if (classified.length) {
    console.log(`All ${classified.length} classified original pull request(s) are release:none. No npm release PR is required.`);
  } else {
    console.log("No original releasable pull requests were found. No npm release PR is required.");
  }
  process.exit(0);
}

const next = [major, minor, patch];
if (bump === "major") { next[0] += 1; next[1] = 0; next[2] = 0; }
else if (bump === "minor") { next[1] += 1; next[2] = 0; }
else next[2] += 1;
const nextVersion = next.join(".");
const packageJson = JSON.parse(await (await import("node:fs/promises")).readFile("package.json", "utf8"));
packageJson.version = nextVersion;
const fs = await import("node:fs/promises");
await fs.writeFile("package.json", `${JSON.stringify(packageJson, null, 2)}\n`);

const changelog = await fs.readFile("CHANGELOG.md", "utf8");
const date = new Date().toISOString().slice(0, 10);
const entries = included.map((pr) => `- ${pr.title} ([#${pr.number}](${pr.url}))`).join("\n");
const section = `## [${nextVersion}] - ${date}\n\n${entries}\n\n`;
const marker = "## [Unreleased]";
const updated = changelog.includes(marker)
  ? changelog.replace(marker, `${section}${marker}`)
  : changelog.replace("# Changelog", `# Changelog\n\n${section}`);
await fs.writeFile("CHANGELOG.md", updated);

const branch = "automation/release";
execFileSync("git", ["config", "user.name", "github-actions[bot]"]);
execFileSync("git", ["config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com"]);
execFileSync("git", ["checkout", "-B", branch]);
execFileSync("git", ["add", "package.json", "CHANGELOG.md"]);
execFileSync("git", ["commit", "-m", `chore(release): prepare v${nextVersion}`]);
execFileSync("git", ["push", "--force", "origin", branch]);

const openPulls = await api(`/pulls?state=open&base=production&head=${owner}:${branch}`);
const excluded = classified.filter((pr) => pr.classification === "none");
const body = [
  `## Release candidate: v${nextVersion}`,
  "",
  `- **npm version baseline:** ${publishedVersion}`,
  `- **Release classification:** ${bump}`,
  `- **Source promotion:** #${promotionPr}`,
  `- **Included original PRs:** ${included.length}`,
  `- **Excluded release:none PRs:** ${excluded.length}`,
  "",
  "### Included changes",
  ...included.map((pr) => `- [${pr.title}](${pr.url}) — ${pr.classification}`),
  ...(excluded.length ? ["", "### Excluded release:none changes", ...excluded.map((pr) => `- [${pr.title}](${pr.url}) — release:none`)] : []),
  "",
  "### Review and safety",
  "- [ ] Review the package version and changelog.",
  "- [ ] Confirm the production CI checks pass.",
  "- [ ] Merge only after manual review.",
  "- npm publication runs only after this PR is merged and the npm-production environment approval is granted.",
  "- The release tag and GitHub Release are created only after npm publish succeeds.",
  "",
  "This PR is generated from the original PR labels. It does not merge itself or publish from staging.",
].join("\n");

if (openPulls.length) {
  const existing = openPulls[0];
  await api(`/pulls/${existing.number}`, { method: "PATCH", body: JSON.stringify({ title: `chore(release): v${nextVersion}`, body }) });
  console.log(`Updated release PR #${existing.number} for v${nextVersion}.`);
} else {
  const created = await api("/pulls", { method: "POST", body: JSON.stringify({
    title: `chore(release): v${nextVersion}`, head: branch, base: "production", body, draft: false,
  }) });
  console.log(`Created release PR #${created.number} for v${nextVersion}: ${created.html_url}`);
}
