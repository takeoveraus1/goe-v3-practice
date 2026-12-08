import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // libsql ships native bindings, and react-pdf loads fonts and its layout engine at run time;
  // keep them out of the server bundle.
  serverExternalPackages: ["@libsql/client", "libsql", "@react-pdf/renderer"],
  experimental: {
    // Contacts list uploads are up to 4 MB (src/config/files.ts); leave room for the form around them.
    serverActions: { bodySizeLimit: "4300kb" },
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
