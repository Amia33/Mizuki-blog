import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { getProtectedAssetTargets } from "../src/integrations/protected-assets-scan.mjs";
import {
  PROTECTED_ASSETS_BUCKET_NAME,
  PROTECTED_ASSETS_KEY_PREFIX,
} from "../src/constants/protected.ts";

const execFileAsync = promisify(execFile);
const RCLONE_DOWNLOAD_URL =
  "https://downloads.rclone.org/rclone-current-linux-amd64.zip";

function logInfo(logger, message) {
  if (typeof logger?.info === "function") logger.info(message);
  else console.log(message);
}

function logWarn(logger, message) {
  if (typeof logger?.warn === "function") logger.warn(message);
  else console.warn(message);
}

function firstNonEmpty(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

export function shouldUploadProtectedAssets(env = process.env) {
  const flag = env.PROTECTED_ASSET_UPLOAD?.trim().toLowerCase();
  if (flag === "0" || flag === "false") return false;
  if (flag === "1" || flag === "true") return true;
  const hasCredentials = Boolean(
    firstNonEmpty(env.RCLONE_CONFIG_R2_ACCESS_KEY_ID, env.R2_ACCESS_KEY_ID) &&
    firstNonEmpty(
      env.RCLONE_CONFIG_R2_SECRET_ACCESS_KEY,
      env.R2_SECRET_ACCESS_KEY,
    ),
  );
  return env.WORKERS_CI === "1" && hasCredentials;
}

function resolveCredentials(env = process.env) {
  const accountId = firstNonEmpty(env.CLOUDFLARE_ACCOUNT_ID, env.R2_ACCOUNT_ID);
  const endpoint = firstNonEmpty(
    env.RCLONE_CONFIG_R2_ENDPOINT,
    env.R2_ENDPOINT,
    accountId ? `https://${accountId}.r2.cloudflarestorage.com` : undefined,
  );
  const accessKeyId = firstNonEmpty(
    env.RCLONE_CONFIG_R2_ACCESS_KEY_ID,
    env.R2_ACCESS_KEY_ID,
  );
  const secretAccessKey = firstNonEmpty(
    env.RCLONE_CONFIG_R2_SECRET_ACCESS_KEY,
    env.R2_SECRET_ACCESS_KEY,
  );
  return { endpoint, accessKeyId, secretAccessKey };
}

function sanitizeErrorMessage(error, secrets) {
  let message =
    error && typeof error === "object" && "stderr" in error && error.stderr
      ? String(error.stderr)
      : error instanceof Error
        ? error.message
        : String(error);
  for (const secret of secrets) {
    if (secret) message = message.replaceAll(secret, "[REDACTED]");
  }
  return message.trim().slice(0, 2000);
}

function findRcloneBinary(dir) {
  if (!fs.existsSync(dir)) return undefined;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isFile() && entry.name === "rclone") return full;
    if (entry.isDirectory()) {
      const nested = findRcloneBinary(full);
      if (nested) return nested;
    }
  }
  return undefined;
}

async function testRcloneBinary(binaryPath) {
  try {
    await execFileAsync(binaryPath, ["version"], { maxBuffer: 1024 * 1024 });
    return true;
  } catch {
    return false;
  }
}

async function ensureRclone(root, logger) {
  const configured = firstNonEmpty(process.env.RCLONE_BIN);
  if (configured) {
    if (!(await testRcloneBinary(configured))) {
      throw new Error(`RCLONE_BIN is not executable: ${configured}`);
    }
    return configured;
  }

  if (await testRcloneBinary("rclone")) return "rclone";

  if (process.platform !== "linux" || process.arch !== "x64") {
    throw new Error(
      "rclone is not installed; set RCLONE_BIN to a runnable rclone binary.",
    );
  }

  const cacheDir = path.join(root, ".cache", "rclone");
  const binaryPath = path.join(cacheDir, "rclone");
  if (fs.existsSync(binaryPath) && (await testRcloneBinary(binaryPath))) {
    return binaryPath;
  }

  await fsp.mkdir(cacheDir, { recursive: true });
  const zipPath = path.join(cacheDir, "rclone.zip");
  const extractDir = path.join(cacheDir, `extract-${Date.now()}`);
  logInfo(logger, "Installing rclone for protected asset upload...");
  try {
    const response = await fetch(RCLONE_DOWNLOAD_URL);
    if (!response.ok) {
      throw new Error(`rclone download failed with HTTP ${response.status}`);
    }
    await fsp.writeFile(zipPath, Buffer.from(await response.arrayBuffer()));
    await fsp.mkdir(extractDir, { recursive: true });
    await execFileAsync("unzip", ["-q", "-o", zipPath, "-d", extractDir], {
      maxBuffer: 10 * 1024 * 1024,
    });
    const extractedBinary = findRcloneBinary(extractDir);
    if (!extractedBinary)
      throw new Error("rclone binary was not found in archive");
    await fsp.copyFile(extractedBinary, binaryPath);
    await fsp.chmod(binaryPath, 0o755);
  } finally {
    await fsp.rm(zipPath, { force: true });
    await fsp.rm(extractDir, { recursive: true, force: true });
  }

  if (!(await testRcloneBinary(binaryPath))) {
    throw new Error("installed rclone binary failed to start");
  }
  return binaryPath;
}

