/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    localPatterns: [
      {
        pathname: '/api/student/photo',
        search: '?regdno=*',
      },
    ],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'doeresults.gitam.edu',
        pathname: '/photo/**',
      },
      {
        protocol: 'https',
        hostname: 'sojrenjwwlfmbexxiqop.supabase.co',
        pathname: '/storage/**',
      },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },
};

export default nextConfig;
