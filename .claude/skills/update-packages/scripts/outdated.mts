/**
 * Lists the outdated packages in `package.json` and the version each would move
 * to. Each package is looked up on its own with `npm view`, so one that can't
 * be reached is reported and skipped instead of failing the whole list the way
 * `npm outdated` does.
 *
 * Peer ranges are checked both ways against the versions the update would leave
 * installed (the target for packages being updated, the lockfile version for
 * the rest): the new version's peers against everything installed, shown as
 * "needs eslint ...", and the peers of the direct dependencies that stay put
 * against the new version, shown as "vite@8.4.4 wants ...". Packages updated
 * together, like a family at matching versions, don't flag each other. A
 * blocked package counts as staying put, so what depends on its update is
 * blocked too. Transitive packages' peers aren't checked, because many belong
 * to a package being replaced; npm's install warnings cover them.
 *
 * Runs with plain `node` (type stripping) and only imports Node built-ins. It
 * finds `package.json` and `.nvmrc` from its own location, so it can run from
 * any folder.
 *
 * Usage: node .claude/skills/update-packages/scripts/outdated.mts [--json]
 *
 * Output columns: package, section (dep/dev), current, target, bump
 * (patch/minor/major, or downgrade for `@types/node` ahead of `.nvmrc`), and a
 * note: `held` for packages this skill never updates, or the peer conflicts
 * that block the target.
 */
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

type Section = "dep" | "dev";
type Bump = "major" | "minor" | "patch" | "downgrade" | "same" | "?";
type Peers = Record<string, string>;

type PackageJson = {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

type LockPackage = { version?: string; peerDependencies?: Peers };
type PackageLock = { packages?: Record<string, LockPackage> };

type Entry = { name: string; spec: string; section: Section };

/** A package that has a newer target, with the peers of that target. */
type Candidate = Entry & {
  realName: string;
  current: string;
  target: string;
  bump: Bump;
  peers: Peers;
};

type Result = {
  name: string;
  section: Section;
  current: string;
  target: string;
  bump: Bump;
  note: string;
};

const run = promisify(execFile);
const NPM_TIMEOUT = 30_000;

/** The repo root, from this script's location. */
const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

/** Packages that are never updated by this skill */
const HELD = new Set([
  "typescript",
  "typescript-7",
  "@types/vscode",
  "ts-node",
  "js-yaml",
  "bcp-47",
  "iconv-lite",
]);

const readJson = <T,>(path: string, fallback: T): T => {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return fallback;
  }
};

const pkg = readJson<PackageJson>(`${ROOT}package.json`, {});

/** Top-level installed packages from the lockfile, keyed by name. */
const installed = new Map(
  Object.entries(
    readJson<PackageLock>(`${ROOT}package-lock.json`, {}).packages ?? {},
  )
    .filter(([path]) => /^node_modules\/(@[^/]+\/)?[^/]+$/.test(path))
    .map(([path, info]) => [path.slice("node_modules/".length), info]),
);

/** Strips an alias (`npm:typescript@7.0.2`) or range prefix to the bare version. */
const bareVersion = (spec: string) =>
  spec.replace(/^npm:.*@/, "").replace(/^[~^>=<\s]+/, "");

const parse = (version: string) =>
  version.split(/[.+-]/).slice(0, 3).map(Number);

const compare = (a: number[], b: number[]) =>
  (a[0] ?? 0) - (b[0] ?? 0) ||
  (a[1] ?? 0) - (b[1] ?? 0) ||
  (a[2] ?? 0) - (b[2] ?? 0);

const bumpType = (from: string, to: string): Bump => {
  const [a, b] = [parse(from), parse(to)];
  if (compare(b, a) < 0) return "downgrade";
  if (a[0] !== b[0]) return "major";
  // Below 1.0.0 a minor bump is breaking under semver.
  if (a[1] !== b[1]) return a[0] === 0 ? "major" : "minor";
  if (a[2] !== b[2]) return "patch";
  return "same";
};

/**
 * A small check for the common peer range shapes (`^9`, `>=8.57 <10`, `^8 ||
 * ^9`, `1 - 2`). Prerelease tags are ignored.
 */
