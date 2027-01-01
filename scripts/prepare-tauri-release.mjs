import { readFile, writeFile } from 'node:fs/promises'

const channel = process.env.STAGYON_CHANNEL
const releaseVersion = process.env.STAGYON_RELEASE_VERSION
const publicKey = process.env.TAURI_UPDATER_PUBLIC_KEY

if (!['beta', 'stable'].includes(channel || '')) {
  throw new Error('STAGYON_CHANNEL must be beta or stable.')
}
if (!releaseVersion || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(releaseVersion)) {
  throw new Error('STAGYON_RELEASE_VERSION is not a valid semantic version.')
}
if (!publicKey || !publicKey.startsWith('untrusted comment:') && !publicKey.startsWith('RW')) {
  throw new Error('TAURI_UPDATER_PUBLIC_KEY is missing or does not look like a Tauri updater public key.')
}

const configPath = new URL('../src-tauri/tauri.conf.json', import.meta.url)
const config = JSON.parse(await readFile(configPath, 'utf8'))
config.version = releaseVersion
config.plugins ||= {}
config.plugins.updater ||= {}
config.plugins.updater.pubkey = publicKey.trim()

if (!Array.isArray(config.plugins.updater.endpoints) || config.plugins.updater.endpoints.length === 0) {
  throw new Error('The base Tauri updater endpoint is not configured.')
}

await writeFile(configPath, JSON.stringify(config, null, 2) + '\n')
process.stdout.write('Prepared Stagyon ' + channel.toUpperCase() + ' desktop release ' + releaseVersion + '.\n')
