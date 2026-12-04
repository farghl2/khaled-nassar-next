import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components: data is cached with "use cache" + cacheTag and refreshed with revalidateTag (ADR 001).
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    loader: "custom",
    loaderFile: "./src/shared/media/image-loader.ts",
    deviceSizes: [320, 480, 640, 800, 1080, 1280, 1600],
  },
  // Share cards (spec 03 §2.7): the canvas native addon is loaded by Node, not bundled, and the bundled fonts are read at run time.
  serverExternalPackages: ["@napi-rs/canvas"],
  outputFileTracingIncludes: {
    "/[language]/articles/[slug]/card/[size]": ["./src/server/modules/articles/infrastructure/fonts/**"],
  },
  // Self-contained server build for the Docker image (VPS move, ADR 009). Vercel and `pnpm start` use the normal build.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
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
