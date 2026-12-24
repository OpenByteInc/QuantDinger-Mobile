<template>
  <div class="credential-form-page account-page">
    <van-nav-bar fixed placeholder safe-area-inset-top
      :title="$t('credentials.add_title')"
      left-arrow
      :border="false"
      @click-left="$router.back()"
    />

    <div class="form-card account-card">
      <div class="section-heading">
        <span class="section-icon blue"><van-icon name="records" /></span>
        <div>
          <div class="section-title">{{ $t('credentials.section_basic') }}</div>
          <p>{{ $t(isForthright ? 'brokerAccounts.forthright.autoDiscover' : 'credentials.section_basic_desc') }}</p>
        </div>
      </div>
      <van-field label-align="top"
        v-model="form.name"
        :label="$t('credentials.name')"
        :placeholder="$t(isAlpaca ? 'account_ui.alpacaName' : isForthright ? 'brokerAccounts.forthright.name' : 'credentials.name_placeholder')"
      />
      <van-cell
        :title="$t('credentials.exchange')"
        :value="selectedExchangeLabel || $t('credentials.exchange_placeholder')"
        is-link
        @click="showExchangePicker = true"
      ><template #value><span class="selected-provider"><ExchangeLogo v-if="form.exchange_id" :exchange="form.exchange_id" :size="22"/>{{ selectedExchangeLabel || $t('credentials.exchange_placeholder') }}</span></template></van-cell>
      <van-cell
        v-if="!isAlpaca && !isForthright" :title="$t('credentials.environment')"
        :value="environmentLabel"
        is-link
        @click="showEnvironmentPicker = true"
      />
      <div v-if="!isForthright" class="field-hint">{{ isAlpaca ? $t('account_ui.alpacaEnvironment') : environmentHint }}</div>
      <van-cell v-if="!isStockBroker"
        :title="$t('credentials.market_scope')"
        :value="marketScopeLabel"
        is-link
        @click="showMarketScopePicker = true"
      />
    </div>

    <div v-if="!isStockBroker" class="egress-card">
      <div class="section-heading">
        <span class="section-icon amber"><van-icon name="shield-o" /></span>
        <div>
          <div class="section-title">{{ $t('credentials.egress_title') }}</div>
          <p>{{ $t('credentials.egress_desc') }}</p>
        </div>
      </div>

      <div class="ip-row">
        <div class="ip-box">{{ egressIpText }}</div>
        <button type="button" class="copy-ip-button" :disabled="!egressIpRaw" @click="copyIp">
          <van-icon name="records" />
          <span>{{ $t('credentials.copy') }}</span>
        </button>
      </div>

      <button type="button" class="tutorial-toggle" @click="showTutorial = !showTutorial">
        <van-icon name="question-o" />
        <span>{{ $t('credentials.how_to_whitelist') }}</span>
        <van-icon :name="showTutorial ? 'arrow-up' : 'arrow-down'" />
      </button>
      <div v-if="showTutorial" class="tutorial">
        <div v-for="(step, idx) in tutorialSteps" :key="idx" class="tutorial-step">
          <span class="step-num">{{ idx + 1 }}</span>
          <span class="step-text">{{ step }}</span>
        </div>
      </div>
    </div>

    <div class="form-card key-card">
      <div class="section-heading">
        <span class="section-icon violet"><van-icon name="exchange" /></span>
        <div>
          <div class="section-title">{{ $t('credentials.section_keys') }}</div>
          <p>{{ $t(isAlpaca ? 'account_ui.alpacaKeysHint' : isDirectBroker ? 'broker_mobile.credentialsRequired' : 'credentials.section_keys_desc') }}</p>
        </div>
      </div>
      <div v-if="selectedExchangeDocsUrl" class="api-doc-card">
        <div class="api-doc-copy">
          <span class="api-doc-title">{{ $t('credentials.api_doc_title') }}</span>
          <p>{{ isAlpaca ? $t('account_ui.alpacaKeysHint') : isForthright ? $t('brokerAccounts.forthright.docsLabel') : $t('credentials.api_doc_desc', { exchange: selectedExchangeLabel }) }}</p>
        </div>
        <button type="button" class="api-doc-action" @click="openDocs">
          {{ $t('credentials.api_doc_action') }}
        </button>
      </div>
      <template v-if="isForthright">
        <div class="gateway-choice">
          <span>{{ $t('brokerAccounts.forthright.environment') }}</span>
          <div class="gateway-segment"><button v-for="mode in ['sandbox','live']" :key="mode" type="button" :class="{active:form.environment===mode}" :aria-pressed="form.environment===mode" :disabled="saving" @click="form.environment=mode">{{ $t('brokerAccounts.forthright.'+mode) }}</button></div>
          <small>{{ form.environment === 'live' ? 'openapi-gw.forthright-sec.com.hk' : 'test-openapi-gw.techfx88.com' }}</small>
        </div>
        <van-field v-model="form.app_id" label-align="top" :label="$t('brokerAccounts.forthright.appId')" />
        <van-field v-model="form.private_key" label-align="top" type="textarea" autosize autocomplete="new-password" :label="$t('brokerAccounts.forthright.privateKey')" />
        <van-field v-model="form.trade_password" label-align="top" type="password" autocomplete="new-password" :label="$t('brokerAccounts.forthright.tradingCredentialLabel')" />
        <p class="section-note">{{ $t('brokerAccounts.forthright.currencyHint') }}</p><van-field label-align="top" :label="$t('brokerAccounts.forthright.currency')"><template #input><van-radio-group v-model="form.currency" direction="horizontal"><van-radio v-for="currency in ['USD','HKD']" :key="currency" :name="currency">{{ currency }}</van-radio></van-radio-group></template></van-field>
      </template>
      <template v-else-if="isTiger">
        <van-field label-align="top" v-model="form.tiger_id" :label="$t('broker_mobile.tigerId')" :placeholder="$t('broker_mobile.tigerIdHint')" />
        <van-field label-align="top" v-model="form.account_id" :label="$t('broker_mobile.accountId')" :placeholder="$t('broker_mobile.accountIdHint')" />
        <van-field label-align="top" v-model="form.private_key" type="textarea" autosize :label="$t('broker_mobile.privateKey')" :placeholder="$t('broker_mobile.privateKeyHint')" />
        <van-field label-align="top" v-model="form.license" :label="$t('broker_mobile.licenseOptional')" />
      </template>
      <template v-else-if="isWebull">
        <van-field label-align="top" v-model="form.app_key" :label="$t('broker_mobile.appKey')" />
        <van-field label-align="top" v-model="form.app_secret" type="password" :label="$t('broker_mobile.appSecret')" />
        <van-field label-align="top" v-model="form.access_token" type="password" :label="$t('broker_mobile.accessTokenOptional')" />
        <van-field label-align="top" v-model="form.account_id" :label="$t('broker_mobile.accountIdOptional')" />
      </template>
      <template v-else-if="isFutu">
        <van-field label-align="top" v-model="form.futu_host" :label="$t('broker_mobile.opendHost')" :placeholder="$t('broker_mobile.opendHostHint')" />
        <van-field label-align="top" v-model="form.futu_port" type="digit" :label="$t('broker_mobile.opendPort')" />
        <p class="section-note">{{ $t('broker_mobile.opendDockerHint') }}</p>
        <van-field label-align="top" :label="$t('broker_mobile.tradeMarket')">
          <template #input>
            <van-radio-group v-model="form.trade_market" direction="horizontal">
              <van-radio name="HK">{{ $t('broker_mobile.hkStocks') }}</van-radio>
              <van-radio name="US">{{ $t('broker_mobile.usStocks') }}</van-radio>
            </van-radio-group>
          </template>
        </van-field>
        <van-field label-align="top" v-model="form.security_firm" :label="$t('broker_mobile.securityFirm')" />
        <van-field label-align="top" v-model="form.acc_id" :label="$t('broker_mobile.accIdOptional')" />
        <van-field label-align="top" v-model="form.unlock_password" type="password" autocomplete="new-password" :label="$t('broker_mobile.unlockPasswordOptional')" :placeholder="$t('broker_mobile.unlockPasswordHint')" />
      </template>
      <template v-else>
      <van-field label-align="top"
        v-model="form.api_key"
        :label="$t('credentials.api_key')"
        :placeholder="$t('credentials.api_key_placeholder')"
      />
      <van-field label-align="top"
        v-model="form.secret_key"
        :label="$t('credentials.secret_key')"
        type="password"
        :placeholder="$t('credentials.secret_key_placeholder')"
      />
      <van-field label-align="top"
        v-if="needsPassphrase"
        v-model="form.passphrase"
        :label="$t('credentials.passphrase')"
        :placeholder="$t('credentials.passphrase_placeholder')"
      />
      </template>
    </div>

    <div class="form-actions">
      <van-button
        v-if="!isDirectBroker"
        block
        round
        plain
        class="test-button"
        :loading="testing"
        :disabled="saving"
        @click="testConnection"
      >
        <van-icon name="exchange" />
        {{ $t('credentials.test_connection') }}
      </van-button>
      <van-button
        block
        round
        type="primary"
        class="save-button"
        :loading="saving"
        :disabled="testing"
        @click="submit"
      >
        <van-icon name="success" />
        {{ $t(isDirectBroker ? 'broker_mobile.connectAndSave' : 'credentials.save') }}
      </van-button>
    </div>

    <van-popup v-model:show="showExchangePicker" position="bottom" round>
      <div class="provider-picker"><h3>{{ $t('credentials.exchange') }}</h3><button v-for="option in exchangeColumns" :key="option.value" @click="onSelectExchange(option)"><ExchangeLogo :exchange="option.value" :size="32"/><span>{{ option.text }}</span><small>{{ option.value === 'forthright' ? `${$t('brokerAccounts.forthright.securities')} · ${$t('brokerAccounts.forthright.futures')}` : $t(isStockExchange(option.value) ? 'account_ui.usStocks' : 'account_ui.crypto') }}</small><van-icon v-if="form.exchange_id === option.value" name="success"/></button></div>
    </van-popup>
    <van-popup v-model:show="showEnvironmentPicker" position="bottom" round>
      <van-picker
        :columns="environmentColumns"
        @cancel="showEnvironmentPicker = false"
        @confirm="onSelectEnvironment"
      />
    </van-popup>
    <van-popup v-model:show="showMarketScopePicker" position="bottom" round>
      <van-picker
        :columns="marketScopeColumns"
        @cancel="showMarketScopePicker = false"
        @confirm="onSelectMarketScope"
      />
    </van-popup>
  </div>
