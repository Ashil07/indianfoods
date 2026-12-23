import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    // Spreadsheets are read in the browser only, so use ExcelJS's browser file everywhere.
    resolveAlias: { exceljs: "exceljs/dist/exceljs.min.js" },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        // The service worker must always be re-checked, or old versions linger on phones.
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
