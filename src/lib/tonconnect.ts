/** Wallets fetch the manifest themselves, so it must be on a publicly reachable host. */
export const PUBLISHED_APP_ORIGIN =
  "https://utya-quest-and-reward-hub.lovable.app";

/** Use the published public endpoint, never a temporary development deployment. */
export const TON_MANIFEST_URL =
  `${PUBLISHED_APP_ORIGIN}/api/public/tonconnect-manifest.json`;

/** Lovable preview hosts answer 401/403 to a wallet's own servers, and a phone cannot reach a dev machine. */
const isPublicHost = (host: string) => {
  const [hostname = ""] = host.split(":");
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "0.0.0.0" ||
    hostname === "[::1]"
  ) {
    return false;
  }
  const preview = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--/.test(hostname);
  const dev = /^project--.+-dev\./.test(hostname);
  // Lovable project hosts other than the published one are gated or temporary.
  if (hostname.endsWith(".lovableproject.com")) return false;
  if (hostname.endsWith(".lovable.app") && hostname !== new URL(PUBLISHED_APP_ORIGIN).hostname) return false;
  return !preview && !dev;
};

/**
 * The manifest URL a wallet should fetch.
 * On a public host (the published site) it mirrors that host so the wallet's
 * `url` check matches the dApp origin; on a private preview or dev host it
 * falls back to the published site, which a wallet can actually reach.
 */
export const tonManifestUrl = () => {
  if (typeof window !== "undefined" && isPublicHost(window.location.host)) {
    return `${window.location.origin}/api/public/tonconnect-manifest.json`;
  }
  return TON_MANIFEST_URL;
};
