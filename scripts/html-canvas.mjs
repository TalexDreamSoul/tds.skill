#!/usr/bin/env node
// Bundled from https://github.com/tt-a1i/html-canvas (commit d14f248589580dd6d87e6412ae0ddb936e10ee05, MIT)
import { spawn } from 'node:child_process'
import { lstat, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { findRunningServer, startServer } from '../assets/html-canvas/vendor/lib/server.mjs'
import { createStore } from '../assets/html-canvas/vendor/lib/store.mjs'
import { buildPortable, readPortable } from '../assets/html-canvas/vendor/lib/portable.mjs'
import { feedback } from '../assets/html-canvas/vendor/lib/review.mjs'

const upstreamCommit = 'd14f248'
const help = `HTML Canvas (bundled in tds-skill) — compare local HTML prototypes & collect pinned feedback

  node html-canvas.mjs [folder] [--port N] [--no-open] [--reuse]  Watch a folder (default ./prototypes)
  node html-canvas.mjs url [folder]                               Print the URL of a running server
  node html-canvas.mjs feedback [folder | snapshot.html]          Print Markdown for a coding agent
  node html-canvas.mjs export [folder] --out review.html          Save a new standalone review
  node html-canvas.mjs export --blank --out canvas.html           Make an empty, portable canvas
  node html-canvas.mjs --help | --version`

function ensureNodeVersion() {
  const major = Number(process.versions.node.split('.')[0])
  if (!Number.isFinite(major) || major < 22) {
    throw new Error(`HTML Canvas requires Node.js 22+ (current: ${process.versions.node}).`)
  }
}

function options(args) {
  const action = ['feedback', 'export', 'url'].includes(args[0]) ? args.shift() : 'serve'
  const opts = { action, port: 0, open: true }
  while (args.length) {
    const flag = args.shift()
    if (action === 'serve' && flag === '--no-open') opts.open = false
    else if (action === 'serve' && flag === '--reuse') opts.reuse = true
    else if (action === 'serve' && flag === '--port') {
      const port = args.shift()
      if (!/^\d+$/.test(port || '') || Number(port) > 65535) throw new Error('Expected a port from 0 to 65535.')
      opts.port = Number(port)
    } else if (action === 'export' && flag === '--blank') opts.blank = true
    else if (action === 'export' && flag === '--out') {
      opts.output = args.shift()
      if (!/\.html?$/i.test(opts.output || '')) throw new Error('Specify an HTML file after --out.')
    } else if (flag.startsWith('-') || opts.folder) throw new Error('Unexpected argument ' + flag)
    else opts.folder = flag
  }
  if (opts.blank && opts.folder) throw new Error('Use --blank or a folder, one at a time.')
  if (action === 'export' && !opts.output) throw new Error('Specify --out review.html')
  return opts
}

function openBrowser(url) {
  const [cmd, ...args] = process.platform === 'darwin' ? ['open', url]
    : process.platform === 'win32' ? ['cmd', '/c', 'start', '', url] : ['xdg-open', url]
  const child = spawn(cmd, args, { detached: true, stdio: 'ignore' })
  child.once('error', () => console.error('Open the URL above in your browser.'))
  child.unref()
}

async function main(args) {
  ensureNodeVersion()
  if (args.includes('--help') || args.includes('-h')) return console.log(help)
  if (args.includes('--version') || args.includes('-v')) {
    const pkg = JSON.parse(await readFile(new URL('../assets/html-canvas/vendor/package.json', import.meta.url), 'utf8'))
    return console.log(`${pkg.version} (tt-a1i/html-canvas@${upstreamCommit})`)
  }
  const opts = options(args)
  const root = resolve(opts.folder || 'prototypes')
  if (opts.action === 'feedback') {
    const info = await lstat(root)
    if (info.isFile() && info.size > 128 * 1024 * 1024) throw new Error('Snapshot exceeds 128 MiB.')
    const board = info.isFile() ? readPortable(await readFile(root, 'utf8')) : await createStore(root).read()
    return process.stdout.write(feedback(board))
  }
  if (opts.action === 'export') {
    const board = opts.blank ? { name: '原型画布', revision: '', frames: [] } : await createStore(root).read()
    const page = await buildPortable(board)
    const outPath = resolve(opts.output)
    await mkdir(dirname(outPath), { recursive: true })
    await writeFile(outPath, page, { flag: 'wx' })
    return console.log(outPath)
  }
  if (opts.action === 'url') {
    const running = await findRunningServer(root)
    if (!running) throw new Error('No running HTML Canvas server for ' + root)
    return console.log(running.url)
  }
  if (opts.reuse) {
    const running = await findRunningServer(root)
    if (running) {
      console.log('HTML Canvas  ' + running.url + '\n' + root)
      if (opts.open) openBrowser(running.url)
      return
    }
  }
  const server = await startServer({ root, port: opts.port })
  console.log('HTML Canvas  ' + server.url + '\n' + root)
  if (opts.open) openBrowser(server.url)
  const close = () => server.close().catch(err => console.error(err.message))
  process.once('SIGINT', close)
  process.once('SIGTERM', close)
}

main(process.argv.slice(2)).catch(error => {
  console.error('HTML Canvas:', error.message)
  process.exitCode = 1
})
