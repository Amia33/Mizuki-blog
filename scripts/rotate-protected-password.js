import fs from "node:fs";
import path from "node:path";
import { input, select } from "@inquirer/prompts";
import {
  promptProtectedCredentials,
  protectedFrontmatterLines,
} from "./lib/protected.js";

const type = await select({
  message: "Content type:",
  choices: [
    { name: "Post", value: "post" },
    { name: "Gallery", value: "gallery" },
  ],
});

const slug = await input({
  message: "Slug:",
  validate(value) {
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.trim())
      ? true
      : "Use lowercase letters, numbers, and hyphens.";
  },
});

const baseDir =
  type === "post"
    ? path.join("./src/content/posts", slug)
    : path.join("./src/content/gallery", slug);
const filePath = path.join(baseDir, "index.mdx");
if (!fs.existsSync(filePath)) {
  console.error(`Content not found: ${filePath}`);
  process.exit(1);
}

const protection = await promptProtectedCredentials();

const raw = fs.readFileSync(filePath, "utf8");
const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
if (!match) {
  console.error(`Frontmatter not found: ${filePath}`);
  process.exit(1);
}
const frontmatter = match[1]
  .split(/\r?\n/)
  .filter(
    (line) =>
      !/^protected\s*:/.test(line) &&
      !/^passwordHash\s*:/.test(line) &&
      !/^passwordHint\s*:/.test(line),
  );
frontmatter.push(...protectedFrontmatterLines(protection));
const updated = raw.replace(
  /^---\r?\n[\s\S]*?\r?\n---/,
  `---\n${frontmatter.join("\n")}\n---`,
);
fs.writeFileSync(filePath, updated);
console.log(`Updated: ${filePath}`);
console.log(
  `Now run the cron project purge script to invalidate old grants:\n` +
    `  pnpm purge-grants -- --type ${type} --slug ${slug}\n` +
    `The cron project script uses the local cf CLI (cf auth login or CLOUDFLARE_API_TOKEN required) and supports --dry-run.`,
);