</template>

<script>
import ExchangeLogo from '@/components/ExchangeLogo.vue'
import { showToast, showDialog } from 'vant'
import { bindingText } from '@/utils/forthrightDesk'
import { brokerApi, credentialsApi } from '@/api'
import { useCredentialsStore } from '@/stores'
import { EXCHANGE_BRANDS, EXCHANGE_OPTIONS, isDirectOpenApiBroker, isStockBroker as stockBroker } from '@/constants/exchanges'
import { openExternal } from '@/utils/external'

const PASSPHRASE_EXCHANGES = ['okx', 'bitget']

export default {
  name: 'CredentialCreate',
  components: { ExchangeLogo },

  data() {
    return {
      saving: false,
      testing: false,
      showTutorial: false,
      showExchangePicker: false,
      showEnvironmentPicker: false,
      showMarketScopePicker: false,
      form: {
        name: '',
        exchange_id: this.$route.query.exchange === 'alpaca' ? 'alpaca' : '',
        api_key: '',
        secret_key: '',
        passphrase: '',
        app_id: '',
        account_type: 'securities',
        trade_password: '',
        currency: 'USD',
        tiger_id: '',
        account_id: '',
        private_key: '',
        license: '',
        app_key: '',
        app_secret: '',
        access_token: '',
        futu_host: '127.0.0.1',
        futu_port: '11111',
        trade_market: 'HK',
        security_firm: 'FUTUSECURITIES',
        acc_id: '',
        unlock_password: '',
        environment: 'live',
        market_scope: 'both'
      }
    }
  },

  computed: {
    isAlpaca() { return this.form.exchange_id === 'alpaca' },
    isForthright() { return this.form.exchange_id === 'forthright' },
    isTiger() { return this.form.exchange_id === 'tiger' },
    isWebull() { return this.form.exchange_id === 'webull' },
    isFutu() { return this.form.exchange_id === 'futu' },
    isDirectBroker() { return isDirectOpenApiBroker(this.form.exchange_id) || this.isFutu },
    isStockBroker() { return stockBroker(this.form.exchange_id) },
    credentialsStore() {
      return useCredentialsStore()
    },
    exchangeColumns() {
      return EXCHANGE_OPTIONS.map((item) => ({
        text: item.value === 'forthright' ? this.$t('brokerAccounts.forthright.name') : item.label,
        value: item.value
      }))
    },
    selectedExchangeLabel() {
      if (this.isForthright) return this.$t('brokerAccounts.forthright.name')
      return EXCHANGE_OPTIONS.find((item) => item.value === this.form.exchange_id)?.label || ''
    },
    selectedExchangeMeta() {
      return EXCHANGE_BRANDS[this.form.exchange_id] || null
    },
    selectedExchangeDocsUrl() {
      return this.selectedExchangeMeta?.docsUrl || ''
    },
    needsPassphrase() {
      return PASSPHRASE_EXCHANGES.includes(this.form.exchange_id)
    },
    environmentOptions() {
      const live = { value: 'live', label: this.$t('credentials.environment_live') }
      const demo = { value: 'demo', label: this.$t('credentials.environment_demo') }
      const testnet = { value: 'testnet', label: this.$t('credentials.environment_testnet') }
      if (['binance', 'okx', 'bitget', 'bybit'].includes(this.form.exchange_id)) return [live, demo]
      if (this.form.exchange_id === 'gate') return [live, testnet]
      if (this.form.exchange_id === 'tiger') return [{ value: 'paper', label: this.$t('broker_mobile.paper') }, live]
      if (this.form.exchange_id === 'futu') return [{ value: 'demo', label: this.$t('broker_mobile.paper') }, live]
      if (['webull', 'forthright'].includes(this.form.exchange_id)) return [{ value: 'sandbox', label: this.$t('broker_mobile.sandbox') }, live]
      return [live]
    },
    environmentColumns() {
      return this.environmentOptions.map(item => ({ text: item.value === 'forthright' ? this.$t('brokerAccounts.forthright.name') : item.label, value: item.value }))
    },
    environmentLabel() {
      return this.environmentOptions.find(item => item.value === this.form.environment)?.label || ''
    },
    environmentHint() {
      return this.form.environment === 'live'
        ? this.$t('credentials.environment_live_hint')
        : this.$t('credentials.environment_sandbox_hint')
    },
    marketScopeColumns() {
      return [
        { text: this.$t('credentials.market_scope_spot'), value: 'spot' },
        { text: this.$t('credentials.market_scope_swap'), value: 'swap' },
        { text: this.$t('credentials.market_scope_both'), value: 'both' }
      ]
    },
    marketScopeLabel() {
      return this.marketScopeColumns.find(item => item.value === this.form.market_scope)?.text || ''
    },
    egressIpText() {
      const data = this.credentialsStore.egressIp
      if (!data) return this.$t('credentials.egress_loading')
      const parts = [
        data.ipv4 && `IPv4: ${data.ipv4}`,
        data.ipv6 && `IPv6: ${data.ipv6}`
      ].filter(Boolean)
      return parts.join('\n') || data.ip || data.address || this.$t('credentials.egress_loading')
    },
    egressIpRaw() {
      const data = this.credentialsStore.egressIp
      if (!data) return ''
      return [data.ipv4, data.ipv6, data.ip, data.address].filter(Boolean).join('\n')
    },
    tutorialSteps() {
      return [
        this.$t('credentials.tutorial_1'),
        this.$t('credentials.tutorial_2'),
        this.$t('credentials.tutorial_3'),
        this.$t('credentials.tutorial_4'),
        this.$t('credentials.tutorial_5')
      ]
    }
  },

  mounted() {
    this.loadEgressIp()
  },

  beforeUnmount() { this.clearCredentialSecrets() },
  methods: {
    clearCredentialSecrets() {
      for (const key of ['private_key', 'trade_password', 'secret_key', 'api_key', 'app_key', 'app_secret', 'access_token', 'passphrase', 'unlock_password']) {
        if (Object.prototype.hasOwnProperty.call(this.form, key)) this.form[key] = ''
      }
    },
    async loadEgressIp() {
      if (this.isStockBroker) return
      try {
        const response = await credentialsApi.getEgressIp()
        this.credentialsStore.setEgressIp(response.data || null)
      } catch (error) {
        console.error('Load exchange whitelist IP failed:', error)
      }
    },

    async copyIp() {
      const text = this.egressIpRaw
      if (!text) {
        showToast({ message: this.$t('credentials.egress_loading'), type: 'fail' })
        return
      }
      try {
        await navigator.clipboard.writeText(text)
      } catch (error) {
        const textarea = document.createElement('textarea')
        textarea.value = text
        document.body.appendChild(textarea)
        textarea.select()
        try { document.execCommand('copy') } catch {}
        textarea.remove()
      }
      showToast({ message: this.$t('credentials.copied'), type: 'success' })
    },

    onSelectExchange(payload) {
      const selected = payload?.selectedOptions?.[0] || payload?.selectedOption || payload?.[0] || payload
      this.form.exchange_id = selected?.value || ''
      if (this.isForthright) this.form.environment = 'sandbox'
      if (!this.needsPassphrase) {
        this.form.passphrase = ''
      }
      if (!this.environmentOptions.some(item => item.value === this.form.environment)) {
        this.form.environment = this.form.exchange_id === 'tiger' ? 'paper' : this.form.exchange_id === 'webull' ? 'sandbox' : this.form.exchange_id === 'futu' ? 'demo' : 'live'
      }
      this.showExchangePicker = false
    },
    onSelectEnvironment(payload) {
      const selected = payload?.selectedOptions?.[0]
      if (selected) this.form.environment = selected.value
      this.showEnvironmentPicker = false
    },
    onSelectMarketScope(payload) {
      const selected = payload?.selectedOptions?.[0]
      if (selected) this.form.market_scope = selected.value
      this.showMarketScopePicker = false
    },

    openDocs() {
      if (this.selectedExchangeDocsUrl) {
        openExternal(this.selectedExchangeDocsUrl)
      }
    },

    isStockExchange(value) {
      return stockBroker(value)
    },

    validate() {
      if (!this.form.name.trim()) {
        showToast({ message: this.$t('credentials.name_required'), type: 'fail' })
        return false
      }
      if (!this.form.exchange_id) {
        showToast({ message: this.$t('credentials.exchange_required'), type: 'fail' })
        return false
      }
      if (this.isForthright && (!this.form.app_id.trim() || !this.form.private_key.trim() || !this.form.trade_password)) {
        showToast({ message: this.$t('broker_mobile.credentialsRequired'), type: 'fail' })
        return false
      }
      if (this.isTiger && (!this.form.tiger_id.trim() || !this.form.account_id.trim() || !this.form.private_key.trim())) {
        showToast({ message: this.$t('broker_mobile.credentialsRequired'), type: 'fail' })
        return false
      }
      if (this.isTiger && !/BEGIN[\s\S]+PRIVATE KEY[\s\S]+END/.test(this.form.private_key.trim())) {
        showToast({ message: this.$t('broker_mobile.invalidPrivateKey'), type: 'fail' })
        return false
      }
      if (this.isWebull && (!this.form.app_key.trim() || !this.form.app_secret.trim())) {
        showToast({ message: this.$t('broker_mobile.credentialsRequired'), type: 'fail' })
        return false
      }
      if (this.isFutu && (!String(this.form.futu_host || '').trim() || !Number(this.form.futu_port))) {
        showToast({ message: this.$t('broker_mobile.credentialsRequired'), type: 'fail' })
        return false
      }
      if (!this.isDirectBroker && (!this.form.api_key.trim() || !this.form.secret_key.trim())) {
        showToast({ message: this.$t('credentials.keys_required'), type: 'fail' })
        return false
      }
      if (!this.isDirectBroker && this.needsPassphrase && !this.form.passphrase.trim()) {
        showToast({ message: this.$t('credentials.passphrase_required'), type: 'fail' })
        return false
      }
      return true
    },

    credentialPayload() {
      if (this.isForthright) return { name: this.form.name.trim(), appId: this.form.app_id.trim(), privateKey: this.form.private_key.trim(), tradePassword: this.form.trade_password, currency: this.form.currency, environment: this.form.environment }
      if (this.isTiger) return {
        name: this.form.name.trim(),
        tigerId: this.form.tiger_id.trim(),
        accountId: this.form.account_id.trim(),
        privateKey: this.form.private_key.trim(),
        license: this.form.license.trim(),
        environment: this.form.environment
      }
      if (this.isWebull) return {
        name: this.form.name.trim(),
        appKey: this.form.app_key.trim(),
        appSecret: this.form.app_secret.trim(),
        accessToken: this.form.access_token.trim(),
        accountId: this.form.account_id.trim(),
        environment: this.form.environment
      }
      if (this.isFutu) {
        const accId = String(this.form.acc_id || '').trim()
        return {
          name: this.form.name.trim(),
          host: this.form.futu_host.trim(),
          port: Number(this.form.futu_port) || 11111,
          trade_env: this.form.environment === 'live' ? 'live' : 'demo',
          trade_market: this.form.trade_market || 'HK',
          security_firm: this.form.security_firm.trim() || 'FUTUSECURITIES',
          acc_id: accId ? Number(accId) : 0,
          unlock_password: this.form.unlock_password
        }
      }
      if (this.isAlpaca) return { name: this.form.name.trim(), exchange_id: 'alpaca', api_key: this.form.api_key.trim(), secret_key: this.form.secret_key.trim() }
      return {
        name: this.form.name.trim(),
        exchange_id: this.form.exchange_id,
        api_key: this.form.api_key.trim(),
        secret_key: this.form.secret_key.trim(),
        passphrase: this.needsPassphrase ? this.form.passphrase.trim() : '',
        environment: this.form.environment,
        market_scope: this.form.market_scope,
        enable_demo_trading: this.form.environment !== 'live'
      }
    },

    async connectBroker() {
      const result = await brokerApi.connect(this.form.exchange_id, this.credentialPayload())
      if (this.isForthright) {
        const message = bindingText(result.data, this.$t.bind(this))
        if (message) await showDialog({ title: this.$t('brokerAccounts.forthright.restrictions'), message })
      }
    },

    async testConnection() {
      if (!this.validate()) return
      this.testing = true
      try {
        if (this.isDirectBroker) await this.connectBroker()
        else await credentialsApi.test(this.credentialPayload())
        showToast({ message: this.$t(this.isDirectBroker ? 'broker_mobile.connectSuccess' : 'credentials.test_success'), type: 'success' })
      } catch (error) {
        const message = error?.response?.data?.msg || error?.message || this.$t('credentials.test_failed')
        showToast({ message, type: 'fail' })
      } finally {
        this.testing = false
      }
    },

    async submit() {
      if (!this.validate()) return
      this.saving = true
      try {
        if (this.isDirectBroker) await this.connectBroker()
        else await credentialsApi.create(this.credentialPayload())
        showToast({ message: this.$t(this.isDirectBroker ? 'broker_mobile.connectSuccess' : 'credentials.saved'), type: 'success' })
        this.clearCredentialSecrets()
        this.$router.replace('/profile/credentials')
      } catch (error) {
        showToast({ message: this.$t('api_errors.request_failed'), type: 'fail' })
      } finally {
        this.saving = false
      }
    }
  }
}
</script>

