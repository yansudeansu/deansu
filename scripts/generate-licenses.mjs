import { execFileSync } from 'node:child_process'
import console from 'node:console'
import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'

const root = resolve(import.meta.dirname, '..')
const [destination, ...additionalPackages] = process.argv.slice(2)

if (!destination) {
  throw new Error('Expected a distribution directory')
}

const output = resolve(root, destination)

const sourceUrls = new Map([
  ['axe-core@4.14.1', 'https://github.com/dequelabs/axe-core/releases/tag/v4.14.1'],
])

const report = JSON.parse(readFileSync(join(output, 'bundled-licenses.json'), 'utf8'))

const inventory = JSON.parse(
  execFileSync('pnpm', ['-r', 'licenses', 'list', '--json'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  }),
)

const records = new Map()
const installedPaths = new Map()

for (const entry of report) {
  const key = entry.name + '@' + entry.version

  records.set(key, entry)
}

const prebundledPath = join(output, '..', 'licenses', 'prebundled.json')

const prebundled = existsSync(prebundledPath)
  ? JSON.parse(readFileSync(prebundledPath, 'utf8'))
  : undefined

if (prebundled) {
  for (const entry of prebundled.packages) {
    const key = entry.name + '@' + entry.version

    if (records.has(key)) {
      throw new Error('Review redundant supplemental notice: ' + key)
    }

    records.set(key, {
      name: entry.name,
      version: entry.version,
      identifier: entry.identifier,
      source: entry.source,
    })

    installedPaths.set(key, new Set([join(output, '..', 'licenses', entry.directory)]))
  }
}

const supplementalPath = join(output, '..', 'licenses', 'supplemental.json')
const supplementalNotices = new Map()
const usedSupplementalNotices = new Set()

if (existsSync(supplementalPath)) {
  const supplemental = JSON.parse(readFileSync(supplementalPath, 'utf8'))
  const lockfile = readFileSync(join(root, 'pnpm-lock.yaml'), 'utf8')
  const lockfileLines = lockfile.split(/\r?\n/)

  for (const entry of supplemental.packages) {
    const key = entry.name + '@' + entry.version

    if (supplementalNotices.has(key)) {
      throw new Error('Duplicate supplemental notice: ' + key)
    }

    const lockEntry = lockfileLines.findIndex((line) => line === '  ' + key + ':')

    const resolution = lockfileLines[lockEntry + 1]

    if (
      lockEntry === -1 ||
      resolution?.trim() !== 'resolution: {integrity: ' + entry.integrity + '}'
    ) {
      throw new Error('Supplemental notice integrity requires review: ' + key)
    }

    supplementalNotices.set(key, entry)
  }
}

const relevantNames = new Set([...report.map((entry) => entry.name), ...additionalPackages])

for (const dependency of Object.values(inventory).flat()) {
  if (!relevantNames.has(dependency.name)) {
    continue
  }

  for (const directory of dependency.paths) {
    const manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'))

    const key = manifest.name + '@' + manifest.version

    if (additionalPackages.includes(manifest.name) && !records.has(key)) {
      records.set(key, {
        name: manifest.name,
        version: manifest.version,
        identifier: dependency.license,
      })
    }

    if (records.has(key)) {
      const paths = installedPaths.get(key) ?? new Set()

      paths.add(directory)
      installedPaths.set(key, paths)
    }
  }
}

for (const name of additionalPackages) {
  if (![...records.values()].some((record) => record.name === name)) {
    throw new Error('Missing additional package: ' + name)
  }
}

if (prebundled && !records.has(prebundled.owner)) {
  throw new Error('Prebundled dependency notices require review: ' + prebundled.owner)
}

const sections = [
  'Third-party licenses and notices',
  '',
  'Deansu is licensed separately under the MIT license.',
]

if (records.size === 0) {
  sections.push('', 'No third-party packages were identified in this bundle.')
} else {
  sections.push(
    'The following notices cover bundled dependencies and additional',
    'packages identified for this distribution.',
  )
}

