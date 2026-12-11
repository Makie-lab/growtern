import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  // Self-contained server bundle for the Docker image (ADD §7.3). `npm start` uses the normal output.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Loaded from node_modules at runtime: PGlite ships a WebAssembly build of PostgreSQL.
  serverExternalPackages: ["@electric-sql/pglite", "pg", "nodemailer"],
  // Migrations are read from disk at runtime; include them in the standalone output.
  outputFileTracingIncludes: { "/**": ["./db/migrations/**"] },
};

export default nextConfig;
