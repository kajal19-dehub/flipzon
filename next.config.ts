const revision = process.env.RENDER_GIT_COMMIT
const config = {
  devIndicators: false,
  poweredByHeader: false,
  experimental: { cpus: 2 },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          ...(revision && /^[a-f0-9]{40}$/i.test(revision)
            ? [{ key: 'X-Flipzon-Revision', value: revision.slice(0, 8) }]
            : []),
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ]
  },
}

export default config
