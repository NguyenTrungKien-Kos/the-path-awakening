import { spawnSync } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Builds the ordered list of Vercel build commands.
 * - Preview builds skip `prisma migrate deploy` so PR previews do not contend for
 *   Neon advisory locks or apply unmerged migrations to the shared database.
 * - Production (or non-preview) builds run `prisma migrate deploy` with
 *   `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1` by default to avoid Neon/PgBouncer
 *   `P1002` `pg_advisory_lock` timeouts.
 *
 * @param {Record<string, string | undefined>} [env]
 */
export function resolveVercelBuildSteps(env = process.env) {
  const isPreview = env.VERCEL_ENV === "preview";
  const steps = [
    {
      command: "npx",
      args: ["prisma", "generate"],
      envOverrides: {},
    },
  ];

  if (!isPreview) {
    steps.push({
      command: "npx",
      args: ["prisma", "migrate", "deploy"],
      envOverrides: {
        PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK:
          env.PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK ?? "1",
      },
    });
  }

  steps.push({
    command: "npm",
    args: ["run", "build"],
    envOverrides: {},
  });

  return steps;
}

export function runVercelBuild(env = process.env) {
  const steps = resolveVercelBuildSteps(env);
  for (const step of steps) {
    const label = `${step.command} ${step.args.join(" ")}`;
    console.log(`[vercel-build] Running: ${label}`);
    const result = spawnSync(step.command, step.args, {
      stdio: "inherit",
      shell: process.platform === "win32",
      env: {
        ...env,
        ...step.envOverrides,
      },
    });
    if (result.error) {
      throw result.error;
    }
    if (result.status !== 0) {
      process.exit(result.status ?? 1);
    }
  }
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  runVercelBuild();
}
