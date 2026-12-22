import fs from "node:fs";
import path from "node:path";
import { confirm, input } from "@inquirer/prompts";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function getDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function titleFromSlug(slug) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function escapeYamlString(value) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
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

const targetDir = path.join("./src/content/posts", slug);
const fullPath = path.join(targetDir, "index.mdx");

if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

const tags = parseTags(tagsInput);

const content = `---
title: "${escapeYamlString(title)}"
slug: "${slug}"
published: ${getDate()}
description: "${escapeYamlString(description)}"
image: ""
tags: ${JSON.stringify(tags)}
category: "${escapeYamlString(category)}"
draft: ${draft}
---

Write your post content here.
`;

fs.writeFileSync(fullPath, content);
console.log(`Post created: ${fullPath}`);
