const $ = id => document.getElementById(id)
const all = selector => [...document.querySelectorAll(selector)]
const profileKeys = ['displayName','username','plan']
const sources = ['avatar','companion']
const groups = all('[data-key]')
let state, timer, pending = Promise.resolve()
let settings = {}
let manualRows = {}
let dirty = false

function problem(message) {
  const box = document.querySelector('dialog[open] .problem') || $('alert')
  box.textContent = message
  box.hidden = !message
  if (message && box.id === 'alert') box.scrollIntoView({block:'nearest'})
}

function queue(work) {
  pending = pending.then(async () => {
    problem('')
    $('status').textContent = 'Working…'
    await work()
    $('status').textContent = dirty ? 'Editing…' : 'Saved locally'
  }).catch(error => {
    $('status').textContent = 'Check input'
    problem(error.message)
  })
}

async function request(path, body) {
  const headers = {'X-Profile-Local':'1'}
  const opts = {headers, cache:'no-store', redirect:'error'}
  if (body !== undefined) {
    opts.method = 'POST'
    headers['X-Editor-Revision'] = state.revision
    if (body instanceof Blob) {
      opts.body = body
      if (!body.size) headers['X-Remove-Image'] = '1'
    } else {
      headers['Content-Type'] = 'application/json'
      opts.body = JSON.stringify(body)
    }
  }
  const res = await fetch('/api/' + path, opts).catch(() => {
    throw new Error('Could not reach the local editor. Restart it and reload this page.')
  })
  if (!res.ok) {
    const error = await res.json().catch(() => ({}))
    throw new Error(error.error || 'Could not complete this operation.')
  }
  return res.headers.get('content-type').startsWith('image/') ? res.blob() : res.json()
}

async function showImage(img, blob) {
  if (img.src) URL.revokeObjectURL(img.src)
  img.hidden = !blob
  if (!blob) return img.removeAttribute('src')
  img.src = URL.createObjectURL(blob)
  await img.decode()
}

function selected() {
  document.documentElement.classList.toggle('light',settings.theme === 'light')
  for (const group of groups) {
    for (const button of group.children) {
      button.setAttribute('aria-pressed',String(settings[group.dataset.key]) === button.dataset.value)
    }
  }
}

async function display(next, initialize = false, pictures = false) {
  state = next
  if (initialize) {
    settings = {...next.prefs}
    for (const key of profileKeys) $(key).value = settings[key]
    selected()
  }
  if (initialize || pictures) {
    for (const key of sources) {
      const found = key === 'avatar' ? state.hasAvatar : state.hasCompanion
      $('slot-'+key).hidden = !!found
      $('clear-'+key).hidden = !found
      await showImage($('thumb-'+key),found ? await request(key) : null)
    }
  }
  const {doc,mode,accountReady,manualReady,stale} = state
  $('details').disabled = !doc
  $('download').disabled = !doc
  $('mode').hidden = !manualReady || !accountReady
  $('mode').textContent = mode === 'manual' ? 'Use saved account snapshot' : 'Use saved manual data'
  $('source').textContent = !doc ? 'No data' : stale ? 'Out of date' : mode === 'manual' ? 'Manual' : 'Account'
  $('summary').textContent = doc ? 'Captured ' + doc.capturedAt.slice(0,10) + '  ·  ' + doc.coverage.count + ' daily records'
    : 'Add your stats manually or read your account usage to get started.'
  $('refresh').querySelector('span').textContent = accountReady ? 'Refresh account usage' : 'Read account usage'
  $('metrics').hidden = !doc
  $('metrics').replaceChildren()
  for (const {label,value} of state.stats) {
    const dt = document.createElement('dt'), dd = document.createElement('dd')
    dt.textContent = label
    dd.textContent = value
    $('metrics').append(dt,dd)
  }
  if (state.error && (mode === 'account' || !accountReady)) problem(state.error)
  await showImage($('preview'),await request('preview'))
  $('size').textContent = 'PNG  ·  ' + $('preview').naturalWidth + ' × ' + $('preview').naturalHeight + ' px'
  document.body.dataset.ready = state.revision
}

async function save() {
  clearTimeout(timer)
  if (!dirty) return
  const value = {...settings}
  dirty = false
  try { await display(await request('settings',value)) }
  catch (e) { dirty = true; throw e }
}
function action(work) {
  queue(async () => { await save(); await work() })
}
function change(key,value) {
  settings[key] = value
  dirty = true
  selected()
  $('status').textContent = 'Editing…'
  clearTimeout(timer)
  timer = setTimeout(() => queue(save),180)
}
for (const key of profileKeys) $(key).oninput = () => change(key,$(key).value)
for (const group of groups) {
  for (const button of group.children) {
    button.onclick = () => change(group.dataset.key, Number(button.dataset.value) || button.dataset.value)
  }
}

