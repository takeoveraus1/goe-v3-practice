import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // libsql ships native bindings, and react-pdf loads fonts and its layout engine at run time;
  // keep them out of the server bundle.
  serverExternalPackages: ["@libsql/client", "libsql", "@react-pdf/renderer"],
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
