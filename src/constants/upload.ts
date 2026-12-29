export const RCLONE_VERSION = "v1.76.1";
export const RCLONE_SHA256 =
  "76e009a1d5d9325eeec3f9e0f6140c48f7b06a8cc66cec4d8ce8f1024ffa6c31";

export function buildRcloneDownloadUrl(version = RCLONE_VERSION): string {
  return `https://downloads.rclone.org/${version}/rclone-${version}-linux-amd64.zip`;
}

export const RCLONE_DOWNLOAD_URL = buildRcloneDownloadUrl();