for (const key of sources) {
  $('pick-'+key).onclick = () => $(key).click()
  $(key).onchange = () => {
    const file = $(key).files[0]
    $(key).value = ''
    if (!file) return
    if (!file.size || file.size > 6*1024*1024) return problem('Choose a PNG or WebP between 1 byte and 6 MB.')
    action(async () => display(await request(key,file),false,true))
  }
  $('clear-'+key).onclick = () => action(async () => display(await request(key,new Blob()),false,true))
}

$('refresh').onclick = () => action(async () => {
  $('status').textContent = 'Reading usage…'
  await display(await request('refresh',{}))
  if (state.error) problem(state.error)
})
$('refreshExport').onclick = () => action(async () => {
  $('status').textContent = 'Exporting…'
  await display(await request('refresh-export',{}))
  if (state.error) problem(state.error + (state.accountReady ? ' The saved account PNGs are marked out of date.' : ''))
  else $('summary').textContent = 'Account PNGs saved in exports/.'
})
$('mode').onclick = () => action(async () => {
  await display(await request('mode',{mode:state.mode === 'manual' ? 'account' : 'manual'}))
})

function openDialog(id) {
  $(id).showModal()
  problem('')
}
for (const button of all('.close')) button.onclick = () => button.closest('dialog').close()
$('reset').onclick = () => openDialog('resetDialog')
$('confirm').onclick = () => queue(async () => {
  clearTimeout(timer)
  dirty = false
  const clean = await request('defaults',{})
  $('resetDialog').close()
  $('manualForm').reset()
  $('raw').replaceChildren()
  $('jsonText').value = ''
  manualRows = {}
  problem('')
  await display(clean,true)
})
$('details').onclick = () => action(async () => {
  $('raw').replaceChildren()
  function field(label,value) {
    const dt = document.createElement('dt'), dd = document.createElement('dd')
    dt.textContent = label
    dd.textContent = value ?? '—'
    $('raw').append(dt,dd)
  }
  const {source,capturedAt,coverage} = state.doc
  field('Source',source)
  field('Captured',capturedAt)
  field('Daily records',coverage.count)
  field('First day',coverage.first)
  field('Last day',coverage.last)
  for (const stat of state.stats) {
    field(stat.label + (stat.key === 'longestRunningTurnSec' ? ' (seconds)' : ''),stat.rawValue ?? stat.value)
  }
  openDialog('dataDialog')
})

function localDay() {
  return new Date(Date.now() - new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
}
$('manual').onclick = () => action(async () => {
  const form = $('manualForm')
  const doc = state.mode === 'manual' ? state.doc : null
  form.reset()
  form.elements.capturedAt.value = doc?.capturedAt.slice(0,10) || localDay()
  for (const [name,value] of Object.entries(doc?.summary || {})) form.elements[name].value = value ?? ''
  manualRows = {dailyUsageBuckets:doc?.dailyUsageBuckets, dailyLevels:doc?.dailyLevels}
  $('preserve').hidden = !doc?.coverage.count
  openDialog('manualDialog')
})
async function apply(doc, id) {
  const next = await request('import',doc)
  $(id).close()
  await display(next)
}
$('manualForm').onsubmit = event => {
  event.preventDefault()
  const {capturedAt,...summary} = Object.fromEntries(new FormData(event.target))
  action(() => apply({capturedAt,summary,...manualRows},'manualDialog'))
}
$('json').onclick = () => action(async () => {
  const doc = state.mode === 'manual' ? state.doc : null
  $('jsonText').value = JSON.stringify({
    capturedAt:doc?.capturedAt || localDay(),
    summary:doc?.summary || Object.fromEntries([...$('manualForm').elements]
      .filter(field => field.name && field.name !== 'capturedAt').map(field => [field.name,null])),
    dailyUsageBuckets:doc?.dailyUsageBuckets || [], dailyLevels:doc?.dailyLevels || []
  }, null, 2)
  openDialog('jsonDialog')
})
$('openFile').onclick = () => $('jsonFile').click()
$('jsonFile').onchange = () => {
  const file = $('jsonFile').files[0]
  $('jsonFile').value = ''
  if (!file) return
  queue(async () => {
    if (file.size > 1024*1024) throw new Error('Choose a JSON file up to 1 MB.')
    $('jsonText').value = await file.text()
  })
}
$('applyJSON').onclick = () => action(async () => {
  let doc
  try { doc = JSON.parse($('jsonText').value) }
  catch { throw new Error('Invalid JSON. Check quotes, commas and brackets.') }
  await apply(doc,'jsonDialog')
})
$('download').onclick = () => action(async () => {
  const blob = await request('export',{revision:state.revision})
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = state.mode === 'account' ? 'Codex-Profile.png' : 'Screenshot-Manual.png'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href),30000)
})
queue(async () => display(await request('state'),true))
