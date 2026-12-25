import fs from "node:fs";
import path from "node:path";
import { input } from "@inquirer/prompts";

function getEpochSeconds() {
  return String(Math.floor(Date.now() / 1000));
}

let content = process.argv.slice(2).join(" ").trim();
if (!content) {
  content = (
    await input({
      message: "Timeline content:",
      validate(value) {
        return value.trim() ? true : "Content is required.";
      },
    })
  ).trim();
}

const epoch = getEpochSeconds();
const targetDir = path.join(process.cwd(), "src/content/timeline", epoch);
if (fs.existsSync(targetDir)) {
  console.error(`Timeline entry "${epoch}" already exists.`);
  process.exit(1);
}

fs.mkdirSync(targetDir, { recursive: true });

const fileContent = `---
slug: "${epoch}"
published: ${new Date().toISOString()}
pinned: false
location: ""
---

${content}
`;

fs.writeFileSync(path.join(targetDir, "index.mdx"), fileContent);
console.log(`Timeline entry created: src/content/timeline/${epoch}/index.mdx`);
