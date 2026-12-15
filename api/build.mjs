import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { getAbsoluteFSPath } from 'swagger-ui-dist'
import SwaggerParser from '@apidevtools/swagger-parser'

const spec = JSON.parse(readFileSync('openapi.json', 'utf8'))
await SwaggerParser.validate(structuredClone(spec))
const read = file => readFileSync(join(getAbsoluteFSPath(), file), 'utf8')
const licenses = ['NOTICE','LICENSE','swagger-ui-bundle.js.LICENSE.txt'].map(read).join('\n')
const js = read('swagger-ui-bundle.js').replace(/<\/script/gi,'<\\/script')
const payload = JSON.stringify(spec).replaceAll('<','\\u003c')
writeFileSync('AssetOps-Swagger.html', `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:">
<title>AssetOps | API reference</title>
<style>${read('swagger-ui.css')}
body{margin:0;font:16px system-ui;background:#f9fbfa}header{background:#0b3335;color:white;padding:1.2rem 5%;font-weight:600}
.swagger-ui .auth-wrapper,.swagger-ui .authorization__btn{display:none}details{padding:2rem}pre{white-space:pre-wrap}</style></head>
<body><header>AssetOps &nbsp; / &nbsp; Offline API reference</header><main id="swagger-ui"></main>
<details><summary>Swagger UI and third-party licenses</summary><pre>${licenses.replaceAll('&','&amp;').replaceAll('<','&lt;')}</pre></details>
<script>${js}
</script><script>SwaggerUIBundle({spec:${payload},dom_id:'#swagger-ui',validatorUrl:null,
supportedSubmitMethods:[],filter:true,deepLinking:true,defaultModelsExpandDepth:0})</script></body></html>`)
console.log('Validated OpenAPI and created AssetOps-Swagger.html')
