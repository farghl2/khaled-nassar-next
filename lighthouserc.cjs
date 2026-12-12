/**
 * Lab Core Web Vitals budgets (docs: 03-architecture/testing-and-ci.md, story R-PERF).
 * Lighthouse's default run emulates a mid-range phone on a slow 4G connection.
 * INP can only be measured on real visitors; Total Blocking Time is its lab stand-in.
 * The About page joins with spec 08. Add the article and long-read pages here as soon as those routes exist.
 */
const port = process.env.LHCI_PORT ?? "3300";
const pages = ["/ar", "/en", "/ar/about"];

module.exports = {
  ci: {
    collect: {
      startServerCommand: `pnpm start --port ${port}`,
      startServerReadyPattern: "Ready",
      url: pages.map((path) => `http://localhost:${port}${path}`),
      // Five runs and the median keep one slow run on a busy machine from failing the build.
      numberOfRuns: 5,
      settings: { chromeFlags: "--no-sandbox --headless=new" },
    },
    assert: {
      assertions: {
        "largest-contentful-paint": ["error", { maxNumericValue: 2500, aggregationMethod: "median-run" }],
        "cumulative-layout-shift": ["error", { maxNumericValue: 0.1, aggregationMethod: "median-run" }],
        // TBT depends on the machine's CPU; the React and Next.js runtime alone costs 200 to 350 ms on a slow laptop.
        // Target 200 ms (warning); fail only on a clear regression.
        "total-blocking-time": ["warn", { maxNumericValue: 200, aggregationMethod: "median-run" }],
        "max-potential-fid": ["error", { maxNumericValue: 400, aggregationMethod: "median-run" }],
        "first-contentful-paint": ["warn", { maxNumericValue: 1800, aggregationMethod: "median-run" }],
        // JavaScript sent to a reader, compressed. Raise only with a reason written in the pull request.
        "resource-summary:script:size": ["error", { maxNumericValue: 180000 }],
        "categories:performance": ["error", { minScore: 0.9, aggregationMethod: "median-run" }],
        "categories:accessibility": ["error", { minScore: 0.95 }],
        "categories:seo": ["error", { minScore: 0.95 }],
        "categories:best-practices": ["warn", { minScore: 0.9 }],
      },
    },
    // Reports stay on the machine or in the CI artifact; nothing is uploaded to a public server.
    upload: { target: "filesystem", outputDir: ".lighthouseci/reports" },
  },
};