const noticePattern = /^(licen[cs]e|copying|notice|copyright|third[-_ ]?party)(?:$|[-_. ])/i

for (const [key, record] of [...records].sort(([a], [b]) => a.localeCompare(b))) {
  const paths = installedPaths.get(key)

  if (!paths?.size) {
    throw new Error('Cannot locate installed package: ' + key)
  }

  const notices = new Map()

  for (const directory of paths) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.isFile() && noticePattern.test(entry.name)) {
        const content = readFileSync(join(directory, entry.name), 'utf8')

        notices.set(content.trim(), {
          filename: entry.name,
          content,
        })
      }
    }
  }

  if (record.text?.trim() && !notices.has(record.text.trim())) {
    notices.set(record.text.trim(), {
      filename: 'Bundled license',
      content: record.text,
    })
  }

  const supplemental = supplementalNotices.get(key)

  if (supplemental) {
    if (notices.size > 0) {
      throw new Error('Review redundant supplemental notice: ' + key)
    }

    if (supplemental.identifier !== record.identifier) {
      throw new Error('Supplemental notice license requires review: ' + key)
    }

    const content = readFileSync(join(output, '..', 'licenses', supplemental.notice), 'utf8')

    if (!content.trim()) {
      throw new Error('Empty supplemental notice: ' + key)
    }

    notices.set(content.trim(), {
      filename: 'Supplemental license notice',
      content,
    })

    usedSupplementalNotices.add(key)

    console.warn('Using supplemental license notice for ' + key)
  }

  if (notices.size === 0) {
    throw new Error('No license text found for ' + key)
  }

  sections.push(
    '',
    '============================================================',
    key,
    'License: ' + record.identifier,
    '============================================================',
  )

  if (record.source) {
    sections.push('', 'Upstream package:', record.source)
  }

  if (supplemental) {
    sections.push(
      '',
      'Supplemental notice reason:',
      supplemental.reason,
      'Upstream package:',
      supplemental.source,
      'Archive integrity:',
      supplemental.integrity,
      'Upstream tracking:',
      supplemental.upstreamIssue,
    )
  }

  if (record.identifier === 'MPL-2.0') {
    const sourceUrl = sourceUrls.get(key)

    if (!sourceUrl) {
      throw new Error('Corresponding MPL source requires review: ' + key)
    }

    sections.push('', 'Corresponding source code is available under MPL-2.0 at:', sourceUrl)
  }

  for (const { filename, content } of notices.values()) {
    sections.push('', filename, '', content)
  }
}

if (prebundled) {
  const embeddedNotices = new Set()

  for (const directory of prebundled.assetDirectories) {
    const entries = readdirSync(join(output, directory), {
      recursive: true,
      withFileTypes: true,
    })

    for (const entry of entries) {
      if (!entry.isFile() || !/\.(?:js|mjs|css)$/.test(entry.name)) {
        continue
      }

      const source = readFileSync(join(entry.parentPath, entry.name), 'utf8')

      for (const match of source.matchAll(/\/\*[\s\S]*?\*\//g)) {
        if (/^\/\*!|@licen[cs]e|@preserve|\bcopyright\b/i.test(match[0])) {
          embeddedNotices.add(match[0])
        }
      }
    }
  }

  for (const entry of prebundled.packages) {
    if (![...embeddedNotices].some((notice) => notice.includes(entry.marker))) {
      throw new Error('Review supplemental notice for ' + entry.name)
    }
  }

  sections.push(
    '',
    '============================================================',
    'Embedded legal notices from prebuilt assets',
    '============================================================',
  )

  for (const notice of [...embeddedNotices].sort()) {
    sections.push('', notice)
  }
}

for (const key of supplementalNotices.keys()) {
  if (!usedSupplementalNotices.has(key)) {
    throw new Error('Review unused supplemental notice: ' + key)
  }
}

copyFileSync(join(root, 'LICENSE'), join(output, 'LICENSE'))

writeFileSync(join(output, 'THIRD-PARTY-LICENSES.txt'), sections.join('\n') + '\n')

console.log('Generated license notices for ' + records.size + ' packages.')
