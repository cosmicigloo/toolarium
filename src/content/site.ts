export const siteConfig = {
  name: "Toolarium",
  title: "Toolarium — 20 free tools that run in your browser",
  tagline: "Small tools. Big cosmic energy.",
  description:
    "20 free, private tools for PDFs, images, QR codes, text and more. No installs, no uploads, no sign-up — everything runs right in your browser.",
  url: "https://cosmicigloo.github.io/toolarium/",
  origin: "https://cosmicigloo.github.io",
  basePath: "/toolarium",
  creator: {
    name: "cosmicigloo",
    handle: "@cosmicigloo",
    url: "https://github.com/cosmicigloo",
  },
  repoUrl: "https://github.com/cosmicigloo/toolarium",
  locale: "en_US",
  themeStorageKey: "toolarium-theme",
} as const;

/** Prefix a root-relative public asset path with the GitHub Pages basePath. */
export function assetPath(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${siteConfig.basePath}${normalized}`;
}

/** Absolute URL on the live site. */
export function absoluteUrl(path = "/"): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${siteConfig.origin}${siteConfig.basePath}${normalized === "/" ? "/" : normalized}`;
}