<style scoped>
.gateway-choice { padding: 12px 16px; }
.gateway-choice > span { display: block; font-size: 14px; margin-bottom: 10px; }
.gateway-choice small { display: block; margin-top: 8px; color: var(--text-secondary); overflow-wrap: anywhere; }
.gateway-segment { display: flex; padding: 4px; gap: 4px; border: 1px solid var(--border); border-radius: 10px; }
.gateway-segment button { flex: 1; min-height: 40px; border: 0; border-radius: 7px; background: transparent; color: var(--text-secondary); }
.gateway-segment button.active { background: var(--bg-elevated); color: var(--primary); box-shadow: 0 1px 4px #00000012; }
.credential-form-page {
  min-height: 100vh;
  padding-bottom: calc(28px + var(--safe-area-bottom, 0px));
  background: transparent;
}

.credential-form-page :deep(.van-nav-bar) { background: transparent; }
.credential-form-page :deep(.van-nav-bar__title),
.credential-form-page :deep(.van-nav-bar__arrow),
.credential-form-page :deep(.van-nav-bar .van-icon) { color: var(--text); }

.form-card,
.egress-card {
  margin: 12px var(--page-gutter);
  padding: 18px 16px;
  border-radius: var(--radius-lg);
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-card);
}

.form-actions {
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.3fr);
  gap: 10px;
  margin: 14px var(--page-gutter) 0;
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--bg-elevated);
  box-shadow: var(--shadow-card);
}

