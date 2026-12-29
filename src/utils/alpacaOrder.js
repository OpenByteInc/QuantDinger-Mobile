import { parseFlag } from './flags.js'
import {stockSymbolsMatch} from './stockRecords.js'

export const ALPACA_OPEN_STATUSES = new Set(['new', 'accepted', 'pending_new', 'partially_filled', 'pending_cancel', 'pending_replace', 'accepted_for_bidding', 'held', 'stopped', 'suspended', 'calculated'])

export function buildAlpacaOrder({credentialId, symbol, side, form, referencePrice}) {
  const inputMode=form.inputMode==='amount'?'amount':'quantity'
  const order={
    credential_id: Number(credentialId), symbol: String(symbol).toUpperCase(), side,
    marketType: 'USStock', orderType: form.type,
    ...(form.type === 'limit' ? {price: Number(form.price)} : {}),
    extendedHours: form.type === 'limit' && parseFlag(form.extendedHours),
    source: 'indicator', reference_price: Number(referencePrice) || 0
  }
  if(inputMode==='amount')order.notional=Number(form.notional)
  else order.quantity=Number(form.quantity)
  if(form.riskEnabled && side==='buy') {order.take_profit_price=Number(form.tpPrice??0);order.stop_loss_price=Number(form.slPrice??0)}
  return order
}

export function validateAlpacaOrder(order, {account, positions = [], openOrders = [], price, ready}) {
  if(order.take_profit_price || order.stop_loss_price) {
    if(!Number.isInteger(order.quantity) || order.notional || order.extendedHours) return 'quickTrade.protection.invalidParameters'
    const reference=order.orderType==='limit'?order.price:Number(price)
    if(order.take_profit_price && order.take_profit_price<=reference || order.stop_loss_price && order.stop_loss_price>=reference) return 'audit.invalidRisk'
  }
  for(const field of ['take_profit_price','stop_loss_price']) if(order[field]!=null && (!Number.isFinite(order[field]) || order[field]<0)) return 'quickTrade.protection.invalidParameters'
  if (!ready || !account) return 'audit.stale'
  if (account.trading_blocked || account.account_blocked) return 'account_ui.blocked'
  if (!order.credential_id || !/^[A-Z][A-Z0-9.-]{0,14}$/.test(order.symbol) || !['buy', 'sell'].includes(order.side)) return 'account_ui.invalidQuantity'
  const hasQuantity=Number.isFinite(order.quantity)&&order.quantity>0
  const hasNotional=Number.isFinite(order.notional)&&order.notional>0
  if (hasQuantity===hasNotional) return 'account_ui.invalidQuantity'
  if (!['market', 'limit'].includes(order.orderType)) return 'account_ui.invalidQuantity'
  const value = order.orderType === 'limit' ? order.price : Number(price)
  if (!Number.isFinite(value) || value <= 0) return 'account_ui.invalidQuantity'
  if (order.side === 'buy') {
    const available = Number(account.buying_power)
    if (account.buying_power == null || !Number.isFinite(available)) return 'audit.stale'
    if ((hasNotional ? order.notional : order.quantity * value) > available) return 'audit.insufficientBalance'
  } else {
    const held = positions.find(p => stockSymbolsMatch(p.symbol, order.symbol, 'USStock', 'alpaca'))
    const quantity = Number(held?.quantity ?? held?.qty ?? 0)
    const pending = openOrders.some(o => stockSymbolsMatch(o.symbol, order.symbol, 'USStock', 'alpaca') && String(o.side).toLowerCase() === 'sell')
    const requestedQuantity=hasQuantity?order.quantity:order.notional/value
    if (pending || quantity < requestedQuantity) return 'account_ui.sellAvailable'
  }
  return ''
}
