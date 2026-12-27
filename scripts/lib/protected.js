import crypto from "node:crypto";
import argon2 from "argon2";
import { confirm, input, password } from "@inquirer/prompts";

export const PROTECTED_PASSWORD_PATTERN = /^[A-Za-z0-9!@#$%^&*]{1,128}$/;
const BASE64_STANDARD_PATTERN =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const PASSWORD_CHARSET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";

export function escapeYamlString(value) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export function yamlQuoted(value) {
  return JSON.stringify(value);
}

export function decodePepperStrict(raw) {
  if (!raw || raw.length % 4 !== 0 || !BASE64_STANDARD_PATTERN.test(raw)) {
    return null;
  }
  const bytes = Buffer.from(raw, "base64");
  if (bytes.length < 32) return null;
  if (bytes.toString("base64") !== raw) return null;
  return bytes;
}

export function generatePassword(length = 24) {
  let result = "";
  for (let index = 0; index < length; index += 1) {
    result += PASSWORD_CHARSET[crypto.randomInt(PASSWORD_CHARSET.length)];
  }
  return result;
}

export async function hashProtectedPassword(passwordValue, pepperRaw) {
  if (!PROTECTED_PASSWORD_PATTERN.test(passwordValue)) {
    throw new Error(
      "Password must be 1-128 characters from A-Za-z0-9!@#$%^&*.",
    );
  }
  const pepper = decodePepperStrict(pepperRaw);
  if (!pepper) {
    throw new Error(
      "ARGON2_PEPPER must be strict padded standard base64 of at least 32 bytes.",
    );
  }
  return argon2.hash(passwordValue, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
    hashLength: 32,
    secret: pepper,
  });
}

async function promptPassword() {
  const shouldGenerate = await confirm({
    message: "Generate a strong random password?",
    default: false,
  });
  if (shouldGenerate) {
    const generated = generatePassword();
    console.log(`Generated password (shown once, copy it now): ${generated}`);
    return generated;
  }
  return password({
    message: "Password (1-128 chars from A-Za-z0-9!@#$%^&*):",
    mask: "*",
    validate(value) {
      if (!PROTECTED_PASSWORD_PATTERN.test(value)) {
        return "Use 1-128 characters from A-Za-z0-9!@#$%^&*.";
      }
      return true;
    },
  });
}

async function promptPepper() {
  const envPepper = process.env.ARGON2_PEPPER;
  if (envPepper) {
    if (!decodePepperStrict(envPepper)) {
      throw new Error(
        "ARGON2_PEPPER must be strict padded standard base64 of at least 32 bytes.",
      );
    }
    return envPepper;
  }
  return password({
    message: "ARGON2_PEPPER (strict standard base64, >=32 bytes):",
    mask: "*",
    validate(value) {
      if (!decodePepperStrict(value)) {
        return "Use strict padded standard base64 decoding to at least 32 bytes.";
      }
      return true;
    },
  });
}

export async function promptProtectedCredentials() {
  const passwordValue = await promptPassword();
  const hint = await input({
    message: "Password hint (Markdown allowed):",
    validate(value) {
      return value.trim() ? true : "Hint is required.";
    },
  });
  const pepper = await promptPepper();
  const passwordHash = await hashProtectedPassword(passwordValue, pepper);
  return {
    protected: true,
    passwordHash,
    passwordHint: hint,
  };
}

export async function promptProtectedFrontmatter() {
  const shouldProtect = await confirm({
    message: "Protect this content with a password?",
    default: false,
  });
  if (!shouldProtect) {
    return { protected: false };
  }
  return promptProtectedCredentials();
}

export function protectedFrontmatterLines(protection) {
  if (!protection.protected) return [];
  return [
    "protected: true",
    `passwordHash: ${yamlQuoted(protection.passwordHash)}`,
    `passwordHint: ${yamlQuoted(protection.passwordHint)}`,
  ];
}