function stageProtectedAssets(root, stagingDir) {
  const targets = getProtectedAssetTargets(root);
  let count = 0;
  for (const target of targets) {
    for (const relativeFile of target.files) {
      const source = path.join(target.dir, ...relativeFile.split("/"));
      const destination = path.join(
        stagingDir,
        target.type,
        target.slug,
        ...relativeFile.split("/"),
      );
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(source, destination);
      count += 1;
    }
  }
  return count;
}

export async function uploadProtectedAssets({ root, logger } = {}) {
  const projectRoot = root ?? process.cwd();
  if (!shouldUploadProtectedAssets()) {
    logInfo(logger, "Skipping protected asset upload (not enabled).");
    return { skipped: true, uploaded: 0 };
  }

  const branch = firstNonEmpty(process.env.WORKERS_CI_BRANCH);
  const targetBranch = firstNonEmpty(process.env.PROTECTED_ASSET_BRANCH);
  if (branch && targetBranch && branch !== targetBranch) {
    logInfo(
      logger,
      `Skipping protected asset upload for branch "${branch}" (expected "${targetBranch}").`,
    );
    return { skipped: true, uploaded: 0 };
  }
  if (branch && !targetBranch) {
    logWarn(
      logger,
      "PROTECTED_ASSET_BRANCH is not set; uploading protected assets from every branch.",
    );
  }

  const credentials = resolveCredentials();
  if (
    !credentials.endpoint ||
    !credentials.accessKeyId ||
    !credentials.secretAccessKey
  ) {
    throw new Error(
      "Protected asset upload requires RCLONE_CONFIG_R2_ACCESS_KEY_ID, RCLONE_CONFIG_R2_SECRET_ACCESS_KEY, and CLOUDFLARE_ACCOUNT_ID (or RCLONE_CONFIG_R2_ENDPOINT).",
    );
  }

  const targets = getProtectedAssetTargets(projectRoot);
  const totalFiles = targets.reduce(
    (sum, target) => sum + target.files.length,
    0,
  );
  if (totalFiles === 0) {
    logInfo(logger, "No protected assets to upload.");
    return { skipped: false, uploaded: 0 };
  }

  const stagingDir = path.join(
    projectRoot,
    ".astro",
    "protected-asset-staging",
  );
  fs.rmSync(stagingDir, { recursive: true, force: true });
  try {
    const staged = stageProtectedAssets(projectRoot, stagingDir);
    const rcloneBinary = await ensureRclone(projectRoot, logger);
    const rcloneEnv = {
      ...process.env,
      RCLONE_CONFIG_R2_TYPE:
        firstNonEmpty(process.env.RCLONE_CONFIG_R2_TYPE) ?? "s3",
      RCLONE_CONFIG_R2_PROVIDER:
        firstNonEmpty(process.env.RCLONE_CONFIG_R2_PROVIDER) ?? "Cloudflare",
      RCLONE_CONFIG_R2_REGION:
        firstNonEmpty(process.env.RCLONE_CONFIG_R2_REGION) ?? "auto",
      RCLONE_CONFIG_R2_ENDPOINT: credentials.endpoint,
      RCLONE_CONFIG_R2_ACCESS_KEY_ID: credentials.accessKeyId,
      RCLONE_CONFIG_R2_SECRET_ACCESS_KEY: credentials.secretAccessKey,
    };
    const remote = `r2:${PROTECTED_ASSETS_BUCKET_NAME}/${PROTECTED_ASSETS_KEY_PREFIX}`;
    const args = [
      "sync",
      stagingDir,
      remote,
      "--checksum",
      "--fast-list",
      "--transfers",
      "8",
      "--checkers",
      "16",
      "--quiet",
    ];
    logInfo(
      logger,
      `Uploading ${staged} protected asset(s) to r2://${PROTECTED_ASSETS_BUCKET_NAME}/${PROTECTED_ASSETS_KEY_PREFIX}`,
    );
    try {
      await execFileAsync(rcloneBinary, args, {
        cwd: projectRoot,
        env: rcloneEnv,
        maxBuffer: 20 * 1024 * 1024,
      });
    } catch (error) {
      throw new Error(
        `rclone upload failed: ${sanitizeErrorMessage(error, [
          credentials.accessKeyId,
          credentials.secretAccessKey,
        ])}`,
        { cause: error },
      );
    }
    logInfo(logger, `Uploaded ${staged} protected asset(s).`);
    return { skipped: false, uploaded: staged };
  } finally {
    fs.rmSync(stagingDir, { recursive: true, force: true });
  }
}

const isDirectRun =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  const logger = {
    info: (message) => console.log(message),
    warn: (message) => console.warn(message),
    error: (message) => console.error(message),
  };
  uploadProtectedAssets({
    root: fileURLToPath(new URL("..", import.meta.url)),
    logger,
  }).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