.section-title {
  font-size: 15px;
  font-weight: 800;
  color: var(--text);
}

.section-heading {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  margin-bottom: 12px;
}

.section-heading > div:last-child {
  flex: 1;
  min-width: 0;
}

.section-heading p {
  margin: 3px 0 0;
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.45;
}

.section-icon {
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  color: #fff;
  font-size: 17px;
}

.section-icon.blue { background: var(--c-blue); }
.section-icon.amber { background: var(--c-amber); color: #0a0a0d; }
.section-icon.violet { background: var(--c-violet); }

.egress-card {
  border-color: color-mix(in srgb, var(--c-amber) 30%, var(--border));
  background: var(--bg-elevated);
}

.ip-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
}

.ip-box {
  flex: 1;
  min-width: 0;
  padding: 11px 12px;
  border-radius: 12px;
  background: var(--surface-deep);
  border: 1px solid var(--border);
  color: var(--accent-ink);
  font: 700 12px/1.55 'SFMono-Regular', Consolas, monospace;
  word-break: break-all;
  white-space: pre-line;
}

.copy-ip-button {
  width: 68px;
  flex: 0 0 68px;
  border: 1px solid color-mix(in srgb, var(--c-amber) 44%, var(--border));
  border-radius: 12px;
  background: color-mix(in srgb, var(--c-amber) 12%, var(--surface-raised));
  color: var(--c-amber);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 800;
}

