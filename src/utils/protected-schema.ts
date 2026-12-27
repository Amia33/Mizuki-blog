export const PROTECTED_SLUG_PATTERN = /^[a-z0-9-]{1,128}$/;
export const PROTECTED_PASSWORD_PATTERN = /^[A-Za-z0-9!@#$%^&*]{1,128}$/;
export const ARGON2ID_PHC_PATTERN =
  /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/;

export function isValidArgon2idPhc(value: string): boolean {
  return ARGON2ID_PHC_PATTERN.test(value);
}

export type ProtectedFrontmatterInput = {
  protected: boolean;
  passwordHash?: string;
  passwordHint?: string;
};

export type ProtectedFrontmatterIssue =
  | { ok: true }
  | {
      ok: false;
      field: "passwordHash" | "passwordHint";
      message: string;
    };

export function validateProtectedFrontmatter(
  data: ProtectedFrontmatterInput,
): ProtectedFrontmatterIssue {
  if (data.passwordHash && !isValidArgon2idPhc(data.passwordHash)) {
    return {
      ok: false,
      field: "passwordHash",
      message:
        "passwordHash must be an Argon2id PHC hash with m=19456,t=2,p=1,v=19 and fixed segment lengths.",
    };
  }

  if (!data.protected) {
    return { ok: true };
  }

  if (!data.passwordHash) {
    return {
      ok: false,
      field: "passwordHash",
      message: "passwordHash is required when protected is true.",
    };
  }

  if (!data.passwordHint || !data.passwordHint.trim()) {
    return {
      ok: false,
      field: "passwordHint",
      message: "passwordHint is required when protected is true.",
    };
  }

  return { ok: true };
}
