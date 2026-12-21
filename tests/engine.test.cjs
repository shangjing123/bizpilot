const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const app = path.resolve(__dirname, '../docs/app')
const indexURL = path.join(app, 'py') + '/'
const {loadPyodide} = require(indexURL + 'pyodide.js')
const createEngine = require('../docs/app/engine.js')

test('Browser runtime opens the public snapshot and runs a plan, a card and a lookup offline', async () => {
  const data = require('../docs/app/overview.json')
  const read = (dir, names) => Object.fromEntries(names.map(name =>
    [name, fs.readFileSync(path.join(app, dir, name), 'utf8')]))
  const run = await createEngine(loadPyodide, indexURL, {
    files: read('merchant_data', data.files),
    rulesSource: read('knowledge_base', data.rulesSource),
    db: fs.readFileSync(path.join(app, 'knowledge_base/merchant_pipeline.db')),
    counts: data.counts
  })
  assert.ok(run({op: 'plan'}).ok)
  assert.match(run({op: 'card', merchant: 'M008'}).markdown, /M008/)
  assert.match(run({op: 'search', query: 'M014 本周核销了多少单？'}).answer, /48/)
  assert.equal(run({op: 'write'}).ok, false)
})
