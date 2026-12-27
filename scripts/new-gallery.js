import fs from "node:fs";
import path from "node:path";
import { confirm, input } from "@inquirer/prompts";
import {
  escapeYamlString,
  promptProtectedFrontmatter,
  protectedFrontmatterLines,
} from "./lib/protected.js";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const slug = await input({
  message: "Slug (lowercase letters, numbers, hyphens):",
  validate(value) {
    const trimmed = value.trim();
    if (!trimmed) return "Slug is required.";
    if (!SLUG_PATTERN.test(trimmed)) {
      return `Invalid slug. Use lowercase letters, numbers, and hyphens only (format: ${SLUG_PATTERN}).`;
    }
    if (
      fs.existsSync(path.join("./src/content/gallery", trimmed, "index.mdx"))
    ) {
      return `Gallery "${trimmed}" already exists.`;
    }
    return true;
  },
});

const title = await input({ message: "Title:" });

const description = await input({ message: "Description:", default: "" });

const date = await input({
  message: "Date (ISO 8601, optional):",
  default: new Date().toISOString(),
});

const location = await input({ message: "Location (optional):", default: "" });

const tagsInput = await input({
  message: "Tags (comma-separated):",
  default: "",
});

const cover = await input({ message: "Cover path (optional):", default: "" });

const draft = await confirm({ message: "Draft?", default: false });

const protection = await promptProtectedFrontmatter();

const targetDir = path.join("./src/content/gallery", slug);
const fullPath = path.join(targetDir, "index.mdx");

if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

const tags = tagsInput
  .split(",")
  .map((tag) => tag.trim())
  .filter(Boolean);
const protectionLines = protectedFrontmatterLines(protection);
const protectedBlock = protectionLines.length
  ? `\n${protectionLines.join("\n")}`
  : "";

const content = `---
slug: "${slug}"
title: "${escapeYamlString(title)}"
description: "${escapeYamlString(description)}"
date: ${date}
location: "${escapeYamlString(location)}"
tags: ${JSON.stringify(tags)}
cover: "${escapeYamlString(cover)}"
draft: ${draft}${protectedBlock}
---

Write your gallery content here.
`;

fs.writeFileSync(fullPath, content);
console.log(`Gallery created: ${fullPath}`);
