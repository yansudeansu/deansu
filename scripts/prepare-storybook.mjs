import { lstatSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'

const [directory, environment, commit, base] = process.argv.slice(2)

if (!directory || !environment || !/^(stable|develop|pr-[1-9]\d*)$/.test(environment)) {
  throw new Error('Expected a distribution directory and valid deployment environment')
}

if (!commit || !/^[a-f0-9]{40}$/.test(commit)) {
  throw new Error('Expected a source commit SHA')
}

if (base !== undefined && !/^[a-f0-9]{40}$/.test(base)) {
  throw new Error('Expected a valid base commit SHA')
}

const root = resolve(directory)

function validateDirectory(directory) {
  if (!lstatSync(directory).isDirectory()) {
    throw new Error('Invalid distribution directory: ' + directory)
  }

  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry)
    const stat = lstatSync(path)

    if (['.git', '.gitattributes', '.gitmodules'].includes(entry.toLowerCase())) {
      throw new Error('Unexpected Git metadata: ' + path)
    }

    if (
      /^(?:[.]env(?:[.]|$)|[.]vercel$|[.]npmrc$|[.]netrc$|[.]git-credentials$|id_rsa|id_ed25519)/i.test(
        entry,
      ) ||
      /[.](?:pem|key|p12|pfx|map)$/i.test(entry)
    ) {
      throw new Error('Potentially sensitive distribution entry: ' + path)
    }

    if (stat.isDirectory()) {
      validateDirectory(path)
    } else if (!stat.isFile()) {
      throw new Error('Unexpected distribution entry: ' + path)
    }
  }
}

validateDirectory(root)

for (const filename of [
  'index.html',
  'iframe.html',
  'index.json',
  'LICENSE',
  'THIRD-PARTY-LICENSES.txt',
  'bundled-licenses.json',
]) {
  const file = statSync(join(root, filename))

  if (!file.isFile() || file.size === 0) {
    throw new Error('Invalid distribution file: ' + filename)
  }
}

if (environment !== 'stable') {
  const label = environment === 'develop' ? 'Development' : environment.toUpperCase()

  for (const filename of ['index.html', 'iframe.html']) {
    const path = join(root, filename)
    const html = readFileSync(path, 'utf8')

    if (!html.includes('<head>') || !html.includes('</title>')) {
      throw new Error('Unexpected Storybook HTML: ' + filename)
    }

    writeFileSync(
      path,
      html
        .replace('<head>', '<head>\n<meta name="robots" content="noindex, nofollow" />')
        .replace('</title>', ' — ' + label + '</title>'),
    )
  }
}

writeFileSync(join(root, 'deployment.json'), JSON.stringify({ environment, commit, base }) + '\n')
