<template>
  <van-button size="small" icon="share-o" plain @click="open">{{ $t('runTools.share') }}</van-button>
  <van-popup v-model:show="visible" round position="bottom" teleport="body" closeable safe-area-inset-bottom class="rs-sheet" @close="clear">
    <h3>{{ $t('runTools.share') }}</h3>
    <div class="rs-body">
      <p v-if="!loaded">{{ busy ? $t('runTools.loading') : notice }}</p>
      <template v-else>
        <div v-if="active" class="rs-current">
          <p class="rs-status">{{ $t('runTools.active') }} {{ expiresAt ? new Date(expiresAt).toLocaleString() : '' }}</p>
          <div v-if="link" class="rs-copy">
            <input ref="link" readonly :value="link" :aria-label="$t('runTools.link')" @focus="$event.target.select()">
            <van-button size="small" @click="copy">{{ $t('runTools.copy') }}</van-button>
            <a :href="link" target="_blank" rel="noopener noreferrer">{{ $t('runTools.preview') }}</a>
          </div>
          <p v-else>{{ $t('runTools.linkUnavailable') }}</p>
        </div>
        <p>{{ $t('runTools.scope') }}</p>
        <div class="rs-all">
          <van-checkbox :model-value="allSelected" :indeterminate="fields.length > 0 && !allSelected" :disabled="busy" shape="square" @update:model-value="toggleAll">
            {{ t(allSelected ? 'clearAll' : 'selectAll') }}
          </van-checkbox>
          <span>{{ fields.length }} / {{ available.length }}</span>
        </div>
        <van-checkbox-group v-model="fields" class="rs-grid" :disabled="busy">
          <van-checkbox v-for="key in available" :key="key" :name="key" shape="square" :disabled="unavailable(key)">{{ t(key) }}<bdi v-if="key === 'author' && byline" class="rs-author">{{ byline.name }}</bdi></van-checkbox>
        </van-checkbox-group>
        <p v-if="!fields.includes('capital')">{{ $t('runTools.hide') }}</p>
        <p v-if="unavailable('tradeDetails') && fields.includes('trades')">{{ $t('runTools.detailsHint') }}</p>
        <p v-if="ai && fields.includes('decisions')">{{ $t('runTools.analysisHint') }}</p>
        <div class="rs-grid">
          <label>{{ $t('runTools.delay') }}
            <select v-model.number="delay" :disabled="busy"><option v-for="n in [0,15,60,1440]" :key="n" :value="n" :disabled="n === 1440 && days === 1">{{ n ? n + ' ' + $t('runTools.min') : $t('runTools.now') }}</option></select>
          </label>
          <label>{{ $t('runTools.expiry') }}
            <select v-model.number="days" :disabled="busy"><option v-for="n in [0,1,7,30,90]" :key="n" :value="n" :disabled="n === 1 && delay === 1440">{{ n ? n + ' ' + $t('runTools.days') : $t('runTools.manual') }}</option></select>
          </label>
        </div>
        <p v-if="notice" role="status">{{ notice }}</p>
      </template>
    </div>
    <footer>
      <van-button v-if="active" plain type="danger" :disabled="busy" @click="confirmAction('delete')">{{ $t('runTools.revoke') }}</van-button>
      <van-button v-if="active" :disabled="busy || !fields.length" @click="confirmAction('post')">{{ $t('runTools.rotate') }}</van-button>
      <van-button v-if="!loaded" block type="primary" :loading="busy" @click="save('get')">{{ $t('runTools.retry') }}</van-button>
      <van-button v-else type="primary" :block="!active" :loading="busy" :disabled="!fields.length" @click="save(active ? 'put' : 'post')">{{ t(active ? 'save' : 'generate') }}</van-button>
    </footer>
  </van-popup>
</template>

<script>
import { callRun, shareLink } from './client'

