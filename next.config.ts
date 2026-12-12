import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Permite abrir el servidor de desarrollo desde el celular (red local), p. ej. al probar los QR de mesa.
  allowedDevOrigins: ["192.168.2.84", "192.168.*.*"],
  images: {
    formats: ["image/avif", "image/webp"],
    // Las imágenes optimizadas casi nunca cambian: 30 días evita re-optimizar.
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/aida-public/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "delosi-pidelo.s3.amazonaws.com",
      },
    ],
  },
};

export default nextConfig;