const satisfies = (version: string, range: string) => {
  const [maj = 0, min = 0] = parse(version);
  const cmp = (v: string) => compare(parse(version), parse(v));
  const check = (token: string) => {
    const match = /^(\^|~|>=|<=|>|<|=)?v?([\d.x*]+)/.exec(token);
    if (!match) return true;
    const [, op = "=", raw = "*"] = match;
    if (raw === "*" || raw === "x") return true;
    const v = raw.replace(/\.?[x*]/g, "");
    const [a, b] = parse(v);
    switch (op) {
      case "^":
        return maj === a && cmp(v) >= 0;
      case "~":
        return maj === a && min === (b ?? min) && cmp(v) >= 0;
      case ">=":
        return cmp(v) >= 0;
      case ">":
        return cmp(v) > 0;
      case "<=":
        return cmp(v) <= 0;
      case "<":
        return cmp(v) < 0;
      default:
        return raw.includes("x") || !raw.includes(".")
          ? maj === a
          : cmp(v) === 0;
    }
  };
  // Join an operator to its version (`>= 18.0.0`), so each token is one check.
  const joined = range.replace(/(\^|~|>=|<=|>|<|=)\s+/g, "$1");
  return joined.split("||").some((part) => {
    const hyphen = /^\s*(\S+)\s+-\s+(\S+)\s*$/.exec(part);
    if (hyphen) return check(`>=${hyphen[1]}`) && check(`<=${hyphen[2]}`);
    return part.trim().split(/\s+/).filter(Boolean).every(check);
  });
};

/** The `[major, minor]` of the Node version pinned in `.nvmrc`. */
const nodeVersion = (() => {
  try {
    const [major, minor] = parse(
      readFileSync(`${ROOT}.nvmrc`, "utf8").trim().replace(/^v/, ""),
    );
    return major === undefined || minor === undefined
      ? undefined
      : { major, minor };
  } catch {
    return undefined;
  }
})();

const toEntries = (deps: Record<string, string> = {}, section: Section) =>
  Object.entries(deps).map(([name, spec]): Entry => ({ name, spec, section }));

const entries = [
  ...toEntries(pkg.dependencies, "dep"),
  ...toEntries(pkg.devDependencies, "dev"),
];
const directNames = entries.map((entry) => entry.name);

const npmView = async (...args: string[]): Promise<unknown> => {
  const { stdout } = await run("npm", ["view", ...args, "--json"], {
    cwd: ROOT,
    timeout: NPM_TIMEOUT,
  });
  return stdout.trim() ? JSON.parse(stdout) : undefined;
};

/**
 * The version to move to: `latest`, except `@types/node`, which takes the
 * newest release on the `.nvmrc` major whose minor is no higher than the
 * `.nvmrc` minor, so the types never describe APIs the pinned Node lacks. Not
 * every Node minor gets a types release, so this can be an older minor.
 */
const targetVersion = async (name: string) => {
  const latest = (await npmView(name, "dist-tags.latest")) as string;
  if (name !== "@types/node" || !nodeVersion) return latest;
  const { major, minor } = nodeVersion;
  const versions = [await npmView(`@types/node@^${major}`, "version")]
    .flat()
    .map(String)
    .filter((version) => (parse(version)[1] ?? Infinity) <= minor);
  return versions.at(-1) ?? latest;
};

/** Why a lookup failed, from npm's error code. */
const failureNote = (error: unknown) => {
  const output =
    error instanceof Error && "stderr" in error
      ? String(error.stderr)
      : String(error);
  if (/E404/.test(output)) return "not found on the registry";
  if (/E401|E403/.test(output)) return "registry auth failed";
  return "lookup failed";
};

/**
 * Looks up one package; returns a candidate, a failed result, or nothing when
 * current.
 */
