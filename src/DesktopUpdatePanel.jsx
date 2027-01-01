import { useEffect, useRef, useState } from 'react'
import { isTauri } from '@tauri-apps/api/core'
import { getVersion } from '@tauri-apps/api/app'
import { check } from '@tauri-apps/plugin-updater'
import { relaunch } from '@tauri-apps/plugin-process'
import './DesktopUpdatePanel.css'

const channel = String(import.meta.env.VITE_STAGYON_CHANNEL || 'local').toUpperCase()
const updaterEnabled = String(import.meta.env.VITE_STAGYON_UPDATER_ENABLED || '') === 'true'

export default function DesktopUpdatePanel() {
  const [desktop, setDesktop] = useState(false)
  const [version, setVersion] = useState('Checking…')
  const [availableUpdate, setAvailableUpdate] = useState(null)
  const [checking, setChecking] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)
  const checkingRef = useRef(false)
  const installingRef = useRef(false)

  const checkForUpdates = async (quiet = false) => {
    if (!isTauri() || !updaterEnabled || checkingRef.current || installingRef.current) return
    checkingRef.current = true
    setChecking(true)
    setError('')
    if (!quiet) setStatus('Checking for updates…')
    try {
      const currentVersion = await getVersion()
      setVersion(currentVersion)
      const update = await check()
      if (update) {
        setAvailableUpdate(update)
        setStatus('Version ' + update.version + ' is ready to install.')
        setExpanded(true)
      } else {
        setAvailableUpdate(null)
        setStatus('You are using the latest version.')
      }
    } catch (checkError) {
      setError(checkError?.message || 'Could not check for updates.')
      if (!quiet) setStatus('Update check failed.')
    } finally {
      checkingRef.current = false
      setChecking(false)
    }
  }

  useEffect(() => {
    let active = true
    let initialTimer
    let intervalTimer
    try {
      const runningInDesktop = isTauri()
      setDesktop(runningInDesktop)
      if (!runningInDesktop) return undefined

      getVersion().then((value) => {
        if (active) setVersion(value)
      }).catch(() => {
        if (active) setVersion('Unknown')
      })

      if (updaterEnabled) {
        initialTimer = window.setTimeout(() => {
          if (active) checkForUpdates(true)
        }, 2500)
        intervalTimer = window.setInterval(() => {
          if (active) checkForUpdates(true)
        }, 6 * 60 * 60 * 1000)
      }
    } catch (_) {
      setDesktop(false)
    }
    return () => {
      active = false
      if (initialTimer) window.clearTimeout(initialTimer)
      if (intervalTimer) window.clearInterval(intervalTimer)
    }
  }, [])

  const installUpdate = async () => {
    if (!availableUpdate || installing) return
    installingRef.current = true
    setInstalling(true)
    setError('')
    setStatus('Downloading update…')
    setProgress(0)
    try {
      let downloaded = 0
      let total = 0
      await availableUpdate.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          total = Number(event.data?.contentLength || 0)
          setStatus('Downloading update…')
        } else if (event.event === 'Progress') {
          downloaded += Number(event.data?.chunkLength || 0)
          setProgress(total > 0 ? Math.min(100, Math.round((downloaded / total) * 100)) : 0)
        } else if (event.event === 'Finished') {
          setProgress(100)
          setStatus('Installing update…')
        }
      })
      setStatus('Restarting Stagyon…')
      await relaunch()
    } catch (installError) {
      setError(installError?.message || 'The update could not be installed.')
      setStatus('Update installation failed.')
      installingRef.current = false
      setInstalling(false)
    }
  }

  if (!desktop || !updaterEnabled) return null

  return (
    <aside className={'desktop-update-panel' + (availableUpdate ? ' has-update' : '')} aria-live="polite">
      <div className="desktop-update-topline">
        <span className="desktop-update-mark">S</span>
        <div className="desktop-update-title">
          <strong>Stagyon {channel}</strong>
          <small>Installed version {version}</small>
        </div>
        <button type="button" className="desktop-update-toggle" onClick={() => setExpanded((value) => !value)} aria-label={expanded ? 'Collapse update panel' : 'Expand update panel'}>
          {expanded ? '−' : '+'}
        </button>
      </div>
      {expanded && (
        <div className="desktop-update-body">
          {availableUpdate ? (
            <>
              <strong className="desktop-update-heading">Update {availableUpdate.version} available</strong>
              {availableUpdate.body && <p className="desktop-update-notes">{availableUpdate.body}</p>}
              {installing && <div className="desktop-update-progress"><span style={{ width: progress + '%' }}/></div>}
              <button type="button" className="desktop-update-primary" onClick={installUpdate} disabled={installing}>
                {installing ? (progress > 0 ? 'Downloading ' + progress + '%' : 'Installing…') : 'Download and install'}
              </button>
            </>
          ) : (
            <>
              <p className="desktop-update-status">{status || 'Automatic update checks are enabled.'}</p>
              <button type="button" className="desktop-update-secondary" onClick={() => checkForUpdates(false)} disabled={checking || installing}>
                {checking ? 'Checking…' : 'Check for updates'}
              </button>
            </>
          )}
          {error && <p className="desktop-update-error" role="alert">{error}</p>}
          <small className="desktop-update-channel">Updates are signed and verified before installation.</small>
        </div>
      )}
    </aside>
  )
}
