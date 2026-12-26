import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // GitHub Pages serves static files only, so every route is prerendered at build time.
  output: "export",
  // Toolarium is a GitHub Pages project site at https://cosmicigloo.github.io/toolarium/
  basePath: "/toolarium",
  trailingSlash: true,
  images: {
    // The built-in Image Optimization API needs a server; images are served as-is.
    unoptimized: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