.copy-ip-button .van-icon { font-size: 17px; }
.copy-ip-button:disabled { opacity: 0.45; }

.tutorial-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 10px;
  padding: 9px 2px 2px;
  border: 0;
  background: transparent;
  color: var(--text-2);
  font-size: 12px;
  font-weight: 700;
  text-align: left;
}

.tutorial-toggle > span { flex: 1; }
.tutorial-toggle .van-icon:first-child { color: var(--c-amber); }

.tutorial {
  margin-top: 10px;
  padding: 12px;
  border-radius: 12px;
  background: var(--surface-raised);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.tutorial-step {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.5;
}

.step-num {
  width: 21px;
  height: 21px;
  flex: 0 0 21px;
  display: grid;
  place-items: center;
  border-radius: 7px;
  background: var(--c-amber);
  color: #0a0a0d;
  font-size: 10px;
  font-weight: 900;
}

.step-text { flex: 1; }

.form-actions :deep(.van-button) {
  height: 48px;
  margin: 0;
  border-radius: 14px;
  font-weight: 800;
  font-size: 13px;
}

.form-actions :deep(.van-button__content),
.form-actions :deep(.van-button__text) {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.test-button {
  border-color: color-mix(in srgb, var(--accent) 42%, var(--border)) !important;
  background: var(--surface-raised) !important;
  color: var(--text) !important;
}

.save-button {
  border: 0 !important;
  background: var(--action-color) !important;
  color: var(--text-on-action) !important;
  box-shadow: none;
}

.api-doc-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 4px 0 10px;
  padding: 12px;
  border: 1px solid color-mix(in srgb, var(--accent) 24%, var(--border));
  border-radius: 14px;
  background: color-mix(in srgb, var(--accent) 8%, var(--bg-elevated));
}

.api-doc-copy {
  flex: 1;
  min-width: 0;
}

.api-doc-title {
  display: block;
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
}

.api-doc-copy p {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.45;
  color: var(--text-2);
}

.api-doc-action {
  flex: 0 0 auto;
  border: none;
  border-radius: 999px;
  padding: 8px 11px;
  font-size: 12px;
  font-weight: 800;
  color: var(--text-on-action);
  background: var(--action-color);
}

.switch-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 14px 0 16px;
  color: var(--text);
}
.switch-row > div:first-child { flex: 1; min-width: 0; }
.switch-title {
  display: block;
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
}
.switch-desc {
  margin-top: 3px;
  font-size: 12px;
  color: var(--text-2);
  line-height: 1.5;
}
.field-hint {
  padding: 0 0 12px;
  color: var(--text-3);
  font-size: 12px;
  line-height: 1.5;
}

