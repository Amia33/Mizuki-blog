import fs from "node:fs";
import path from "node:path";
import { confirm, input } from "@inquirer/prompts";
import {
  escapeYamlString,
  promptProtectedFrontmatter,
  protectedFrontmatterLines,
} from "./lib/protected.js";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function getDate() {
  return new Date().toISOString();
}

function titleFromSlug(slug) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function parseTags(value) {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

const slug = await input({
  message: "Slug (lowercase letters, numbers, hyphens):",
  validate(value) {
    const trimmed = value.trim();
    if (!trimmed) return "Slug is required.";
    if (!SLUG_PATTERN.test(trimmed)) {
      return `Invalid slug. Use lowercase letters, numbers, and hyphens only (format: ${SLUG_PATTERN}).`;
    }
    if (fs.existsSync(path.join("./src/content/posts", trimmed, "index.mdx"))) {
      return `Post "${trimmed}" already exists.`;
    }
    return true;
  },
});

const title = await input({
  message: "Title:",
  default: titleFromSlug(slug),
});

const description = await input({
  message: "Description:",
  default: "",
});

const tagsInput = await input({
  message: "Tags (comma-separated):",
  default: "",
});

const category = await input({
  message: "Category:",
  default: "",
});

const draft = await confirm({
  message: "Draft?",
  default: true,
});

const protection = await promptProtectedFrontmatter();

const targetDir = path.join("./src/content/posts", slug);
const fullPath = path.join(targetDir, "index.mdx");

if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

const tags = parseTags(tagsInput);
const protectionLines = protectedFrontmatterLines(protection);
const protectedBlock = protectionLines.length
  ? `\n${protectionLines.join("\n")}`
  : "";

const content = `---
title: "${escapeYamlString(title)}"
slug: "${slug}"
published: ${getDate()}
description: "${escapeYamlString(description)}"
image: ""
tags: ${JSON.stringify(tags)}
category: "${escapeYamlString(category)}"
draft: ${draft}${protectedBlock}
---

Write your post content here.
`;

fs.writeFileSync(fullPath, content);
console.log(`Post created: ${fullPath}`);
