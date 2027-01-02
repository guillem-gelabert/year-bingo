export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  experimental: { speculationRules: false },
  features: { noScripts: true },
  app: { head: {
    htmlAttrs: {lang:'ca'}, title:'2027.bingo · El bingo de l’any',
    viewport:'width=device-width, initial-scale=1, viewport-fit=cover',
    meta:[{name:'description', content:'El bingo de l’any.'},{name:'theme-color',content:'#fefefe'}],
    link:[{rel:'icon',href:'/art/swallow.webp'}]
  }},
  nitro: { preset:'node-server', externals:{external:['@napi-rs/canvas']} }
})
