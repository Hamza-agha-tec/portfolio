/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Pages which no longer exist. Old links to them open the introduction.
  redirects: async () =>
    ['/city', '/classic'].map((source) => ({ source, destination: '/', permanent: false })),
};
export default nextConfig;
