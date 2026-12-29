<template>
  <form class="manager" @submit.prevent="save">
    <p>{{ $t('runTools.aiHint') }}</p>
    <van-cell-group inset>
      <van-cell :title="$t('runTools.market')">
        <select v-model="form.market" :aria-label="$t('runTools.market')" @change="resetMarket">
          <option v-for="m in markets" :key="m" :value="m">{{ t(m) }}</option>
        </select>
      </van-cell>
      <van-cell :title="$t('runTools.symbols')">
        <select v-model="poolId" :aria-label="$t('runTools.symbols')" @change="changeScope">
          <option v-for="pool in scopes" :key="pool.id" :value="pool.id">{{ poolLabel(pool) }} · {{ pool.member_count }}</option>
          <option :value="0">{{ $t('runTools.manualBasket') }}</option>
        </select>
      </van-cell>
      <template v-if="!poolId">
        <van-field v-model.trim="symbols" type="textarea" rows="1" autosize :label="$t('runTools.manualBasket')" :placeholder="examples[form.market]" />
        <div v-if="candidates.length" class="picks">
          <small>{{ $t('runTools.watchlist') }}</small>
          <van-button v-for="s in candidates" :key="s" size="small" native-type="button" :type="basket.includes(s) ? 'primary' : 'default'" @click="toggle(s)">{{ s }}</van-button>
        </div>
      </template>
      <van-cell :title="$t('runTools.mode')">
        <select v-model="form.mode" :aria-label="$t('runTools.mode')" @change="changeMode">
          <option value="signal">{{ $t('runTools.signal') }}</option>
          <option :disabled="form.market === 'CNStock'" value="live">{{ $t('runTools.live') }}</option>
        </select>
      </van-cell>
      <van-cell v-if="form.mode !== 'signal'" :title="$t('runTools.account')">
        <select v-model="form.credentialId" :aria-label="$t('runTools.account')" @change="form.confirmed = false">
          <option disabled value="">{{ $t('runTools.pick') }}</option>
          <option v-for="a in eligibleAccounts" :key="a.id" :value="a.id">{{ a.name }} · {{ a.exchange_id }} · {{ a.environment }}</option>
        </select>
      </van-cell>
      <van-cell :title="$t('runTools.model')">
        <div class="model-picker">
          <bdi aria-hidden="true">{{ form.model }}</bdi>
          <van-icon name="arrow-down" aria-hidden="true" />
          <select v-model="form.model" :aria-label="$t('runTools.model')">
            <option v-for="m in models" :key="m.id" :value="m.id">{{ m.id }}</option>
          </select>
        </div>
      </van-cell>
      <van-field v-model.trim="form.name" class="run-name" maxlength="80" input-align="right" :label="$t('runTools.name')" :placeholder="suggestedName" />
    </van-cell-group>
    <van-cell-group inset :title="$t('runTools.risk')">
      <van-field v-model="form.capital" type="number" input-align="right" :label="$t('runTools.capital') + ' · ' + currency" />
      <van-field v-model="form.drawdown" type="number" input-align="right" :label="$t('runTools.autoDrawdown')" :placeholder="$t('runTools.managed')" />
      <van-field v-model="form.profit" type="number" input-align="right" :label="$t('runTools.profit')" placeholder="—" />
    </van-cell-group>
    <details class="execution-limits">
      <summary>{{ $t('runTools.risk') }} · {{ $t('runTools.advanced') }}</summary>
      <p>{{ $t('runTools.executionNote') }}</p>
      <van-cell-group inset>
        <van-field v-model="form.stop" type="number" input-align="right" :label="$t('runTools.stop')" placeholder="—" @update:model-value="form.confirmed = false" />
        <van-field v-model="form.take" type="number" input-align="right" :label="$t('runTools.take')" placeholder="—" @update:model-value="form.confirmed = false" />
        <van-field v-model="form.cap" type="number" input-align="right" :label="$t('runTools.cap')" placeholder="100" @update:model-value="form.confirmed = false" />
        <van-field v-model="form.minTrade" type="number" input-align="right" :label="$t('runTools.minTrade') + ' · ' + currency" placeholder="—" @update:model-value="form.confirmed = false" />
        <van-field v-model="form.feeBuffer" type="number" input-align="right" :label="$t('runTools.feeBuffer') + ' · ' + currency" placeholder="—" @update:model-value="form.confirmed = false" />
      </van-cell-group>
    </details>
    <p>{{ $t('runTools.peak') }} {{ $t('runTools.cost') }}</p>
    <van-checkbox v-if="form.mode === 'live'" v-model="form.confirmed">{{ $t(isForthrightSandbox ? 'runTools.paperConfirm' : 'runTools.liveConfirm') }}</van-checkbox>
    <div v-if="error" class="warning" role="alert">{{ error }} <van-button v-if="!form.model" size="small" native-type="button" @click="loadModels">{{ $t('runTools.retry') }}</van-button></div>
    <footer><van-button type="primary" native-type="submit" block :loading="busy">{{ $t('runTools.create') }}</van-button></footer>
  </form>
