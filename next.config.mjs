/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: {
    // The demo ships without an eslint config; don't block production builds.
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
