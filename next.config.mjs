const produccion = process.env.NODE_ENV === "production";

const cabeceras = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  ...(produccion
    ? [
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      ]
    : []),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  poweredByHeader: false,
  serverExternalPackages: ["pdfkit", "pg", "snowball-stemmers"],
  outputFileTracingIncludes: { "/**/*": ["db/**/*", "biblioteca/**/*", "public/logo-neife-chico.png"] },
  experimental: {
    // Documentos PDF que el abogado sube a una ficha (máx. 4 MB)
    serverActions: { bodySizeLimit: "5mb" },
  },
  async headers() {
    return [{ source: "/:path*", headers: cabeceras }];
  },
};

export default nextConfig;