.credential-form-page :deep(.van-cell) {
  background: transparent;
  padding-left: 0;
  padding-right: 0;
}

.credential-form-page :deep(.van-cell__title),
.credential-form-page :deep(.van-cell__value),
.credential-form-page :deep(.van-cell__right-icon),
.credential-form-page :deep(.van-field__label),
.credential-form-page :deep(.van-field__control) {
  color: var(--text);
}

.exchange-option{display:flex;align-items:center;justify-content:center;gap:10px}
</style>

<style scoped>
.form-card,.egress-card{border-radius:12px;box-shadow:none;padding:16px}.section-icon.blue,.section-icon.violet,.section-icon.amber{background:var(--surface-raised);color:var(--text-2);border:1px solid var(--border)}.section-heading p{font-weight:400;font-size:12px}.section-title{font-weight:650}.egress-card{border-color:var(--border)}.credential-form-page :deep(.van-field__label){width:100%;white-space:nowrap;margin:0 0 7px;font-size:13px}.credential-form-page :deep(.van-field__body){padding:0 12px;min-height:44px;background:var(--surface-deep);border:1px solid var(--border);border-radius:8px}.credential-form-page :deep(.van-field:after){display:none}.form-actions{border:0;padding:0;box-shadow:none;background:transparent;gap:10px;grid-template-columns:1fr 1.35fr}.form-actions :deep(.van-button){border-radius:9px;font-weight:600;box-shadow:none}.api-doc-card{padding:10px;border-color:var(--border);background:var(--surface-raised);border-radius:8px}.api-doc-action{border-radius:7px;background:none;color: var(--accent-ink);padding:8px 4px}.api-doc-copy p{font-size:11px}.copy-ip-button{flex-direction:row;width:72px;flex-basis:72px;background:var(--surface-raised);border-color:var(--border);color:var(--text-2)}.ip-box{color:var(--text);font-weight:500}.provider-picker{padding:20px 18px calc(20px + var(--safe-area-bottom))}.provider-picker h3{font-size:17px;margin:0 0 12px}.provider-picker button{width:100%;display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 0;border:0;border-bottom:1px solid var(--border);background:none;color:var(--text);font-size:15px;text-align:left}.provider-picker button>span:not(.exchange-logo){flex:1}.provider-picker small{color:var(--text-3);font-size:11px}
</style>

<style scoped>.selected-provider{display:inline-flex;align-items:center;justify-content:flex-end;gap:7px}</style>
