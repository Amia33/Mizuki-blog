import fs from "node:fs";
import path from "node:path";

function getDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const args = process.argv.slice(2);

if (args.length === 0) {
  console.error(`Error: No filename argument provided
Usage: pnpm new-post -- <filename>`);
  process.exit(1);
}

const rawName = args[0];
const slug = path.basename(rawName, path.extname(rawName));
let fileName = rawName;
if (!/\.(mdx)$/i.test(fileName)) {
  fileName += ".mdx";
}

const targetDir = "./src/content/posts";
const fullPath = path.join(targetDir, fileName);

if (fs.existsSync(fullPath)) {
  console.error(`Error: File ${fullPath} already exists`);
  process.exit(1);
}

const dirPath = path.dirname(fullPath);
if (!fs.existsSync(dirPath)) {
  fs.mkdirSync(dirPath, { recursive: true });
}

const content = `---
title: ${slug}
slug: ${slug}
published: ${getDate()}
description: ""
image: ""
tags: []
category: ""
draft: false
lang: ""
---

`;

fs.writeFileSync(fullPath, content);
console.log(`Post ${fullPath} created`);
