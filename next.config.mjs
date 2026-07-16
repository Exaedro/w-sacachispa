/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '50mb',
    },
  },
  allowedDevOrigins: [
    "192.168.0.101"
  ],
  rewrites: async () => {
    return [
      {
        source: '/api/auth/:path*',
        destination: 'http://localhost:4000/api/auth/:path*'
      },
      {
        source: '/api/series/:path*',
        destination: 'http://localhost:4000/api/series/:path*'
      },
      {
        source: '/api/comments/:path*',
        destination: 'http://localhost:4000/api/comments/:path*'
      },
      {
        source: '/api/chapters/:path*',
        destination: 'http://localhost:4000/api/chapters/:path*'
      },
      {
        source: '/api/banners/:path*',
        destination: 'http://localhost:4000/api/banners/:path*'
      },
      {
        source: '/api/users/:path*',
        destination: 'http://localhost:4000/api/users/:path*'
      }
    ]
  }
}

export default nextConfig
