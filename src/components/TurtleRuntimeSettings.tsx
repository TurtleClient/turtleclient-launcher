import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import { turtle, serviceError } from '../lib/turtleclient'
import type { TurtleResourceCheck, TurtleSettings, TurtleStatus } from '../lib/turtleclient'
import { Group, Row } from './SetKit'
import { setScreen, showToast } from '../state/ui'
import { useLobby } from '../state/lobbyMode'
import { clientUpdateLabel, useTurtleRuntime } from '../lib/useTurtleRuntime'
import { mergeTurtleSettings } from '../lib/turtleSettings'

export function TurtleRuntimeSettings() {
  const t = useT()
  const [config, setConfig] = useState<TurtleSettings | null>(null)
  const [busy, setBusy] = useState(false)
  const [diagnosis, setDiagnosis] = useState<TurtleResourceCheck | null>(null)
  const [repairing, setRepairing] = useState(false)
  const dirty = useRef(new Set<keyof TurtleSettings>())
  const snapshot = useRef(0)
  const runtime=useTurtleRuntime(true)
  useEffect(() => {
    let live = true
    const ticket=++snapshot.current
    void turtle<TurtleStatus>('turtle_status').then(s => {if(live&&ticket===snapshot.current)setConfig(current=>mergeTurtleSettings(current,s.settings,dirty.current))}).catch(() => {})
    return () => {live=false}
  }, [runtime.clientUpdate?.phase])
  const resourceFolder = config?.resources
  const minecraftSource = config?.minecraft_source ?? ''
  useEffect(() => {
    let live = true
    setDiagnosis(null)
    if (resourceFolder !== undefined) {
      void turtle<TurtleResourceCheck>('turtle_resource_check', { resourceFolder, minecraftSource })
        .then(result => { if (live) setDiagnosis(result) })
        .catch(() => {})
    }
    return () => { live = false }
  }, [resourceFolder, minecraftSource, repairing])
  async function repair() {
    if (repairing || resourceFolder === undefined) return
    setRepairing(true)
    try {
      const result = await turtle<TurtleSettings>('turtle_resource_repair', { resourceFolder, minecraftSource })
      dirty.current.delete('resources')
      dirty.current.delete('minecraft_source')
      ++snapshot.current
      setConfig(current => mergeTurtleSettings(current, result, dirty.current))
      showToast(t('Turtle: Minecraft resources ready.'))
    } catch (e) {
      showToast(t(serviceError(e)), 'error')
    } finally { setRepairing(false) }
  }
  async function checkUpdates() {
    setBusy(true)
    try {await turtle('turtle_client_update')}
    catch(error){showToast(t(serviceError(error)),'error')}
    finally {setBusy(false)}
  }
  async function browse(field: keyof TurtleSettings) {
    const path = await turtle<string | null>('turtle_pick_path', { field }).catch(() => null)
    if (path) {dirty.current.add(field);setConfig(c => c && ({ ...c, [field]: path }))}
  }
  async function save() {
    setBusy(true)
    try {
      await turtle('turtle_configure', { settings: config, fields: [...dirty.current] })
      dirty.current.clear()
      const ticket=++snapshot.current
      const saved=await turtle<TurtleStatus>('turtle_status').catch(()=>null)
      if(saved&&ticket===snapshot.current)setConfig(saved.settings)
      showToast(t('Turtle: configuration saved.'))
    }
    catch (e) { showToast(t(serviceError(e)), 'error') }
    finally { setBusy(false) }
  }
  const locked = busy || repairing || runtime.busy
  const resourceIssue = diagnosis?.issue && {
    folder: 'Turtle: resource folder is missing or not selected.',
    files: 'Turtle: some prepared files are missing or empty.',
    manifest: 'Turtle: resource manifests are missing or unreadable.',
    version: 'Turtle: this folder was prepared for another version.',
  }[diagnosis.issue]
  return <Group title="TurtleClient">
    <Row title={t('Turtle: play TurtleClient')}>
      <button className="btn sm primary" onClick={() => {useLobby.getState().pickNative(); setScreen('play')}}>{t('Turtle: select in lobby')}</button>
    </Row>
    <Row title={t('Turtle: automatic client updates')} hint={runtime.busy?clientUpdateLabel(runtime.clientUpdate):runtime.clientUpdate?.version?t('Turtle: client version {version}',{version:runtime.clientUpdate.version}):t('Turtle: checked whenever the launcher starts.')}>
      <button className="btn sm secondary" disabled={locked} onClick={()=>void checkUpdates()}>{t('Turtle: check for client updates')}</button>
    </Row>
    {config && <Row title={t('Turtle: executable')} hint={config.executable} />}
    {config && (['minecraft_source', 'resources', 'game_dir'] as const).map(field => <Row key={field} title={t(field === 'minecraft_source' ? 'Turtle: Minecraft source (Modrinth or other launcher)' : field === 'resources' ? 'Turtle: resources' : 'Turtle: game folder')} hint={config[field] || t('Turtle: automatic')}>
      <button className="btn sm secondary" disabled={locked} onClick={() => void browse(field)}>{t('Turtle: browse')}</button>
    </Row>)}
    {config && <Row title={t('Turtle: repair Minecraft resources')} hint={<span role="status">
      {repairing ? t('Turtle: checking and repairing resources…') : diagnosis
        ? <>{resourceIssue ? t(resourceIssue) : t('Turtle: Minecraft {version} resources are ready.', { version: diagnosis.version })}
          {diagnosis.missing.length > 0 && <><br /><code>{diagnosis.missing.join(', ')}</code></>}
          {diagnosis.detected && <><br />{t('Turtle: another prepared folder was found.')} <code>{diagnosis.detected}</code></>}
          {diagnosis.source_invalid && <><br />{t('Turtle: choose an existing Minecraft or Modrinth folder above.')}</>}
        </> : t('Turtle: checking resource folders…')}
    </span>}>
      <button className="btn sm secondary" disabled={locked || runtime.running || !diagnosis || (!diagnosis.issue && !diagnosis.source_invalid)}
        onClick={() => void repair()}>{t('Turtle: repair')}</button>
    </Row>}
    <Row title={t('Turtle: native client')} hint={t('Turtle: Modrinth and other launchers are detected automatically. Resources are prepared on the first start; no separate Horizon installation is needed.')}>
      <button className="btn sm primary" disabled={!config || locked} onClick={() => void save()}>{t('Turtle: save configuration')}</button>
    </Row>
  </Group>
}