</template>

<script>
import { callRun, isForthrightPaper } from './client'

export default {
  name: 'InvestmentForm',
  data () {
    return {
      busy: false,
      error: '',
      symbols: '',
      pools: [],
      poolId: 0,
      manual: false,
      accounts: [],
      models: [],
      watchlist: [],
      markets: ['USStock', 'HKStock', 'CNStock', 'Crypto'],
      examples: { USStock: 'AAPL, NVDA', HKStock: '00700, 09636', CNStock: '600519, 600498', Crypto: 'BTC/USDT, ETH/USDT' },
      form: {
        mode: 'signal',
        credentialId: '',
        confirmed: false,
        name: '',
        model: '',
        market: 'USStock',
        frequency: 'adaptive',
        capital: 10000,
        drawdown: null,
        profit: '',
        stop: null,
        take: null,
        cap: null,
        minTrade: null,
        feeBuffer: null,
        weights: { technical: 20, fundamental: 20, events: 20, macro: 20, options: 20 }
      }
    }
  },
  computed: {
    eligibleAccounts () {
      return this.accounts.filter(a => a.exchange_id !== 'forthright' || a.account_type === 'securities')
    },
    isForthrightSandbox () {
      return this.eligibleAccounts.some(a => a.id === this.form.credentialId && isForthrightPaper(a))
    },
    scopes () {
      return this.pools.filter(p => p.market === this.form.market && p.market !== 'Crypto' && p.member_count > 0 && p.member_count <= 1200)
    },
    selectedPool () { return this.scopes.find(p => p.id === this.poolId) },
    suggestedName () {
      const scope = this.selectedPool ? this.poolLabel(this.selectedPool) : this.t(this.form.market)
      return (scope + ' · ' + this.$t('runTools.ai')).slice(0, 80)
    },
    currency () { return { USStock: 'USD', HKStock: 'HKD', CNStock: 'CNY', Crypto: 'USDT' }[this.form.market] },
    basket () { return [...new Set(this.symbols.toUpperCase().split(/[,，、;；\s]+/).filter(Boolean))] },
    candidates () {
      return this.watchlist.filter(r => r.market === this.form.market).map(r => r.symbol).filter(s => this.form.market !== 'Crypto' || s.endsWith('/USDT'))
    }
  },
  mounted () {
    callRun('universes').then(rows => {
      this.pools = Array.isArray(rows) ? rows : []
      if (!this.manual && !this.symbols) this.chooseScope()
    }).catch(() => {})
    this.loadModels()
    callRun('market/watchlist/get').then(rows => { this.watchlist = rows || [] }).catch(() => {})
  },
  methods: {
    t (key) { return this.$t('runTools.' + key) },
    poolLabel (pool) {
      const key = pool.name_i18n_key && pool.name_i18n_key.replace('universe.catalog.', 'runTools.pools.')
      return key && this.$te(key) ? this.$t(key) : pool.name || pool.code
    },
    chooseScope () {
      const preferred = this.scopes.find(p => ['nasdaq100', 'hk_tech30', 'csi300'].includes(p.code)) || this.scopes[0]
      this.poolId = preferred ? preferred.id : 0
    },
    changeScope () {
      this.manual = !this.poolId
      this.form.confirmed = false
    },
    loadModels () {
      this.error = ''
      callRun('billing/ai-models').then(data => {
        this.models = data.models || []
        this.form.model = this.models.some(m => m.id === data.default_model) ? data.default_model : (this.models[0] || {}).id || ''
        if (!this.form.model) this.error = this.$t('runTools.noModel')
      }).catch(() => { this.error = this.$t('runTools.error') })
    },
    toggle (s) {
      const values = new Set(this.basket)
      if (values.has(s)) values.delete(s)
      else if (values.size < 1200) values.add(s)
      this.symbols = Array.from(values).join(', ')
    },
    resetMarket () {
      this.symbols = ''
      this.manual = false
      this.chooseScope()
      this.form.confirmed = false
      this.form.credentialId = ''
      if (this.form.market === 'CNStock') this.form.mode = 'signal'
    },
    async changeMode () {
      this.form.confirmed = false
      this.form.credentialId = ''
      if (this.form.mode !== 'signal') {
        try {
          this.accounts = (await callRun('credentials/list')).items || []
        } catch {
          this.error = this.$t('runTools.error')
        }
      }
    },
    async save () {
      if (this.busy) return
      const raw = this.form.drawdown
      const drawdown = raw == null || raw === '' ? null : Number(raw)
      const fields = { ...this.form }
      const ranges = { stop: [0.1, 99], take: [0, 500], cap: [1, 100], minTrade: [0, 1e12], feeBuffer: [0, 1e12] }
      for (const [key, [low, high]] of Object.entries(ranges)) {
        const value = this.form[key]
        if (value == null || value === '') {
          delete fields[key]
          continue
        }
        fields[key] = Number(value)
        if (!(fields[key] >= low && fields[key] <= high)) {
          this.error = this.$t('runTools.invalid')
          return
        }
      }
      if (!this.form.model || (drawdown != null && !(drawdown >= 0.1 && drawdown <= 99)) || (this.poolId ? !this.selectedPool : !this.basket.length || this.basket.length > 1200) ||
          (this.form.mode !== 'signal' && (this.form.market === 'CNStock' || !this.form.confirmed || !this.eligibleAccounts.some(a => a.id === this.form.credentialId)))) {
        this.error = this.$t('runTools.invalid')
        return
      }
      this.error = ''
      this.busy = true
      try {
        const result = await callRun('strategies/ai-investment', 'post', {
          ...fields,
          name: this.form.name.trim() || this.suggestedName,
          poolId: this.poolId || null,
          symbols: this.poolId ? [] : this.basket,
          language: this.$i18n.locale,
          capital: Number(this.form.capital),
          profit: Number(this.form.profit || 0),
          drawdown
        })
        this.$emit('saved', { id: result.id, mode: 'create' })
      } catch (err) {
        this.error = this.$t(err?.response?.data?.msg === 'runTools.brokerBusy' ? 'runTools.brokerBusy' : 'runTools.invalid')
      } finally {
        this.busy = false
      }
    }
  }
}
</script>

