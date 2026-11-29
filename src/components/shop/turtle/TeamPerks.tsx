import { useState } from 'react'
import { useT } from '../../../i18n'
import type { ShopInventory, CartLine } from '../../../lib/turtleShop'
import { copyText } from '../../../lib/clipboard'
import { teamCode } from '../../../state/turtleShop'

export function TeamPerks({ inventory }: { inventory: ShopInventory }) {
  const t=useT(), p=inventory.perks!
  const [code,setCode]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('')
  return <details className="card ts-perks">
    <summary>{t('Turtle: monthly selections and giveaway codes')}</summary>
    <div className="ts-perks-content">
    <p>{p.unlimited ? t('Turtle: all cosmetics are free for your team role.') : p.monthly_limit ? t('Turtle: {left} of {total} free selections remain for {month}.',{left:p.remaining,total:p.monthly_limit,month:p.month}) : t('Turtle: redeem giveaway codes from your friends or Partners.')}</p>
    <p>{t('Turtle: selected items stay yours permanently. Each missing bundle part counts. Unused selections do not carry over.')}</p>
    {p.giveaway_unlimited ? <p>{t('Turtle: unlimited giveaway codes for Admins.')}</p> : p.giveaway_limit ? <p>{t('Turtle: {n} separate giveaway codes remain this month.',{n:p.giveaway_remaining})}</p> : null}
    <form onSubmit={async e=>{e.preventDefault();setBusy(true);const error=await teamCode('giveaway_redeem',code);setNotice(error?t(error):t('Turtle: cosmetic received permanently.'));setBusy(false)}}>
      <label>{t('Turtle: redeem a giveaway code')}<input value={code} onChange={e=>setCode(e.target.value)} autoComplete="off" maxLength={64} required placeholder="TURTLE-…" /></label>
      <button className="btn sm primary" disabled={busy}>{t('Turtle: redeem code')}</button>
    </form>
    {notice ? <p role="status">{notice}</p> : null}
    {p.giveaways.map(g=><section key={g.id} className="card ts-code"><b>{g.name}</b><p>{g.redeemed?t('Turtle: already redeemed'):t('Turtle: can be redeemed once')}</p><code>{g.code}</code><button className="btn sm secondary" onClick={()=>void copyText(g.code)}>{t('Turtle: copy code')}</button></section>)}
    </div>
  </details>
}

export function GiveawayButton({ entry, inventory }: { entry: CartLine; inventory: ShopInventory | null }) {
  const t=useT(),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('')
  const p=inventory?.perks
  if(!p?.giveaway_products.includes(entry.id))return null
  const code=p.giveaways.find(g=>g.product_id===entry.id)
  return <section>
    {confirm ? <><p>{t('Turtle: create a one-use code for this cosmetic. This uses a separate giveaway slot, not a personal selection. You cannot redeem your own code.')}</p><button className="btn md primary" disabled={busy||(!p.giveaway_unlimited&&!p.giveaway_remaining)} onClick={async()=>{setBusy(true);const error=await teamCode('giveaway_create','',entry);setNotice(error?t(error):t('Turtle: your code is ready below.'));setConfirm(false);setBusy(false)}}>{t('Turtle: create code now')}</button></> : <button className="btn md secondary" disabled={!p.giveaway_unlimited&&!p.giveaway_remaining} onClick={()=>setConfirm(true)}>{p.giveaway_unlimited?t('Turtle: unlimited giveaway codes for Admins.'):t('Turtle: giveaway code · {n} left',{n:p.giveaway_remaining})}</button>}
    {notice ? <p role="status">{notice}</p> : null}
    {notice&&code ? <p><code style={{overflowWrap:'anywhere'}}>{code.code}</code><button className="btn sm secondary" onClick={()=>void copyText(code.code)}>{t('Turtle: copy code')}</button></p> : null}
  </section>
}
