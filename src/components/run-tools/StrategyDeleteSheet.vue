<template>
  <van-popup
    :show="true" position="bottom" round teleport="body" class="delete-sheet"
    :aria-label="$t('live_detail.delete')" :close-on-click-overlay="!submitting"
    @update:show="visible => !visible && cancel()"
  >
    <header>{{ $t('live_detail.delete') }}</header>
    <div class="sheet-content">
      <section>
        <strong>{{ strategy.strategy_name || strategy.name }}</strong>
        <small>{{ accountLabel }}</small>
        <div v-if="positions.length" class="holdings">
          <div><span>{{ $t('live_detail.currentPositions') }}</span><span>{{ $t('trading.size') }}</span></div>
          <div v-for="position in positions" :key="position.symbol + position.side">
            <b>{{ position.symbol }}</b>
            <span>{{ position.side === 'short' ? '−' : '' }}{{ quantity(position.size) }}</span>
          </div>
        </div>
      </section>
      <div role="status" aria-live="polite" class="feedback">
        <van-loading v-if="waiting || loading" size="18px" />
        <span v-if="waiting">{{ $t('live_detail.deleteWaiting') }}</span>
        <span v-else-if="loading">{{ $t('common.loading') }}</span>
        <span v-else-if="error">{{ $t(error) }}</span>
        <span v-else-if="positions.length">{{ $t('live_detail.deleteOpenPositions') }}</span>
        <span v-else-if="preview">{{ $t('trading.confirm_delete_msg') }}</span>
      </div>
      <div v-if="positions.length && !waiting" class="choices">
        <label v-for="item in choices" :key="item.key" :class="{ selected: action === item.key }">
          <input v-model="action" name="delete-action" type="radio" :value="item.key" :disabled="submitting || disabled">
          <span><strong>{{ $t(item.label) }}</strong>{{ $t(item.hint) }}</span>
        </label>
      </div>
    </div>
    <footer>
      <van-button :disabled="submitting" @click="cancel">{{ $t(waiting ? 'common.close' : 'common.cancel') }}</van-button>
      <van-button v-if="error" type="primary" @click="refresh">{{ $t('common.refresh') }}</van-button>
      <van-button v-else-if="!waiting" type="danger" :disabled="!ready" :loading="submitting" @click="confirm">{{ $t(confirmKey) }}</van-button>
    </footer>
  </van-popup>
</template>

<script>
import { strategyApi } from '@/api'
import { waitForStrategyCommand } from '@/utils/strategyCommandPolling'