export default {
  name: 'RunShare',
  props: { strategyId: { type: [Number, String], required: true }, ai: Boolean },
  data () {
    return { visible: false, byline: null, fields: [], delay: 0, days: 0, link: '', notice: '', busy: false, loaded: false, expiresAt: null, active: false, generation: 0 }
  },
  computed: {
    allSelected () { return this.available.every(key => this.fields.includes(key)) },
    available () {
      const base = ['name', 'returnPct', 'curve', 'drawdown', 'stats', 'positions', 'trades', 'capital', 'pnl', 'tradeDetails', 'positionDetails']
      if (this.byline || this.fields.includes('author')) base.unshift('author')
      return this.ai ? base.concat(['summary', 'decisions', 'model', 'settings', 'decisionDetails']) : base
    }
  },
  watch: {
    fields (v) {
      const visible = v.filter(k => !this.unavailable(k, v))
      if (visible.length !== v.length) this.fields = visible
    }
  },
  methods: {
    t (key) { return this.$t('runTools.' + key) },
    unavailable (key, fields = this.fields) {
      if (key === 'positionDetails') return !['capital', 'pnl', 'positions'].every(k => fields.includes(k))
      if (key === 'decisionDetails') return !['decisions', 'capital', 'pnl', 'positions', 'trades', 'positionDetails', 'tradeDetails'].every(k => fields.includes(k))
      if (key === 'tradeDetails') return !['capital', 'pnl', 'trades'].every(k => fields.includes(k))
      return key === 'pnl' && !fields.includes('capital')
    },
    toggleAll () {
      if (!this.busy) this.fields = this.allSelected ? [] : [...this.available]
    },
    toggle (key) {
      this.fields = this.fields.includes(key) ? this.fields.filter(k => k !== key) : [...this.fields, key]
    },
    clear () {
      this.visible = false
      this.generation++
      this.busy = this.active = this.loaded = false
      this.notice = this.link = ''
      this.fields = []
      this.byline = null
      this.days = this.delay = 0
    },
    open () {
      this.clear()
      this.visible = true
      return this.save('get')
    },
    async copy () {
      try {
        await navigator.clipboard.writeText(this.link)
        this.notice = this.$t('runTools.copied')
      } catch {
        this.$refs.link.select()
        this.notice = this.$t('runTools.copyHint')
      }
    },
    confirmAction (method) {
      if (!window.confirm(this.$t('runTools.invalidate'))) return
      return this.save(method)
    },
    async save (method) {
      if (this.busy) return
      const current = ++this.generation
      this.notice = ''
      this.busy = true
      try {
        const data = await callRun('strategies/' + this.strategyId + '/share', method,
          ['post', 'put'].includes(method) ? { fields: this.fields, delay: this.delay, days: this.days } : undefined)
        if (current !== this.generation) return
        this.loaded = true
        this.active = data.active
        if (method === 'get') this.byline = data.byline || null
        this.fields = (data.fields || ['author', 'returnPct', 'curve', 'drawdown']).filter(k => this.available.includes(k))
        this.delay = data.delay || 0
        this.days = data.days || 0
        this.expiresAt = data.expiresAt
        if (data.token) this.link = shareLink(data.token)
        if (!data.active) this.link = ''
        this.notice = method === 'get' ? '' : this.t(method === 'delete' ? 'revoked' : 'saved')
      } catch {
        if (current === this.generation) this.notice = this.$t('runTools.error')
      } finally {
        if (current === this.generation) this.busy = false
      }
    }
  }
}
</script>

<style scoped>
.rs-sheet { max-height: 90dvh; display: flex; flex-direction: column; font-size: 14px; color: var(--van-text-color); }
.rs-sheet h3 { margin: 16px 48px 8px 16px; }
.rs-current { margin-block: 12px; padding: 10px 12px; border-radius: 10px; background: var(--van-background); }
.rs-current .rs-status { font-weight: 600; margin: 0 0 6px; color: var(--van-text-color); }
.rs-current .rs-status::before { content: ''; display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-inline-end: 6px; background: var(--van-success-color); }
.rs-current .rs-copy input { margin: 0; color: var(--van-text-color); background: var(--van-background-2); }
.rs-current a { color: var(--van-text-color); text-decoration: underline; text-underline-offset: 3px; }
.rs-all { color: var(--van-text-color-2); }
.rs-body { overflow-y: auto; padding: 0 16px; }
.rs-body p { font-size: 13px; line-height: 1.55; color: var(--van-text-color-2); }
.rs-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 2px 12px; }
.rs-grid .van-checkbox { min-height: 44px; }
.rs-grid select,.rs-copy input { box-sizing: border-box; width: 100%; padding: 10px 6px; border-radius: 8px; background: var(--van-background); color: inherit; border: 1px solid var(--van-border-color); margin-top: 5px; }
.rs-copy,.rs-sheet footer { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.rs-sheet footer { padding: 14px 16px; justify-content: flex-end; }
.rs-copy input { flex: 1; min-width: 80px; }
.rs-all { display: flex; justify-content: space-between; align-items: center; padding-block: 4px 12px; border-bottom: 1px solid var(--van-border-color); }
.rs-all > span { opacity: .72; font-size: 13px; font-variant-numeric: tabular-nums; }
.rs-author { display: block; font-size: 12px; opacity: .8; overflow-wrap: anywhere; }
</style>
