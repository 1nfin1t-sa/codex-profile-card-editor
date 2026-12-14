// Inspect actual staged Git blobs, including hidden files. Never echo inspected values.
import { execFileSync } from 'node:child_process'
import { lstatSync, realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const files = `.editorconfig
.gitattributes
.github/ISSUE_TEMPLATE/bug_report.md
.github/ISSUE_TEMPLATE/feature_request.md
.github/pull_request_template.md
.github/workflows/ci.yml
.gitignore
CHANGELOG.md
CONTRIBUTING.md
LICENSE
README.md
README.zh-TW.md
SECURITY.md
THIRD_PARTY_NOTICES.md
cli.js
docs/images/card-classic-dark.png
docs/images/card-classic-light.png
docs/images/card-detailed.png
docs/images/card-five-stats.png
docs/images/editor-dark.png
docs/images/editor-light.png
docs/images/heatmap-52-weeks.png
docs/images/hero.png
docs/images/social-preview.png
docs/installation.md
docs/privacy.md
docs/release-v1.0.0.md
docs/troubleshooting.md
docs/usage.md
examples/blank.json
examples/synthetic.json
export.cmd
lib/codex.js
lib/contract.js
lib/images.js
lib/model.js
lib/renderer.js
lib/server.js
lib/store.js
licenses/codex-usage-analyzer.MIT.txt
licenses/codex-usage-profile.MIT.txt
licenses/napi-rs-canvas.MIT.txt
licenses/playwright-core.Apache-2.0.txt
licenses/playwright-core.NOTICE.txt
package-lock.json
package.json
public/app.js
public/index.html
public/style.css
scripts/audit.js
scripts/browser.js
scripts/check.js
scripts/demo.js
scripts/example.js
start.cmd
stop.cmd
test/cli.test.js
test/model.test.js
test/renderer.test.js
test/service.test.js`.split('\n')
const known = new Set(files)
const git = (...args) => execFileSync('git',args,{maxBuffer:4*1024*1024})
const entries = git('ls-files','--stage','-z').toString().split('\0').filter(Boolean)
assert.ok(entries.length === files.length,'Review the list of staged paths before publication.')
const pngChunks = new Set(['IHDR','sRGB','sBIT','IDAT','IEND'])
const noSecrets = [
  /(?:gh[pousr]_|github_pat_|sk-[A-Za-z0-9_-]{3})[A-Za-z0-9_-]{16,}/,
  /(?:bearer\s+[a-z0-9_.-]{15,}|-----BEGIN [\w ]*PRIVATE KEY-----)/i,
  /(?:access_token|refresh_token|api_key|password)\s*["']?\s*[:=]\s*["'][^"']{6,}/i,
  /(?:[A-Za-z]:[\\/]Users[\\/]|\/Users\/|\/home\/[^/]+\/|file:\/\/\/)/i,
  /data:image\/[a-z+]+;base64,|[a-zA-Z0-9+/]{125,}={0,2}/i,
  /https?:\/\/[^/\s]+:[^/\s]+@/i,
  /(?:^|\W)(?:private\/classic|classic[-]metrics|import[-]classic|upstream\/|sprite.?atlas)/i
]
let pngCount = 0
for (const entry of entries) {
  const match = entry.match(/^100644 ([0-9a-f]+) 0\t([^\t\r\n]+)$/)
  assert.ok(match && known.delete(match[2]),'Unexpected path, object mode or merge conflict')
  const [,sha,file] = match
  const stat = lstatSync(file)
  assert.ok(stat.isFile() && stat.nlink === 1 && realpathSync(file) === resolve(file),'File link detected')
  const data = git('cat-file','blob',sha)
  assert.ok(data.length > 0 && data.length < 1500000,'Unexpected file size')
  if (file.endsWith('.png')) {
    assert.ok(data.subarray(0,8).toString('hex') === '89504e470d0a1a0a')
    let at = 8, type
    while (at < data.length && type !== 'IEND') {
      type = data.toString('latin1',at+4,at+8)
      assert.ok(pngChunks.has(type),'Unexpected PNG metadata')
      at += 12 + data.readUInt32BE(at)
    }
    assert.ok(at === data.length && type === 'IEND','Unexpected data after PNG')
    pngCount++
    continue
  }
  const content = new TextDecoder('utf-8',{fatal:true}).decode(data)
  assert.ok(!content.includes('\0'),'Binary content in text file')
  for (const pattern of noSecrets) assert.ok(!pattern.test(content),'Check text in approved file ' + file)
  const emails = content.match(/[a-z0-9_.+-]+@[a-z0-9-]+\.[a-z]{2,}/gi) || []
  assert.ok(emails.every(email => ['licenses/napi-rs-canvas.MIT.txt','THIRD_PARTY_NOTICES.md'].includes(file) &&
    email === ['lynweklm','gmail.com'].join('@')),'Review email in ' + file)
  if (file === 'package-lock.json') {
    for (const [key,pkg] of Object.entries(JSON.parse(content).packages)) {
      if (!key) continue
      assert.ok(pkg.resolved.startsWith('https://registry.npmjs.org/') && pkg.integrity.startsWith('sha512-'))
      assert.ok(['MIT','Apache-2.0'].includes(pkg.license))
    }
  }
}
assert.equal(known.size,0)
assert.equal(pngCount,9)
console.log('Reviewed',files.length,'allowlisted Git entries, including',pngCount,'metadata-checked PNGs.')
console.log('No unexpected paths, links or matching credential patterns. Manual image and data review remains necessary.')