export default {
  name: 'StrategyDeleteSheet',
  props: {
    strategy: { type: Object, required: true },
    accountLabel: String,
    disabled: Boolean
  },
  emits: ['cancel', 'deleted', 'refresh'],
  data() {
    return { id: Number(this.strategy.id), preview: null, loading: false, waiting: false, submitting: false, action: '', error: '', disposed: false }
  },
  computed: {
    positions() { return this.preview?.positions || [] },
    virtual() { return this.strategy.execution_mode === 'signal' },
    choices() {
      if (this.virtual) return [{ key: 'close', label: 'live_detail.settleVirtual', hint: 'live_detail.confirmVirtualSettlement' }]
      const options = [{ key: 'close', label: 'live_detail.deleteCloseFirst', hint: 'live_detail.deleteCloseHint' }]
      if (this.preview?.can_keep === true) options.push({ key: 'keep', label: 'live_detail.deleteKeep', hint: 'live_detail.deleteKeepHint' })
      return options
    },
    ready() {
      return Boolean(this.preview && !this.disposed && !this.disabled && !this.loading && !this.submitting && !this.waiting &&
        this.id === Number(this.strategy.id) && this.strategy.status === 'stopped' &&
        (!this.positions.length || this.choices.some(item => item.key === this.action)))
    },
    confirmKey() {
      if (this.action === 'close') return this.virtual ? 'live_detail.settleVirtual' : 'live_detail.deleteConfirmClose'
      return this.action === 'keep' ? 'live_detail.deleteKeep' : 'live_detail.delete'
    }
  },
  mounted() { this.refresh() },
  beforeUnmount() { this.disposed = true },
  methods: {
    quantity(value) { return String(value).replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1') },
    cancel() {
      if (this.submitting || this.disposed) return
      this.disposed = true
      this.$emit('cancel')
    },
    reason(err) {
      const body = err?.response?.data || err
      const key = body?.data?.close_errors?.[0] || body?.msg || err?.backendMessage || err?.message
      if (key === 'strategyV2.deletePendingOrders') return 'live_detail.deletePendingOrders'
      if (key === 'strategyV2.deleteStateChanged' || key === 'strategyV2.deleteOpenPositions') return 'live_detail.deleteStateChanged'
      return typeof key === 'string' && key.startsWith('strategyV2.') && this.$te(key) ? key : 'live_detail.deleteCheckFailed'
    },
    async readPreview() {
      const response = await strategyApi.deletePreview(this.id)
      const data = response?.data
      if (response?.code !== 1 || Number(data?.id) !== this.id || !data?.snapshot || !Array.isArray(data.positions)) throw response
      if (data.execution_mode && data.execution_mode !== this.strategy.execution_mode) {
        throw new Error('strategyV2.deleteStateChanged')
      }
      return data
    },
    async refresh() {
      if (this.loading || this.disposed || this.waiting || this.submitting) return
      this.loading = true
      this.error = this.action = ''
      this.preview = null
      try {
        this.preview = await this.readPreview()
      } catch (err) {
        this.error = this.reason(err)
      } finally {
        this.loading = false
      }
    },
    async confirm() {
      if (!this.ready) return
      this.submitting = true
      const snapshot = this.preview.snapshot
      try {
        if (this.action !== 'close') {
          const result = await strategyApi.delete(this.id, { keep_positions: this.action === 'keep', delete_snapshot: snapshot })
          if (result?.code !== 1) throw result
          if (!this.disposed) {
            this.disposed = true
            this.$emit('deleted', this.id)
          }
          return
        }
        const result = await strategyApi.stop(this.id, true, snapshot)
        if (this.disposed) return
        if (result?.code !== 1 || !result.data?.command_id) throw result
        this.waiting = true
        this.submitting = false
        this.action = ''
        this.$emit('refresh')
        await this.waitForSettlement(result.data.command_id)
      } catch (err) {
        this.preview = null
        this.action = ''
        this.error = this.reason(err)
      } finally {
        this.submitting = false
        this.waiting = false
        if (!this.disposed) this.$emit('refresh')
      }
    },
    async waitForSettlement(commandId) {
      const current = () => !this.disposed && Number(this.strategy.id) === this.id
      const settled = await waitForStrategyCommand(async () => {
        if (commandId) {
          const result = await strategyApi.getCommandStatus(this.id, commandId)
          if (result?.code !== 1 || !result.data?.success) throw result
          if (result.data.status === 'stopping' || !current()) return null
          if (result.data.status !== 'stopped') throw result
          commandId = null
        }
        try {
          return { data: await this.readPreview() }
        } catch (err) {
          if (['live_detail.deletePendingOrders', 'strategyV2.stopBeforeDelete'].includes(this.reason(err))) return null
          throw err
        }
      }, { shouldContinue: current, intervalMs: 2000, isPending: data => !data.snapshot })
      if (!current()) return
      this.preview = settled?.data || null
      if (!settled) this.error = 'live_detail.deletePendingOrders'
    }
  }
}
</script>

<style scoped>
.delete-sheet {
  display: flex;
  flex-direction: column;
  max-height: 90vh;
  max-height: calc(100dvh - env(safe-area-inset-top) - 20px);
  overflow: hidden;
  background: var(--bg-elevated);
  color: var(--text);
  font-size: 14px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
header { padding: 18px 16px 12px; font-size: 17px; font-weight: 600; }
.sheet-content { padding: 0 16px 4px; overflow: auto; overscroll-behavior: contain; }
section { background: var(--surface-raised); padding: 12px; border-radius: 12px; }
small { color: var(--text-2); font-size: 12px; }
.holdings { margin-top: 10px; border-top: 1px solid var(--border); padding-top: 6px; font-variant-numeric: tabular-nums; }
.holdings > div { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding: 3px 0; }
.holdings > div:first-child { color: var(--text-2); font-size: 12px; }
.holdings span:last-child { text-align: end; }
.feedback { display: flex; gap: 8px; padding: 14px 0 8px; }
.choices { display: grid; gap: 10px; }
label { display: flex; align-items: flex-start; gap: 10px; border: 1px solid var(--border); border-radius: 12px; padding: 12px; font-size: 13px; color: var(--text-2); }
strong { display: block; font-size: 14px; margin-bottom: 2px; color: var(--text); }
label.selected { border-color: var(--accent); background: var(--accent-softer); }
input { accent-color: var(--accent); flex: none; margin: 2px 0 0; width: 18px; height: 18px; }
footer { display: flex; gap: 10px; padding: 14px 16px calc(16px + env(safe-area-inset-bottom)); }
footer .van-button { flex: 1; min-width: 0; min-height: 44px; height: auto; padding: 9px 6px; white-space: normal; }
footer .van-button + .van-button { flex: 1.8; }
</style>