const lookUp = async (entry: Entry): Promise<Candidate | Result | null> => {
  const { name, spec, section } = entry;
  const realName = spec.startsWith("npm:")
    ? spec.slice(4).replace(/@[^@]+$/, "")
    : name;
  const current = bareVersion(spec);
  try {
    const target = await targetVersion(realName);
    const bump = bumpType(current, target);
    if (bump === "same") return null;
    const peers = HELD.has(name)
      ? {}
      : (((await npmView(`${realName}@${target}`, "peerDependencies")) ??
          {}) as Peers);
    return { ...entry, realName, current, target, bump, peers };
  } catch (error) {
    return {
      name,
      section,
      current,
      target: "?",
      bump: "?",
      note: failureNote(error),
    };
  }
};

/** Runs the lookups a few at a time so the registry isn't flooded. */
const lookUpAll = async (concurrency = 8) => {
  const found: (Candidate | Result)[] = [];
  const queue = [...entries];
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (let entry = queue.shift(); entry; entry = queue.shift()) {
        const result = await lookUp(entry);
        if (result) found.push(result);
      }
    }),
  );
  return found;
};

const isCandidate = (item: Candidate | Result): item is Candidate =>
  "peers" in item;

/** The peer conflicts that block a candidate, given what else is updating. */
const peerConflicts = (
  { realName, target, peers }: Candidate,
  updating: Map<string, string>,
) => {
  // The new version's peers against what will be installed.
  const needs = Object.entries(peers).flatMap(([peer, range]) => {
    const version = updating.get(peer) ?? installed.get(peer)?.version;
    return version && !satisfies(version, range)
      ? [`needs ${peer} ${range}`]
      : [];
  });
  // Direct dependencies that stay put and have this package as a peer.
  const wantedBy = directNames.flatMap((owner) => {
    const info = installed.get(owner);
    const range = info?.peerDependencies?.[realName];
    if (!range || updating.has(owner) || satisfies(target, range)) return [];
    return [`${owner}@${info?.version ?? "?"} wants ${range}`];
  });
  return [...needs, ...wantedBy];
};

/**
 * Notes the peer conflicts of each candidate against the planned versions. A
 * blocked package stays on its current version, which can block others (a
 * plugin that needs the new eslint), so this repeats until nothing changes.
 */
const withPeerNotes = (found: (Candidate | Result)[]): Result[] => {
  const open = found.filter(isCandidate).filter((c) => !HELD.has(c.name));
  const updating = new Map(open.map((c) => [c.realName, c.target]));
  const conflicts = new Map<string, string[]>();
  let isSettled = false;
  while (!isSettled) {
    const blocked = open.filter((c) => {
      if (!updating.has(c.realName)) return false;
      const found = peerConflicts(c, updating);
      if (found.length) conflicts.set(c.name, found);
      return found.length > 0;
    });
    blocked.forEach((c) => updating.delete(c.realName));
    isSettled = blocked.length === 0;
  }

  return found.map((item) => {
    if (!isCandidate(item)) return item;
    const { name, section, current, target, bump } = item;
    const note = HELD.has(name)
      ? "held"
      : (conflicts.get(name) ?? []).join("; ");
    return { name, section, current, target, bump, note };
  });
};

const order: Record<Bump, number> = {
  major: 0,
  minor: 1,
  patch: 2,
  downgrade: 3,
  "?": 4,
  same: 5,
};

const printTable = (results: Result[]) => {
  if (!results.length) {
    console.log("Everything is up to date.");
    return;
  }
  const header = ["package", "section", "current", "target", "bump", "note"];
  const rows = [
    header,
    ...results.map((r) => [
      r.name,
      r.section,
      r.current,
      r.target,
      r.bump,
      r.note,
    ]),
  ];
  const widths = header.map((_, i) =>
    Math.max(...rows.map((row) => row[i]?.length ?? 0)),
  );
  for (const row of rows) {
    console.log(row.map((cell, i) => cell.padEnd(widths[i] ?? 0)).join("  "));
  }
};

const results = withPeerNotes(await lookUpAll()).sort(
  (a, b) => order[a.bump] - order[b.bump] || a.name.localeCompare(b.name),
);
if (process.argv.includes("--json")) {
  console.log(JSON.stringify(results, null, 2));
} else {
  printTable(results);
}
