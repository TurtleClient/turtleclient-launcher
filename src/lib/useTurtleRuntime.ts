import { useEffect, useState } from 'react'
import { launchTurtleClient, stopTurtleClient } from './turtleLaunch'
import { turtle } from './turtleclient'
import type { TurtleResourceCheck, TurtleSettings, TurtleStatus, TurtleUpdateStatus } from './turtleclient'
import { t } from '../i18n'
import { useAccounts } from '../state/accounts'

export type PlayAccess = 'checking' | 'allowed' | 'denied' | 'unavailable' | 'signed-out'

export function useTurtlePlayAccess(enabled: boolean, retryRequest = 0): PlayAccess {
  const account = useAccounts(s => s.list.find(a => a.id === s.active) || s.list[0])
  const id = account?.kind === 'microsoft' ? account.id : null
  const key = id && JSON.stringify([id, account.uuid, account.nick])
  const [result, setResult] = useState<{ key: string; status: PlayAccess }>()

  useEffect(() => {
    if (!enabled || !id || !key) return
    let live = true
    let pending = false
    let retry: ReturnType<typeof setTimeout> | undefined
    setResult({ key, status: 'checking' })

    async function check(wait = false) {
      if (!live || pending || !key) return
      clearTimeout(retry)
      pending = true
      const started = Date.now()
      let status: PlayAccess
      try {
        status = await turtle<boolean>('turtle_play_access', { accountId: id, wait }) ? 'allowed' : 'denied'
      } catch (error) {
        status = /login_required|horizon_auth_(failed|relogin)/.test(String(error)) ? 'signed-out' : 'unavailable'
      } finally {
        pending = false
      }
      if (!live) return
      setResult({ key, status })

      if (status === 'denied') {
        // Old servers return immediately even with wait=true. Avoid a tight retry loop.
        const delay = wait ? Math.max(0, 1000 - (Date.now() - started)) : 0
        retry = setTimeout(() => void check(true), delay)
      } else if (status !== 'allowed') {
        retry = setTimeout(() => void check(), status === 'unavailable' ? 3000 : 30_000)
      }
    }

    const refocus = () => void check()
    void check()
    window.addEventListener('focus', refocus)
    return () => {
      live = false
      clearTimeout(retry)
      window.removeEventListener('focus', refocus)
    }
  }, [enabled, id, key, retryRequest])

  if (!id) return 'signed-out'
  return result && result.key === key ? result.status : 'checking'
}

export function playAccessLabel(status: PlayAccess) {
  switch (status) {
    case 'checking': return t('Turtle: checking play access…')
    case 'denied': return t('Turtle: play access required')
    case 'unavailable': return t('Turtle: could not check play access')
    case 'signed-out': return t('Turtle: sign in with a Microsoft Minecraft account.')
    case 'allowed': return ''
  }
}
export function clientUpdateLabel(update?:TurtleUpdateStatus) {
  if(update?.phase==='preparing_resources')return t('Turtle: preparing Minecraft resources… The first start can take a few minutes.')
  if(update?.phase==='checking')return t('Turtle: checking client updates…')
  if(update?.phase==='downloading')return t('Turtle: downloading client… {percent}%',{percent:Math.floor(100*update.downloaded/Math.max(1,update.total))})
  if(update?.phase==='installing')return t('Turtle: installing client…')
  return t('Turtle: starting…')
}
export function useTurtleRuntime(enabled: boolean) {
  const [running, setRunning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [clientUpdate,setClientUpdate]=useState<TurtleUpdateStatus | undefined>()
  const [poll, setPoll] = useState(0)
  const [settings, setSettings] = useState<TurtleSettings>()
  const [preflight, setPreflight] = useState<TurtleResourceCheck>()
  const [failure, setFailure] = useState<string>()
  const resources = settings?.resources
  const source = settings?.minecraft_source ?? ''
  useEffect(() => {
    if (!enabled || resources === undefined) return
    let live = true
    setPreflight(undefined)
    void turtle<TurtleResourceCheck>('turtle_resource_check', { resourceFolder: resources, minecraftSource: source })
      .then(result => { if (live) setPreflight(result) }).catch(() => {})
    return () => { live = false }
  }, [enabled, resources, source, poll])
  useEffect(() => {
    if (!enabled) return
    let live = true
    const update = () => turtle<TurtleStatus>('turtle_status').then(s => { if (live) {setRunning(s.running);setSettings(s.settings);setClientUpdate(s.preparation?.phase==='preparing_resources'?{phase:'preparing_resources',version:'26.3',downloaded:0,total:0,error:''}:s.update)} }).catch(() => {})
    void update()
    const timer = setInterval(() => void update(), 3000)
    return () => {live = false; clearInterval(timer)}
  }, [enabled, poll])
  return {
    running,
    stopping,
    busy:busy || ['checking','downloading','installing','preparing_resources'].includes(clientUpdate?.phase || ''),
    clientUpdate,
    settings,
    preflight,
    failure,
    clearFailure: () => setFailure(undefined),
    refresh: () => setPoll(n => n + 1),
    launch: async () => {
      setBusy(true)
      setFailure(undefined)
      try { await launchTurtleClient(undefined, error => setFailure(String(error))) }
      finally { setBusy(false); setPoll(n => n + 1) }
    },
    stop: async () => {setStopping(true); try {await stopTurtleClient()} finally {setStopping(false); setRunning(false); setPoll(n => n + 1)}},
  }
}
