import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { SITE_ORIGIN } = loadEnv(mode, process.cwd(), '')
  // `pandokso.pages.dev`를 연결하기 전까지 실제로 서비스 중인 주소를 기본값으로 둔다.
  // 새 주소를 연결하면 Pages 환경 변수 `SITE_ORIGIN`으로 바꾼다.
  const origin = new URL(SITE_ORIGIN || 'https://sleep-jetlag.pages.dev')
  if (!['http:', 'https:'].includes(origin.protocol) || origin.href !== origin.origin + '/') {
    throw new Error('SITE_ORIGIN must be a site origin, e.g. https://sleep-jetlag.pages.dev')
  }
  const home = origin.href

  return {
    plugins: [{
      name: 'site-metadata',
      transformIndexHtml() {
        return [
          { tag: 'link', attrs: { rel: 'canonical', href: home }, injectTo: 'head' },
          { tag: 'meta', attrs: { property: 'og:url', content: home }, injectTo: 'head' },
        ]
      },
      generateBundle() {
        this.emitFile({
          type: 'asset', fileName: 'robots.txt',
          source: `User-agent: *\nAllow: /\nSitemap: ${home}sitemap.xml\n`,
        })
        this.emitFile({
          type: 'asset', fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${home}</loc></url>\n</urlset>\n`,
        })
      },
    }],
  }
})