<style scoped>
.execution-limits summary { cursor: pointer; font-weight: 600; padding: 14px 18px; }
.manager { font-size: 14px; --van-field-label-width: 48%; }
.manager p, .warning, .manager > .van-checkbox { font-size: 13px; line-height: 1.6; margin: 14px 18px; color: var(--text-2); }
.manager .run-name { --van-field-label-width: 36%; }
.manager :deep(.van-field__control:placeholder-shown) { text-overflow: ellipsis; }
.manager select { width: 100%; text-align: end; font: inherit; color: var(--van-text-color); background: var(--van-cell-background); border: none; }
.manager :deep(.van-cell__value) { flex: 1.7; min-width: 0; }
.model-picker { display: flex; align-items: center; justify-content: flex-end; gap: 6px; position: relative; color: var(--van-text-color); min-height: 24px; }
.model-picker bdi { min-width: 0; overflow-wrap: anywhere; }
.model-picker select { position: absolute; inset: 0; height: 100%; opacity: 0; }
.model-picker:has(select:focus-visible) { outline: 2px solid var(--van-primary-color); outline-offset: 2px; }
.picks { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; padding: 4px 16px 12px; }
.manager footer { padding: 10px 16px calc(12px + env(safe-area-inset-bottom)); }
.warning { color: var(--van-danger-color); }
</style>
