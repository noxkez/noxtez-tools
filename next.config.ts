import type { NextConfig } from "next";

const config: NextConfig = {
  ...(process.env.WORKERS_CI === "1" ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  devIndicators: false,
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  async redirects() {
    // Only canonicalize the production hosts. Keep preview and local origins independent.
    const canonical = {source:"/:path*",destination:"https://noxtez.com/:path*",permanent:true};
    return [
      {source:"/favicon.ico",destination:"/icon.svg",permanent:true},
      {...canonical, has:[{type:"host", value:"www\\.noxtez\\.com"}]},
      {...canonical, has:[{type:"host", value:"noxtez\\.com"},{type:"header",key:"x-forwarded-proto",value:"http"}]},
    ];
  },
  async headers() {
    return [
      {source:"/share/v3/:path*",headers:[{key:"Cache-Control",value:"public, max-age=3600, s-maxage=86400"}]},
      {source:"/:file(robots\\.txt|sitemap\\.xml)",headers:[{key:"Cloudflare-CDN-Cache-Control",value:"public, max-age=300"}]},
      { source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'" }
    ] }];
  }
};

export default config;
