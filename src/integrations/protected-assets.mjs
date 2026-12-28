import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { scanContent } from "./protected-assets-scan.mjs";
import { uploadProtectedAssets } from "../../scripts/upload-protected-assets.mjs";

const VIRTUAL_PUBLIC_POST_IMAGES = "virtual:mizuki-public-post-images";
const VIRTUAL_PUBLIC_GALLERY_IMAGES = "virtual:mizuki-public-gallery-images";
const PROTECTED_MEDIA_ID_PREFIX = "\0mizuki-protected-media:";
const MEDIA_PATTERN =
  /\.(?:png|jpe?g|webp|avif|gif|svg|mp4|m4v|webm|ogv|ogg|mov)$/i;

function splitQuery(value) {
  const index = value.indexOf("?");
  return index === -1
    ? [value, ""]
    : [value.slice(0, index), value.slice(index + 1)];
}

function toRootImportPath(root, absolutePath) {
  return `/${path.relative(root, absolutePath).split(path.sep).join("/")}`;
}

function encodePath(parts) {
  return parts.map((part) => encodeURIComponent(part)).join("/");
}

function buildMediaUrl(type, slug, file) {
  return `/media/${encodePath([type, slug, ...file.split("/")])}`;
}

function buildPublicPostModule(root, targets) {
  const imports = [];
  const entries = [];
  let index = 0;
  for (const target of targets) {
    for (const relativeFile of target.files) {
      const absoluteFile = path.join(target.dir, ...relativeFile.split("/"));
      const variable = `__publicPostImage${index++}`;
      imports.push(
        `import ${variable} from ${JSON.stringify(toRootImportPath(root, absoluteFile))};`,
      );
      const key = `/src/content/posts/${target.slug}/${relativeFile}`;
      entries.push(`  ${JSON.stringify(key)}: ${variable},`);
    }
  }
  return `${imports.join("\n")}\nexport default {\n${entries.join("\n")}\n};\n`;
}

function buildPublicGalleryModule(root, targets) {
  const entries = [];
  for (const target of targets) {
    for (const relativeFile of target.files) {
      const absoluteFile = path.join(target.dir, ...relativeFile.split("/"));
      const importPath = toRootImportPath(root, absoluteFile);
      const key = `/src/content/gallery/${target.slug}/${relativeFile}`;
      entries.push(
        `  ${JSON.stringify(key)}: () => import(${JSON.stringify(importPath)}).then((module) => module.default),`,
      );
    }
  }
  return `export const PUBLIC_GALLERY_IMAGE_LOADERS = {\n${entries.join("\n")}\n};\n`;
}

export default function protectedAssetsIntegration() {
  let root = process.cwd();
  let scan = null;
  let protectedResolvedDirs = [];

  function getScan() {
    if (!scan) {
      scan = scanContent(root);
      protectedResolvedDirs = scan.protectedTargets.map((target) => ({
        ...target,
        resolvedDir: path.resolve(target.dir) + path.sep,
      }));
    }
    return scan;
  }

  const plugin = {
    name: "mizuki-protected-assets",
    enforce: "pre",
    resolveId(source, importer) {
      if (source === VIRTUAL_PUBLIC_POST_IMAGES) {
        return `\0${VIRTUAL_PUBLIC_POST_IMAGES}`;
      }
      if (source === VIRTUAL_PUBLIC_GALLERY_IMAGES) {
        return `\0${VIRTUAL_PUBLIC_GALLERY_IMAGES}`;
      }
      if (source.startsWith("\0") || source.startsWith("virtual:")) return null;

      const [sourcePath, query] = splitQuery(source);
      if (!MEDIA_PATTERN.test(sourcePath)) return null;
      if (/(?:^|&)(?:inline|raw)(?:$|&)/.test(query)) return null;

      getScan();
      let candidatePath;
      if (sourcePath.startsWith("/")) {
        candidatePath = path.resolve(root, sourcePath.replace(/^\/+/, ""));
      } else if (sourcePath.startsWith(".") && importer) {
        const cleanImporter = splitQuery(importer.replace(/^\0/, ""))[0];
        if (!cleanImporter) return null;
        candidatePath = path.resolve(path.dirname(cleanImporter), sourcePath);
      } else {
        return null;
      }
      candidatePath = path.normalize(candidatePath);

      const target = protectedResolvedDirs.find((item) =>
        candidatePath.startsWith(item.resolvedDir),
      );
      if (!target || !fs.existsSync(candidatePath)) return null;

      const relativeFile = path
        .relative(target.dir, candidatePath)
        .split(path.sep)
        .join("/");
      if (!relativeFile || relativeFile.startsWith("..")) return null;

      const mediaUrl = buildMediaUrl(target.type, target.slug, relativeFile);
      const encoded = Buffer.from(mediaUrl, "utf8").toString("base64url");
      return `${PROTECTED_MEDIA_ID_PREFIX}${encoded}`;
    },
    load(id) {
      const currentScan = getScan();
      if (id === `\0${VIRTUAL_PUBLIC_POST_IMAGES}`) {
        return buildPublicPostModule(root, currentScan.publicPosts);
      }
      if (id === `\0${VIRTUAL_PUBLIC_GALLERY_IMAGES}`) {
        return buildPublicGalleryModule(root, currentScan.publicGalleries);
      }
      if (id.startsWith(PROTECTED_MEDIA_ID_PREFIX)) {
        const mediaUrl = Buffer.from(
          id.slice(PROTECTED_MEDIA_ID_PREFIX.length),
          "base64url",
        ).toString("utf8");
        return `export default ${JSON.stringify(mediaUrl)};`;
      }
      return null;
    },
  };

  return {
    name: "mizuki-protected-assets",
    hooks: {
      "astro:config:setup": ({ config, updateConfig }) => {
        root = fileURLToPath(config.root);
        scan = null;
        protectedResolvedDirs = [];
        getScan();
        updateConfig({ vite: { plugins: [plugin] } });
      },
      "astro:build:start": async ({ logger }) => {
        try {
          await uploadProtectedAssets({ root, logger });
        } catch (error) {
          logger.error(
            `Protected asset upload failed: ${error instanceof Error ? error.message : String(error)}`,
          );
          throw error;
        }
      },
    },
  };
}
