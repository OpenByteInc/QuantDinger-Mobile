<template>
  <div class="page running-create-page">
    <van-nav-bar fixed placeholder safe-area-inset-top :title="pageTitle" left-arrow @click-left="$router.back()" />

    <van-tabs v-if="!isEditMode" v-model:active="runType">
      <van-tab name="classic" :title="$t('runTools.classic')" />
      <van-tab name="ai" :title="$t('runTools.ai')" />
    </van-tabs>
    <InvestmentForm v-if="!isEditMode && runType === 'ai'" @saved="$router.replace('/trading')" />
    <template v-else>
    <section v-if="!isEditMode" :class="['source-card', 'source-selector', { empty: !sourceId }]">
      <template v-if="sourceId">
        <div :class="['source-icon', isPortfolioSource(source) ? 'portfolio' : 'script']"><van-icon :name="isPortfolioSource(source) ? 'cluster-o' : 'description'" /></div>
        <div class="source-copy">
          <div class="source-label">{{ $t('script_strategy.source_label') }}</div>
          <div class="source-title">{{ sourceName }}</div>
          <p>{{ sourceDescription }}</p>
        </div>
        <button type="button" class="source-change-action" @click="showSourcePicker = true">
          {{ $t('script_strategy.source_change_action') }}
          <van-icon name="arrow" />
        </button>
      </template>
      <template v-else>
        <div class="source-empty-index">01</div>
        <div class="source-empty-copy">
          <div class="source-label">{{ $t('script_strategy.source_label') }}</div>
          <div class="source-title">{{ $t('script_strategy.source_empty_title') }}</div>
          <p>{{ sourceDescription }}</p>
        </div>
        <button type="button" class="source-primary-action" @click="showSourcePicker = true">
          <span><van-icon name="description" />{{ $t('script_strategy.source_choose_action') }}</span>
          <van-icon name="arrow" />
        </button>
        <button v-if="marketplaceEnabled" type="button" class="source-market-action" @click="goToStrategyMarket">
          {{ $t('trading.create_market_cta') }}
          <van-icon name="arrow" />
        </button>
      </template>
    </section>
    <div v-else class="source-card">
      <div :class="['source-icon', isPortfolioSource(source) ? 'portfolio' : 'script']"><van-icon :name="isPortfolioSource(source) ? 'cluster-o' : 'description'" /></div>
      <div class="source-copy">
        <div class="source-label">{{ $t('bot_create.edit_banner') }}</div>
        <div class="source-title">{{ sourceName }}</div>
        <p>{{ sourceDescription }}</p>
      </div>
    </div>

    <van-loading v-if="loading" class="loading" vertical>{{ $t('common.loading') }}</van-loading>

    <template v-else>
      <div v-if="sourceChanged" class="warning-card source-change"><p>{{ sourceChangeDescription }}</p><van-checkbox v-model="sourceChangeAccepted">{{ $t('audit.acceptSourceChange') }}</van-checkbox></div>
      <div v-if="requiresBacktest" class="warning-card backtest-required-card">
        <van-icon name="shield-o" />
        <span>{{ $t('market.adaptation_backtest_required') }}</span>
      </div>
      <div v-if="sourceId && contractError" class="warning-card">
        <van-icon name="warning-o" />
        <span>{{ $t('script_strategy.contract_error') }}</span>
      </div>

      <div v-if="sourceId && !contractError" class="contract-card">
        <div><span>{{ $t('script_strategy.market') }}</span><strong>{{ marketCategory }}</strong></div>
        <div><span>{{ $t('script_strategy.frequency') }}</span><strong>{{ manifestFrequency }}</strong></div>
        <div><span>{{ $t('script_strategy.strategy_type') }}</span><strong>{{ strategyTypeLabel }}</strong></div>
      </div>

      <section v-if="canEditSourceRuntime" class="runtime-source-card">
        <header>
          <div><strong>{{ $t('script_strategy.runtime_target_title') }}</strong><small>{{ $t('script_strategy.runtime_target_hint') }}</small></div>
          <van-icon name="exchange" />
        </header>
        <button type="button" class="runtime-symbol" @click="showRuntimeSymbolPicker = true">
          <span><small>{{ $t('script_strategy.runtime_symbol') }}</small><strong>{{ runtimeDraft.symbol || '—' }}</strong><em>{{ runtimeMarketLabel }}</em></span>
          <van-icon name="arrow" />
        </button>
        <div v-if="runtimeContract.hasProduct && runtimeDraft.market_category === 'Crypto'" class="runtime-options">
          <span>{{ $t('script_strategy.runtime_product') }}</span>
          <div><button v-for="type in ['spot', 'swap']" :key="type" type="button" :class="{ active: runtimeDraft.market_type === type }" @click="setRuntimeField('market_type', type)">{{ $t(type === 'spot' ? 'chart_trade.spot' : 'chart_trade.swap') }}</button></div>
        </div>
        <div v-if="runtimeContract.hasTimeframe" class="runtime-timeframes">
          <span>{{ $t('script_strategy.runtime_timeframe') }}</span>
          <div><button v-for="timeframe in runtimeTimeframes" :key="timeframe" type="button" :class="{ active: runtimeDraft.timeframe === timeframe }" @click="setRuntimeField('timeframe', timeframe)">{{ timeframe }}</button></div>
        </div>
      </section>

      <div v-if="hasTriggerContract" class="trigger-card">
        <div class="trigger-card-icon"><van-icon name="fire-o" /></div>
        <div>
          <strong>{{ triggerModeTitle }}</strong>
          <p>{{ triggerModeHint }}</p>
          <span>{{ $t('script_strategy.trigger_risk_realtime') }}</span>
          <span>{{ $t('script_strategy.trigger_fill_reconciled') }}</span>
        </div>
      </div>

      <div v-if="hasEquityRisk" class="risk-summary-card">
        <div class="risk-summary-title">
          <van-icon name="shield-o" />
          <span>{{ $t('script_strategy.equity_risk_title') }}</span>
          <em>{{ $t('script_strategy.system_preset') }}</em>
        </div>
        <div class="risk-summary-grid">
          <div>
            <span>{{ $t('script_strategy.equity_take_profit') }}</span>
            <strong>{{ formatRiskPercent(equityRisk.takeProfitPct) }}</strong>
          </div>
          <div>
            <span>{{ $t('script_strategy.equity_stop_loss') }}</span>
            <strong>{{ formatRiskPercent(equityRisk.stopLossPct) }}</strong>
          </div>
          <div class="risk-summary-wide">
            <span>{{ $t('script_strategy.equity_trailing') }}</span>
            <strong v-if="equityRisk.trailingEnabled">
              {{ $t('script_strategy.equity_trailing_value', {
                activation: formatRiskPercent(equityRisk.trailingActivationPct),
                callback: formatRiskPercent(equityRisk.trailingCallbackPct)
              }) }}
            </strong>
            <strong v-else>{{ $t('profile.disabled') }}</strong>
          </div>
        </div>
        <p>{{ $t('script_strategy.equity_risk_hint') }}</p>
      </div>

      <template v-if="sourceId && !contractError">
      <div class="section parameter-risk-section">
        <div class="section-heading">
          <span class="section-index">1</span>
          <div><strong>{{ $t('script_strategy.parameters') }}</strong><small>{{ $t('script_strategy.parameters_hint') }}</small></div>
        </div>
        <van-cell-group v-if="parameterDefinitions.length" inset>
          <template v-for="parameter in parameterDefinitions" :key="parameter.name">
            <van-cell v-if="parameter.type === 'boolean'" :title="parameterLabel(parameter)">
              <template #right-icon>
                <van-switch v-model="params[parameter.name]" size="22" :disabled="isParameterDisabled(parameter)" />
              </template>
            </van-cell>
            <van-field
              v-else-if="isNumericParameter(parameter)"
              :model-value="parameterInputValue(parameter)"
              type="number"
              :label="parameterLabel(parameter)"
              :placeholder="parameterDescription(parameter)"
              :min="parameterInputLimit(parameter, 'min')"
              :max="parameterInputLimit(parameter, 'max')"
              :step="parameterInputStep(parameter)"
              @update:model-value="setNumericParameter(parameter, $event)"
            >
              <template v-if="isPercentParameter(parameter)" #right-icon>%</template>
            </van-field>
            <div v-else-if="parameterOptions(parameter).length" class="parameter-choice">
              <strong>{{ parameterLabel(parameter) }}</strong>
              <van-radio-group v-model="params[parameter.name]" direction="horizontal">
                <van-radio v-for="option in parameterOptions(parameter)" :key="String(option.value)" :name="option.value">
                  {{ parameterOptionLabel(parameter, option) }}
                </van-radio>
              </van-radio-group>
              <small v-if="parameterDescription(parameter)">{{ parameterDescription(parameter) }}</small>
            </div>
            <van-field
              v-else
              v-model="params[parameter.name]"
              :label="parameterLabel(parameter)"
              :placeholder="parameterDescription(parameter)"
            />
          </template>
        </van-cell-group>
        <div v-if="canEditSourceDefinition && sourceDefinitionDirty" class="parameter-source-sync">
          <span>
            <van-icon name="info-o" />
            <span><strong>{{ $t('script_strategy.source_changes_pending') }}</strong><small>{{ $t('script_strategy.source_changes_hint') }}</small></span>
          </span>
          <button type="button" :disabled="savingSourceDefinition" @click="applySourceDefinitionChanges">
            <van-loading v-if="savingSourceDefinition" size="14" />
            <template v-else>{{ $t('script_strategy.apply_source_changes') }}</template>
          </button>
        </div>
        <div class="deployment-risk-config">
          <div class="deployment-risk-head">
            <div>
              <strong>{{ $t('script_strategy.deployment_equity_risk_title') }}</strong>
              <small>{{ $t('script_strategy.deployment_equity_risk_hint') }}</small>
            </div>
            <span>{{ $t('script_strategy.deployment_risk_action') }}</span>
          </div>
          <div :class="['deployment-risk-row', { active: form.equityStopLossEnabled }]">
            <van-switch v-model="form.equityStopLossEnabled" size="20" />
            <div class="deployment-risk-copy">
              <strong>{{ $t('script_strategy.equity_stop_loss') }}</strong>
              <small>{{ form.equityStopLossEnabled
                ? $t('script_strategy.equity_trigger_value', { value: formattedStopEquity, currency: riskCurrencyLabel })
                : $t('script_strategy.equity_stop_loss_hint') }}</small>
            </div>
            <van-field
              :model-value="equityStopLossPercent"
              type="number"
              min="1"
              max="100"
              step="1"
              :disabled="!form.equityStopLossEnabled"
              input-align="right"
              @update:model-value="setEquityRiskPercent('equityStopLossPct', $event)"
            >
              <template #right-icon>%</template>
            </van-field>
          </div>
          <div :class="['deployment-risk-row', { active: form.equityTakeProfitEnabled }]">
            <van-switch v-model="form.equityTakeProfitEnabled" size="20" />
            <div class="deployment-risk-copy">
              <strong>{{ $t('script_strategy.equity_take_profit') }}</strong>
              <small>{{ form.equityTakeProfitEnabled
                ? $t('script_strategy.equity_trigger_value', { value: formattedTakeProfitEquity, currency: riskCurrencyLabel })
                : $t('script_strategy.equity_take_profit_hint') }}</small>
            </div>
            <van-field
              :model-value="equityTakeProfitPercent"
              type="number"
              min="1"
              max="1000"
              step="1"
              :disabled="!form.equityTakeProfitEnabled"
              input-align="right"
              @update:model-value="setEquityRiskPercent('equityTakeProfitPct', $event)"
            >
              <template #right-icon>%</template>
            </van-field>
          </div>
        </div>
      </div>

      <div class="section">
        <div class="section-heading">
          <span class="section-index">2</span>
          <div><strong>{{ $t('bot_create.base_config') }}</strong><small>{{ $t('script_strategy.runtime_hint') }}</small></div>
        </div>
        <van-cell-group inset>
          <van-field
            v-model="form.name"
            class="deployment-name-field"
            :label="$t('bot_create.bot_name')"
            :placeholder="$t('bot_create.bot_name_placeholder')"
          />
          <van-field
            v-model.number="form.initialCapital"
            type="number"
            :label="capitalLabel"
            :placeholder="$t('script_strategy.capital_placeholder')"
          />
          <div class="field-hint capital-hint">
            {{ capitalHint }}
          </div>
        </van-cell-group>
      </div>

      <div class="section">
        <div class="section-heading">
          <span class="section-index">3</span>
          <div><strong>{{ $t('indicator_bot.execution_mode') }}</strong><small>{{ executionModeHint }}</small></div>
        </div>
        <div class="execution-mode-grid">
          <button type="button" :class="{ active: form.executionMode === 'live', disabled: !supportsLive }" :disabled="!supportsLive" @click="form.executionMode = 'live'">
            <van-icon name="fire-o" />
            <span><strong>{{ $t('indicator_bot.execution_mode_live') }}</strong><small>{{ $t('script_strategy.execution_live_hint') }}</small></span>
            <van-icon v-if="form.executionMode === 'live'" name="success" />
          </button>
          <button type="button" :class="{ active: form.executionMode === 'signal' }" @click="form.executionMode = 'signal'">
            <van-icon name="bell" />
            <span><strong>{{ $t('indicator_bot.execution_mode_signal') }}</strong><small>{{ $t('script_strategy.execution_signal_hint') }}</small></span>
            <van-icon v-if="form.executionMode === 'signal'" name="success" />
          </button>
        </div>

        <div v-if="form.executionMode === 'live'" class="live-config">
          <div :class="['account-config-card', { missing: !form.credentialId }]">
            <div class="account-config-head">
              <span class="account-config-icon"><van-icon name="exchange" /></span>
              <div>
                <strong>{{ $t('bot_create.exchange_account') }}</strong>
                <small>{{ $t('script_strategy.exchange_account_hint') }}</small>
              </div>
              <em>{{ $t('script_strategy.required') }}</em>
            </div>
            <button v-if="credentials.length" type="button" class="account-config-action" @click="openCredentialPicker">
              <span>
                <small>{{ form.credentialId ? $t('script_strategy.exchange_account_selected') : $t('script_strategy.exchange_account_select') }}</small>
                <strong>{{ credentialLabel }}</strong>
              </span>
              <van-icon name="arrow" />
            </button>
            <button v-else type="button" class="account-config-action account-config-action--bind" @click="goToCredentialBinding">
              <span>
                <small>{{ $t('script_strategy.no_compatible_credential') }}</small>
                <strong>{{ $t('script_strategy.bind_exchange_account') }}</strong>
              </span>
              <van-icon name="arrow" />
            </button>
          </div>
          <div v-if="supportsLeverage" class="leverage-config">
            <div><strong>{{ $t('script_strategy.leverage_title') }}</strong><small>{{ $t('script_strategy.leverage_auto_hint', { value: maxLeverage }) }}</small></div>
            <van-stepper v-model="form.leverage" integer :min="1" :max="maxLeverage" />
          </div>
          <div v-else class="field-hint">{{ $t('script_strategy.leverage_unavailable') }}</div>
          <div v-if="requiresDirectionMode" class="direction-config">
            <div class="direction-config-head">
              <strong>{{ $t('script_strategy.direction_mode') }}</strong>
              <span v-if="manifestDirectionMode" class="direction-mode-badge">
                {{ directionModeLabel(manifestDirectionMode) }}
              </span>
              <span v-else class="required-badge">{{ $t('script_strategy.required') }}</span>
            </div>
            <template v-if="manifestDirectionMode">
              <p>{{ $t('script_strategy.direction_detected_hint') }}</p>
            </template>
            <template v-else>
              <van-radio-group v-model="form.directionMode" class="direction-mode-grid">
                <van-radio name="long_only">{{ $t('script_strategy.direction_long_only') }}</van-radio>
                <van-radio name="short_only">{{ $t('script_strategy.direction_short_only') }}</van-radio>
                <van-radio name="one_way">{{ $t('script_strategy.direction_one_way') }}</van-radio>
                <van-radio name="both">{{ $t('script_strategy.direction_both') }}</van-radio>
                <van-radio name="neutral">{{ $t('script_strategy.direction_neutral') }}</van-radio>
              </van-radio-group>
              <p>{{ $t('script_strategy.direction_legacy_hint') }}</p>
            </template>
            <div v-if="requiresHedgeAccount" class="hedge-mode-warning">
              <van-icon name="warning-o" />
              <span>{{ hedgeModeHint }}</span>
            </div>
          </div>
          <div class="ai-filter-card" :class="{ disabled: !supportsAiDecisionFilter }">
            <van-icon name="shield-o" />
            <span><strong>{{ $t('script_strategy.ai_filter_title') }}</strong><small>{{ aiDecisionFilterHint }}</small></span>
            <van-switch v-model="form.aiDecisionFilter" size="22" :disabled="!supportsAiDecisionFilter" />
          </div>
        </div>

        <div class="notification-config">
            <div class="notification-config-head">
              <div>
                <strong>{{ $t('script_strategy.notification_channels') }}</strong>
                <span>{{ $t('script_strategy.required') }}</span>
              </div>
              <button type="button" @click="openNotificationSettings">
                {{ $t('script_strategy.manage_notification_channels') }}
                <van-icon name="arrow" />
              </button>
            </div>
            <p>{{ $t('script_strategy.notification_channels_hint') }}</p>
            <van-checkbox-group v-model="notificationChannels" class="notification-channel-grid">
              <van-checkbox
                v-for="channel in notificationChannelOptions"
                :key="channel.value"
                :name="channel.value"
                :disabled="!channel.available"
                :class="{ 'notification-channel--selected': notificationChannels.includes(channel.value) }"
                shape="square"
              >
                <div class="notification-channel-option">
                  <van-icon :name="channel.icon" :class="['notification-channel-icon', channel.value]" />
                  <div>
                    <strong>{{ channel.label }}</strong>
                    <small>{{ channel.available ? $t('script_strategy.channel_ready') : $t('script_strategy.channel_not_configured') }}</small>
                  </div>
                </div>
              </van-checkbox>
            </van-checkbox-group>
            <div v-if="!activeNotificationChannels.length" class="notification-channel-error">
              <van-icon name="warning-o" />
              {{ $t('script_strategy.notification_channel_required') }}
            </div>
          </div>

        <label v-if="form.executionMode === 'live'" class="live-disclaimer" :class="{ accepted: form.disclaimer }">
          <van-icon name="shield-o" />
          <span><strong>{{ $t('script_strategy.live_disclaimer_title') }}</strong><small>{{ $t('script_strategy.live_disclaimer_content') }}</small></span>
          <van-checkbox v-model="form.disclaimer" shape="square">{{ $t('script_strategy.live_disclaimer_agree') }}</van-checkbox>
        </label>
      </div>

      <div class="submit-wrap">
        <van-button
          type="primary"
          block
          round
          :disabled="!formValid"
          :loading="submitting"
          @click="submit"
        >{{ isEditMode ? $t('bot_create.update') : $t('bot_create.submit') }}</van-button>
      </div>
      </template>
    </template>

    <van-popup v-model:show="showCredentialPicker" position="bottom" round teleport="body" class="credential-picker-popup">
      <header><strong>{{ $t('bot_create.exchange_account') }}</strong><button type="button" :aria-label="$t('common.close')" @click="showCredentialPicker = false"><van-icon name="cross" /></button></header>
      <button v-for="account in credentialColumns" :key="account.value" type="button" class="credential-picker-option" :aria-pressed="String(account.value) === String(form.credentialId)" @click="onCredentialSelect({ selectedOptions: [account] })">
        <van-icon name="exchange" /><span>{{ account.text }}</span><van-icon v-if="String(account.value) === String(form.credentialId)" name="success" />
      </button>
    </van-popup>

    <van-popup v-model:show="showSourcePicker" position="bottom" round class="source-picker-popup">
      <div class="source-picker-head">
        <div>
          <strong>{{ $t('trading.create_choice_script_title') }}</strong>
          <small>{{ $t('trading.create_source_count', { count: sources.length }) }}</small>
        </div>
        <button type="button" :aria-label="$t('common.close')" @click="showSourcePicker = false">
          <van-icon name="cross" />
        </button>
      </div>
      <van-search
        v-model="sourceSearchText"
        shape="round"
        :placeholder="$t('trading.create_source_search')"
      />
      <div class="source-picker-filters" role="tablist" :aria-label="$t('trading.create_source_filter')">
        <button
          v-for="filter in sourceFilters"
          :key="filter.value"
          type="button"
          role="tab"
          :aria-selected="sourceType === filter.value"
          :class="{ active: sourceType === filter.value }"
          @click="sourceType = filter.value"
        >{{ filter.label }}</button>
      </div>
      <van-loading v-if="loadingSources" class="source-picker-loading" vertical>{{ $t('common.loading') }}</van-loading>
      <div v-else-if="filteredSources.length" class="source-picker-list" @scroll.passive="onSourceListScroll">
        <button
          v-for="item in visibleSources"
          :key="item.id"
          type="button"
          :class="['source-picker-item', { active: Number(item.id) === Number(sourceId) }]"
          @click="selectSource(item)"
        >
          <span :class="['source-picker-icon', isPortfolioSource(item) ? 'portfolio' : 'script']">
            <van-icon :name="isPortfolioSource(item) ? 'cluster-o' : 'description'" />
          </span>
          <span class="source-picker-copy">
            <span class="source-picker-title">
              <strong>{{ sourceItemName(item) }}</strong>
            </span>
            <span class="source-picker-meta">
              <small v-if="isRecentSource(item)">{{ $t('trading.recently_used') }}</small>
              <small>{{ sourceItemTypeLabel(item) }}</small>
            </span>
            <span>{{ sourceItemDescription(item) }}</span>
          </span>
          <van-icon :name="Number(item.id) === Number(sourceId) ? 'success' : 'arrow'" class="source-picker-state" />
        </button>
        <div v-if="visibleSources.length < filteredSources.length" class="source-picker-more" aria-hidden="true">
          <span></span><span></span><span></span>
        </div>
      </div>
      <van-empty v-else :description="sourcePickerEmptyDescription">
        <van-button v-if="marketplaceEnabled" round type="primary" size="small" @click="goToStrategyMarket">
          {{ $t('trading.create_market_cta') }}
        </van-button>
      </van-empty>
    </van-popup>
    <SymbolPicker
      v-model:show="showRuntimeSymbolPicker"
      :title="$t('script_strategy.runtime_symbol_picker')"
      :auto-add="false"
      :default-market="runtimeDraft.market_category || 'Crypto'"
      :search-market="runtimeDraft.market_category || 'Crypto'"
      :exchange-id="runtimeDraft.exchange_id || ''"
      :market-type="runtimeDraft.market_type || ''"
      :selected-symbol="runtimeDraft.symbol || ''"
      @pick="selectRuntimeSymbol"
    />
    </template>
  </div>
</template>

<script>
import { parseFlag, savedLeverage } from '@/utils/flags'
import InvestmentForm from '@/components/run-tools/InvestmentForm.vue'
import { defineComponent } from 'vue'
import { contractChanged } from '@/utils/strategyDisplay'
import { strategySaveError } from '@/utils/strategySaveError'
import SymbolPicker from '@/components/SymbolPicker.vue'
import { showToast } from 'vant'
import { credentialsApi, marketApi, scriptSourceApi, strategyApi, userApi } from '@/api'
import { useCredentialsStore } from '@/stores'
import { ASSET_TYPES } from '@/utils/marketRoutes'
import {
  applyStrategyRuntimeConfigToCode,
  buildScriptCodeWithParamValues,
  extractScriptParamsFromCode,
  extractStrategyRuntimeContractFromCode,
  sanitizeRuntimeConfigForSource
} from '@/utils/strategyRuntimeSource'

const LIVE_CRYPTO_EXCHANGES = new Set(['binance', 'okx', 'bitget', 'bybit', 'gate', 'htx'])
const PLATFORM_MAX_LEVERAGE = 100
const DEFAULT_NOTIFICATION_CHANNELS = ['browser', 'email']
const SUPPORTED_NOTIFICATION_CHANNELS = new Set(['browser', 'email', 'telegram', 'phone', 'discord', 'webhook'])
const DIRECTION_MODES = new Set(['long_only', 'short_only', 'one_way', 'both', 'neutral'])
const AI_FILTER_UNSUPPORTED_AUTOMATIONS = new Set(['grid', 'dca', 'martingale', 'layered_martingale'])
const DIRECTION_MODE_ALIASES = {
  long: 'long_only',
  longonly: 'long_only',
  short: 'short_only',
  shortonly: 'short_only',
  net: 'one_way',
  oneway: 'one_way',
  net_position: 'one_way',
  single_position: 'one_way',
  dual: 'both',
  hedged: 'both',
  bidirectional: 'both',
  two_way: 'both'
}

const normalizeAutomationType = (value) => String(value || '').trim().toLowerCase().replace(/-/g, '_')

const sourceUsesUnsupportedAutomation = (source = {}, manifest = {}) => {
  const sourceMetadata = source.metadata && typeof source.metadata === 'object' ? source.metadata : {}
  const manifestMetadata = manifest.metadata && typeof manifest.metadata === 'object' ? manifest.metadata : {}
  const candidates = [
    manifest.bot_type,
    manifest.executor_type,
    manifestMetadata.bot_type,
    manifestMetadata.executor_type,
    manifestMetadata.strategy_family,
    source.bot_type,
    source.executor_type,
    sourceMetadata.bot_type,
    sourceMetadata.executor_type,
    sourceMetadata.strategy_family
  ].map(normalizeAutomationType)
  if (candidates.some(value => AI_FILTER_UNSUPPORTED_AUTOMATIONS.has(value))) return true
  const template = normalizeAutomationType(source.template_key || sourceMetadata.template_key)
  return [...AI_FILTER_UNSUPPORTED_AUTOMATIONS].some(value => template.includes(value))
}

const normalizeDirectionMode = (value) => {
  const normalized = String(value || '').trim().toLowerCase().replace(/-/g, '_')
  const result = DIRECTION_MODE_ALIASES[normalized] || normalized
  return DIRECTION_MODES.has(result) ? result : ''
}

const directionModePositionSide = (value) => {
  const mode = normalizeDirectionMode(value)
  if (mode === 'long_only') return 'long'
  if (mode === 'short_only') return 'short'
  if (mode === 'both' || mode === 'neutral') return 'neutral'
  return ''
}

export default defineComponent({
  name: 'CreateStrategy',
  components: { SymbolPicker, InvestmentForm },
  data() {
    return {
      loading: false,
      submitting: false,
      runType: 'classic',
      editId: null,
      sourceId: null,
      source: null,
      sources: [],
      sourceSearchText: '',
      sourceType: 'all',
      recentSourceIds: [],
      manifest: {},
      deployedContext: null,
      sourceChangeAccepted: false,
      contractError: false,
      params: {},
      notificationSettings: {},
      notificationChannels: [...DEFAULT_NOTIFICATION_CHANNELS],
      form: {
        name: '',
        initialCapital: 1000,
        executionMode: 'live',
        credentialId: null,
        leverageEnabled: false,
        leverage: 1,
        equityStopLossEnabled: true,
        equityStopLossPct: 0.3,
        equityTakeProfitEnabled: false,
        equityTakeProfitPct: 0.5,
        directionMode: '',
        disclaimer: false,
        aiDecisionFilter: false
      },
      showCredentialPicker: false,
      showSourcePicker: false,
      showRuntimeSymbolPicker: false,
      runtimeDraft: {},
      runtimeOriginal: {},
      loadingSources: false,
      savingSourceDefinition: false,
      marketplaceEnabled: false,
      sourcePickerRenderCount: 12
    }
  },
  computed: {
    pageTitle() {
      return this.$t(this.isEditMode ? 'script_strategy.edit_title' : 'script_strategy.create_title')
    },
    requiresBacktest() {
      return String(this.$route.query?.requires_backtest || '') === '1'
    },
    credentialsStore() { return useCredentialsStore() },
    credentials() {
      return this.credentialsStore.items.filter(item => {
        const exchange = String(item.exchange_id || '').toLowerCase()
        const marketCategory = String(this.marketCategory || '')
        if (exchange === 'forthright') return ['USStock', 'HKStock'].includes(marketCategory) && item.account_type === 'securities'
        if (marketCategory === 'Crypto') return LIVE_CRYPTO_EXCHANGES.has(exchange)
        if (marketCategory === 'USStock') return ['alpaca', 'ibkr', 'tiger', 'webull'].includes(exchange)
        if (marketCategory === 'HKStock') return exchange === 'tiger'
        return false
      })
    },
    isEditMode() { return Boolean(this.editId || Number(this.$route.query?.edit) > 0) },
    sourceName() {
      if (!this.sourceId && !this.isEditMode) return this.$t('trading.create_choice_script_title')
      return this.source?.name || this.form.name || this.$route.query?.name || this.$t('script_strategy.untitled')
    },
    sourceDescription() {
      if (!this.sourceId && !this.isEditMode) return this.$t('script_strategy.source_select_hint')
      const description = String(this.source?.description || '').trim()
      if (!description || /strategy api|script source|visual builder|robot generated/i.test(description)) {
        return this.$t('script_strategy.customer_desc')
      }
      return description
    },
    sourceFilters() {
      return [
        { value: 'all', label: this.$t('common.all') },
        { value: 'script', label: this.$t('script_strategy.type_cta') },
        { value: 'portfolio_strategy', label: this.$t('script_strategy.type_portfolio') }
      ]
    },
    filteredSources() {
      const keyword = this.sourceSearchText.trim().toLowerCase()
      return [...this.sources]
        .filter((item) => {
          const type = String(item.asset_type || 'script').toLowerCase()
          const hitType = this.sourceType === 'all' || type === this.sourceType
          const hitKeyword = !keyword || `${this.sourceItemName(item)} ${this.sourceItemDescription(item)}`
            .toLowerCase()
            .includes(keyword)
          return hitType && hitKeyword
        })
        .sort((a, b) => this.recentSourceRank(a) - this.recentSourceRank(b))
    },
    visibleSources() {
      return this.filteredSources.slice(0, this.sourcePickerRenderCount)
    },
    sourcePickerEmptyDescription() {
      return this.sourceSearchText || this.sourceType !== 'all'
        ? this.$t('trading.create_source_filter_empty')
        : this.$t('trading.create_source_empty')
    },
    marketCategory() {
      if (this.canEditSourceRuntime && this.runtimeDraft.market_category) return String(this.runtimeDraft.market_category)
      const markets = Array.isArray(this.manifest?.markets) ? this.manifest.markets : []
      return markets.length === 1 ? String(markets[0]) : (markets.length ? this.$t('script_strategy.mixed_market') : '-')
    },
    manifestFrequency() {
      if (this.canEditSourceRuntime && this.runtimeDraft.timeframe) return String(this.runtimeDraft.timeframe)
      return String(this.manifest?.primaryFrequency || this.manifest?.subscriptions?.[0]?.frequency || '-')
    },
    strategyTypeLabel() {
      const type = this.manifest?.strategyType === 'portfolio' ? 'portfolio' : 'cta'
      return this.$t(`script_strategy.type_${type}`)
    },
    supportsLive() {
      return ['Crypto', 'USStock', 'HKStock'].includes(this.marketCategory)
    },
    instruments() {
      if (this.canEditSourceRuntime && this.runtimeDraft.symbol) {
        return [{
          market: this.runtimeDraft.market_category,
          symbol: this.runtimeDraft.symbol,
          market_type: this.runtimeDraft.market_type,
          exchange_id: this.runtimeDraft.exchange_id,
          instrument_id: this.runtimeDraft.instrument_id
        }]
      }
      return Array.isArray(this.manifest?.universe?.instruments) ? this.manifest.universe.instruments : []
    },
    runtimeContract() { return extractStrategyRuntimeContractFromCode(this.source?.code || '') },
    canEditSourceRuntime() {
      return Boolean(
        this.sourceId &&
        this.source &&
        !this.isPortfolioSource(this.source) &&
        !this.source.code_hidden &&
        String(this.source.code || '').trim() &&
        this.runtimeContract.hasInstrument
      )
    },
    runtimeDirty() {
      if (!this.canEditSourceRuntime) return false
      return ['market_category', 'symbol', 'market_type', 'exchange_id', 'timeframe'].some(key => String(this.runtimeDraft[key] || '') !== String(this.runtimeOriginal[key] || ''))
    },
    runtimeMarketLabel() {
      const market = String(this.runtimeDraft.market_category || '')
      const product = market === 'Crypto' ? this.$t(this.runtimeDraft.market_type === 'swap' ? 'chart_trade.swap' : 'chart_trade.spot') : ''
      return [market, product].filter(Boolean).join(' · ')
    },
    runtimeTimeframes() {
      return [...new Set(['1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w', this.runtimeDraft.timeframe].filter(Boolean))]
    },
    supportsLeverage() {
      return parseFlag(this.manifest?.leverageAllowed) && this.instruments.length > 0 && this.instruments.every(item => (
        item.market === 'Crypto' && String(item.market_type || '').toLowerCase() === 'swap'
      ))
    },
    maxLeverage() {
      return this.supportsLeverage ? PLATFORM_MAX_LEVERAGE : 1
    },
    capitalCurrency() {
      const market = String(this.marketCategory || '')
      if (market === 'Futures' && this.form.executionMode === 'live') {
        return this.credentials.find(item => String(item.id) === String(this.form.credentialId))?.currency || ''
      }
      const universe = this.parseObject(this.manifest?.universe)
      if (universe.reference) {
        return {
          USStock: 'USD',
          HKStock: 'HKD',
          CNStock: 'CNY',
          ChinaStock: 'CNY',
          AStock: 'CNY'
        }[market] || ''
      }
      const currencies = new Set(this.instruments.map(item => {
        if (item.market === 'USStock') return 'USD'
        if (item.market === 'HKStock') return 'HKD'
        if (['CNStock', 'ChinaStock', 'AStock'].includes(item.market)) return 'CNY'
        const symbol = String(item.symbol || '').toUpperCase()
        return symbol.includes('/') ? symbol.split('/').pop() : ''
      }).filter(Boolean))
      return currencies.size === 1 ? [...currencies][0] : ''
    },
    capitalLabel() {
      return this.$t(this.supportsLeverage ? 'script_strategy.initial_margin' : 'script_strategy.initial_capital')
    },
    capitalHint() {
      if (this.supportsLeverage) {
        const notional = (Number(this.form.initialCapital) || 0) * (Number(this.form.leverage) || 1)
        return this.$t('script_strategy.margin_capacity_hint', {
          currency: this.capitalCurrency || 'USDT',
          leverage: Number(this.form.leverage) || 1,
          notional: notional.toLocaleString(undefined, { maximumFractionDigits: 2 })
        })
      }
      return this.$t('script_strategy.capital_currency_hint', { currency: this.capitalCurrency || '-' })
    },
    riskCurrencyLabel() {
      return this.capitalCurrency || '-'
    },
    equityStopLossPercent() {
      return Number(((Number(this.form.equityStopLossPct) || 0) * 100).toFixed(2))
    },
    equityTakeProfitPercent() {
      return Number(((Number(this.form.equityTakeProfitPct) || 0) * 100).toFixed(2))
    },
    formattedStopEquity() {
      const capital = Math.max(0, Number(this.form.initialCapital) || 0)
      const ratio = Math.min(1, Math.max(0, Number(this.form.equityStopLossPct) || 0))
      return (capital * (1 - ratio)).toLocaleString(undefined, { maximumFractionDigits: 2 })
    },
    formattedTakeProfitEquity() {
      const capital = Math.max(0, Number(this.form.initialCapital) || 0)
      const ratio = Math.max(0, Number(this.form.equityTakeProfitPct) || 0)
      return (capital * (1 + ratio)).toLocaleString(undefined, { maximumFractionDigits: 2 })
    },
    requiresDirectionMode() {
      const market = String(this.marketCategory || '')
      if (market === 'Futures') return true
      return market === 'Crypto' && this.instruments.length > 0 && this.instruments.every(item => (
        String(item.market_type || '').toLowerCase() === 'swap'
      ))
    },
    manifestDirectionMode() {
      const metadata = this.parseObject(this.manifest?.metadata)
      return normalizeDirectionMode(
        this.manifest?.directionMode
        || this.manifest?.direction_mode
        || metadata.direction_mode
        || metadata.directionMode
        || metadata.trade_direction
        || metadata.position_side
        || metadata.side
      )
    },
    effectiveDirectionMode() {
      return this.manifestDirectionMode || normalizeDirectionMode(this.form.directionMode)
    },
    selectedCredentialExchange() {
      return String(this.credentials.find(item => item.id === this.form.credentialId)?.exchange_id || '').toLowerCase()
    },
    requiresHedgeAccount() {
      const market = String(this.marketCategory || '')
      return market === 'Crypto' && this.requiresDirectionMode && ['both', 'neutral'].includes(this.effectiveDirectionMode)
    },
    hedgeModeHint() {
      const exchange = this.selectedCredentialExchange
      if (exchange === 'okx') return this.$t('script_strategy.hedge_mode_hint_okx')
      return this.$t('script_strategy.hedge_mode_hint')
    },
    executionModeHint() {
      if (!this.supportsLive) return this.$t('script_strategy.live_unavailable')
      return this.form.executionMode === 'live'
        ? this.$t('indicator_bot.execution_mode_live_desc')
        : this.$t('indicator_bot.execution_mode_signal_desc')
    },
    supportsAiDecisionFilter() {
      return !sourceUsesUnsupportedAutomation(
        { ...this.source, metadata: this.parseObject(this.source?.metadata) },
        { ...this.manifest, metadata: this.parseObject(this.manifest?.metadata) }
      )
    },
    aiDecisionFilterHint() {
      return this.$t(this.supportsAiDecisionFilter
        ? 'script_strategy.ai_filter_hint'
        : 'script_strategy.ai_filter_unsupported')
    },
    notificationChannelOptions() {
      return [
        { value: 'browser', label: this.$t('notif_settings.ch_browser'), icon: 'bell', available: true },
        { value: 'email', label: this.$t('notif_settings.ch_email'), icon: 'envelop-o', available: this.hasNotificationTarget('email') },
        { value: 'telegram', label: 'Telegram', icon: 'chat-o', available: this.hasNotificationTarget('telegram') },
        { value: 'phone', label: this.$t('notif_settings.ch_sms'), icon: 'phone-o', available: this.hasNotificationTarget('phone') },
        { value: 'discord', label: 'Discord', icon: 'comment-o', available: this.hasNotificationTarget('discord') },
        { value: 'webhook', label: 'Webhook', icon: 'link-o', available: this.hasNotificationTarget('webhook') }
      ]
    },
    activeNotificationChannels() {
      return [...new Set(this.notificationChannels)]
        .filter(channel => SUPPORTED_NOTIFICATION_CHANNELS.has(channel) && this.hasNotificationTarget(channel))
    },
    triggerContract() {
      const metadata = this.parseObject(this.source?.metadata)
      return this.parseObject(metadata.trigger_contract)
    },
    hasTriggerContract() {
      return Boolean(this.triggerContract.entry)
    },
    triggerModeTitle() {
      const entry = String(this.triggerContract.entry || '').toLowerCase()
      if (entry === 'exchange_resting_orders') return this.$t('script_strategy.trigger_exchange_resting')
      if (entry === 'realtime_price') return this.$t('script_strategy.trigger_realtime_price')
      if (entry === 'schedule') return this.$t('script_strategy.trigger_schedule')
      return this.$t('script_strategy.trigger_closed_bar')
    },
    triggerModeHint() {
      const entry = String(this.triggerContract.entry || '').toLowerCase()
      if (entry === 'exchange_resting_orders') return this.$t('script_strategy.trigger_exchange_resting_hint')
      if (entry === 'realtime_price') return this.$t('script_strategy.trigger_realtime_price_hint')
      if (entry === 'schedule') return this.$t('script_strategy.trigger_schedule_hint')
      return this.$t('script_strategy.trigger_closed_bar_hint')
    },
    equityRisk() {
      const metadata = this.parseObject(this.source?.metadata)
      const direct = this.parseObject(metadata.equity_risk)
      const config = this.parseObject(metadata.executor_config)
      const value = (directKey, configKey, camelKey) => {
        if (direct[directKey] !== undefined) return direct[directKey]
        if (config[configKey] !== undefined) return config[configKey]
        if (config[camelKey] !== undefined) return config[camelKey]
        return 0
      }
      return {
        isPreset: metadata.source === 'robot_builder' || Object.keys(direct).length > 0,
        takeProfitPct: Number(value('take_profit_pct', 'equity_take_profit_pct', 'equityTakeProfitPct')) || 0,
        stopLossPct: Number(value('stop_loss_pct', 'equity_stop_loss_pct', 'equityStopLossPct')) || 0,
        trailingEnabled: parseFlag(
          direct.trailing_enabled !== undefined
            ? direct.trailing_enabled
            : (config.equity_trailing_enabled ?? config.equityTrailingEnabled)
        ),
        trailingActivationPct: Number(value(
          'trailing_activation_pct',
          'equity_trailing_activation_pct',
          'equityTrailingActivationPct'
        )) || 0,
        trailingCallbackPct: Number(value(
          'trailing_callback_pct',
          'equity_trailing_callback_pct',
          'equityTrailingCallbackPct'
        )) || 0
      }
    },
    hasEquityRisk() {
      return this.equityRisk.isPreset && (
        this.equityRisk.takeProfitPct > 0
        || this.equityRisk.stopLossPct > 0
        || this.equityRisk.trailingEnabled
      )
    },
    parameterDefinitions() {
      const schema = this.parseObject(this.source?.param_schema)
      if (Array.isArray(schema.params) && schema.params.length) {
        return schema.params.filter(item => item?.name)
      }
      const inferred = extractScriptParamsFromCode(this.source?.code || '')
      if (Array.isArray(inferred?.params) && inferred.params.length) return inferred.params
      const values = this.sourceParameterValues
      return Object.keys(values).map(name => ({
        name,
        type: Number.isInteger(values[name]) ? 'integer' : (typeof values[name] === 'number' ? 'number' : (typeof values[name] === 'boolean' ? 'boolean' : 'text')),
        default: values[name]
      }))
    },
    sourceParameterValues() {
      const metadata = this.parseObject(this.source?.metadata)
      const lastRunConfig = this.parseObject(metadata.last_run_config)
      return {
        ...this.parseObject(metadata.script_template_params),
        ...this.parseObject(lastRunConfig.script_template_params),
        ...this.parseObject(this.source?.template_params)
      }
    },
    canEditSourceParameters() {
      const metadata = this.parseObject(this.source?.metadata)
      const hidden = Boolean(this.source?.code_hidden || metadata.code_hidden)
      const running = String(this.source?.status || '').toLowerCase() === 'running'
      return Boolean(this.sourceId && !hidden && !running && this.parameterDefinitions.length && String(this.source?.code || '').trim())
    },
    canEditSourceDefinition() {
      return this.canEditSourceRuntime || this.canEditSourceParameters
    },
    sourceParametersDirty() {
      if (!this.canEditSourceParameters) return false
      return JSON.stringify(this.buildParameterValues(this.sourceParameterValues)) !== JSON.stringify(this.buildParameterValues(this.params))
    },
    sourceDefinitionDirty() {
      return this.runtimeDirty || this.sourceParametersDirty
    },
    credentialColumns() {
      return this.credentials.map(item => ({
        text: `${item.name || item.exchange_id} (${String(item.exchange_id || '').toUpperCase()})`,
        value: item.id
      }))
    },
    credentialLabel() {
      const item = this.credentials.find(row => String(row.id) === String(this.form.credentialId))
      return item
        ? `${item.name || item.exchange_id} (${String(item.exchange_id || '').toUpperCase()})`
        : this.$t('bot_create.exchange_account_placeholder')
    },
    currentContext() { return {symbol:this.instruments.map(item=>item.symbol).filter(Boolean).join(', '),timeframe:this.manifestFrequency,marketType:this.instruments[0]?.market_type} },
    sourceChanged() { return contractChanged(this.deployedContext,this.currentContext) },
    sourceChangeDescription() { const format=context=>[context?.symbol,context?.timeframe,context?.marketType].filter(Boolean).join(' · ');return this.$t('audit.sourceChanged',{before:format(this.deployedContext),after:format(this.currentContext)}) },
    formValid() {
      if (this.sourceChanged && !this.sourceChangeAccepted) return false
      if (!this.sourceId || this.contractError || !this.form.name.trim()) return false
      const initialCapital = Number(this.form.initialCapital)
      if (!Number.isFinite(initialCapital) || initialCapital < 1 || initialCapital > 1000000000) return false
      if (this.form.equityStopLossEnabled && !(Number(this.form.equityStopLossPct) > 0 && Number(this.form.equityStopLossPct) <= 1)) return false
      if (this.form.equityTakeProfitEnabled && !(Number(this.form.equityTakeProfitPct) > 0 && Number(this.form.equityTakeProfitPct) <= 10)) return false
      if (!this.activeNotificationChannels.length) return false
      if (this.form.executionMode !== 'live') return true
      if (!this.form.disclaimer) return false
      if (!this.form.credentialId) return false
      if (this.requiresDirectionMode && !this.effectiveDirectionMode) return false
      return true
    }
  },
  watch: {
    sourceSearchText() { this.sourcePickerRenderCount = 12 },
    sourceType() { this.sourcePickerRenderCount = 12 },
    showSourcePicker(value) {
      if (value) this.sourcePickerRenderCount = 12
    }
  },
  async mounted() {
    this.loading = true
    try {
      this.loadRecentSources()
      const editing = Number(this.$route.query?.edit) > 0
      if (!editing) marketApi.marketplaceEnabled().then(enabled => { this.marketplaceEnabled = enabled }).catch(() => {})
      await Promise.all([
        this.loadCredentials(),
        this.loadNotificationSettings(),
        editing ? Promise.resolve() : this.loadSources()
      ])
      await this.loadEdit()
      if (!editing) await this.loadSourceFromRoute()
    } finally {
      this.loading = false
    }
  },
  methods: {
    async loadSources() {
      if (this.loadingSources) return
      this.loadingSources = true
      try {
        const response = await scriptSourceApi.getList()
        this.sources = (Array.isArray(response?.data) ? response.data : [])
          .filter(item => item?.id && ['script', 'portfolio_strategy'].includes(String(item.asset_type || 'script').toLowerCase()))
      } catch {
        this.sources = []
        showToast({ message: this.$t('trading.create_source_load_failed'), type: 'fail' })
      } finally {
        this.loadingSources = false
      }
    },
    async selectSource(item) {
      const id = Number(item?.id)
      if (!id || id === Number(this.sourceId)) {
        this.showSourcePicker = false
        return
      }
      const previousName = String(this.source?.name || '').trim()
      const keepsCustomName = Boolean(this.form.name.trim() && this.form.name.trim() !== previousName)
      this.params = {}
      this.source = null
      this.manifest = {}
      this.runtimeDraft = {}
      this.runtimeOriginal = {}
      this.sourceId = id
      if (!keepsCustomName) this.form.name = ''
      this.showSourcePicker = false
      this.loading = true
      try {
        await this.loadSource(id)
        this.rememberSource(id)
        await this.$router.replace({
          path: '/trading/create',
          query: { source_id: String(id), name: this.sourceItemName(item) }
        })
      } catch {
        showToast({ message: this.$t('script_strategy.contract_error'), type: 'fail' })
      } finally {
        this.loading = false
      }
    },
    isPortfolioSource(item) {
      return String(item?.asset_type || '').toLowerCase() === 'portfolio_strategy'
    },
    sourceItemName(item) {
      return item?.name || item?.strategy_name || this.$t('script_strategy.untitled')
    },
    sourceItemDescription(item) {
      const description = String(item?.description || '').trim()
      if (!description || /strategy api|script source|cta strategy|visual builder|robot generated/i.test(description)) {
        return this.$t('script_strategy.customer_desc')
      }
      return description
    },
    sourceItemTypeLabel(item) {
      return this.$t(this.isPortfolioSource(item) ? 'script_strategy.type_portfolio' : 'script_strategy.type_cta')
    },
    loadRecentSources() {
      try {
        const parsed = JSON.parse(localStorage.getItem('recent_strategy_sources') || '[]')
        this.recentSourceIds = Array.isArray(parsed) ? parsed.map(Number).filter(Boolean).slice(0, 5) : []
      } catch {
        this.recentSourceIds = []
      }
    },
    rememberSource(id) {
      const value = Number(id)
      this.recentSourceIds = [value, ...this.recentSourceIds.filter(item => item !== value)].slice(0, 5)
      localStorage.setItem('recent_strategy_sources', JSON.stringify(this.recentSourceIds))
    },
    isRecentSource(item) {
      return this.recentSourceIds.includes(Number(item?.id))
    },
    recentSourceRank(item) {
      const index = this.recentSourceIds.indexOf(Number(item?.id))
      return index < 0 ? Number.MAX_SAFE_INTEGER : index
    },
    onSourceListScroll(event) {
      const target = event?.currentTarget
      if (!target || this.sourcePickerRenderCount >= this.filteredSources.length) return
      if (target.scrollHeight - target.scrollTop - target.clientHeight < 180) {
        this.sourcePickerRenderCount = Math.min(this.filteredSources.length, this.sourcePickerRenderCount + 10)
      }
    },
    goToStrategyMarket() {
      this.showSourcePicker = false
      this.$router.push({ path: '/market/all', query: { asset_type: ASSET_TYPES.SCRIPT_TEMPLATE } })
    },
    async loadCredentials() {
      try {
        const response = await credentialsApi.list()
        this.credentialsStore.setItems(response.data || [])
      } catch {
        this.credentialsStore.setItems([])
      }
    },
    async loadNotificationSettings() {
      try {
        const response = await userApi.getNotificationSettings()
        this.notificationSettings = response?.data || {}
        this.applyNotificationChannelDefaults(this.notificationSettings.default_channels)
      } catch {
        this.notificationSettings = {}
        this.applyNotificationChannelDefaults(DEFAULT_NOTIFICATION_CHANNELS)
      }
    },
    async loadEdit() {
      const id = Number(this.$route.query?.edit)
      if (!Number.isFinite(id) || id <= 0) return
      const response = await strategyApi.getDetail(id)
      const deployment = response?.data
      if (!deployment) return
      const config = deployment.trading_config || {}
      if (config.ai_investment) {
        return this.$router.replace({ name: 'StrategyDetail', params: { id } })
      }
      const exchange = deployment.exchange_config || {}
      this.deployedContext = {symbol:deployment.symbol,timeframe:deployment.timeframe,marketType:deployment.market_type || config.market_type}
      this.editId = id
      this.sourceId = Number(config.script_source_id) || null
      this.params = { ...(config.params || {}) }
      this.form.name = deployment.strategy_name || ''
      this.form.initialCapital = Number(config.initial_capital || deployment.initial_capital) || 1000
      this.form.executionMode = deployment.execution_mode === 'live' ? 'live' : 'signal'
      this.form.credentialId = config.credential_id || exchange.credential_id || null
      this.form.leverageEnabled = parseFlag(config.leverage_enabled)
      this.form.leverage = savedLeverage(config.leverage_enabled, config.leverage ?? deployment.leverage)
      const deploymentRisk = this.parseObject(config.deployment_risk)
      const equityStopLossPct = Number(
        deploymentRisk.equity_stop_loss_pct !== undefined
          ? deploymentRisk.equity_stop_loss_pct
          : config.equity_stop_loss_pct
      ) || 0
      const equityTakeProfitPct = Number(
        deploymentRisk.equity_take_profit_pct !== undefined
          ? deploymentRisk.equity_take_profit_pct
          : config.equity_take_profit_pct
      ) || 0
      this.form.equityStopLossEnabled = equityStopLossPct > 0
      this.form.equityStopLossPct = equityStopLossPct > 0 ? equityStopLossPct : 0.3
      this.form.equityTakeProfitEnabled = equityTakeProfitPct > 0
      this.form.equityTakeProfitPct = equityTakeProfitPct > 0 ? equityTakeProfitPct : 0.5
      this.form.directionMode = normalizeDirectionMode(config.direction_mode || config.position_side)
      this.form.disclaimer = deployment.execution_mode === 'live'
      this.form.aiDecisionFilter = parseFlag(config.ai_decision_filter)
      const channels = deployment.notification_config?.channels
      if (Array.isArray(channels)) this.applyNotificationChannelDefaults(channels)
      if (this.sourceId) await this.loadSource(this.sourceId)
    },
    async loadSourceFromRoute() {
      const id = Number(this.$route.query?.source_id) || null
      if (id && this.sources.some(item => Number(item.id) === id)) {
        await this.loadSource(id)
        this.rememberSource(id)
      }
    },
    async loadSource(id) {
      this.contractError = false
      try {
        const [sourceResponse, manifestResponse] = await Promise.all([
          scriptSourceApi.getDetail(id),
          scriptSourceApi.compile(id)
        ])
        this.source = sourceResponse?.data || null
        this.sourceId = Number(this.source?.id || id)
        this.manifest = manifestResponse?.data || {}
        this.syncRuntimeDraft()
        if (!this.form.name) this.form.name = this.source?.name || ''
        this.applyParameterDefaults()
        if (!this.isEditMode) this.applyDeploymentRiskDefaults()
        this.normalizeContractFields()
      } catch (error) {
        this.contractError = true
        this.manifest = {}
        throw error
      }
    },
    parseObject(value) {
      if (value && typeof value === 'object' && !Array.isArray(value)) return value
      if (typeof value !== 'string' || !value.trim()) return {}
      try {
        const parsed = JSON.parse(value)
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
      } catch {
        return {}
      }
    },
    directionModeLabel(mode) {
      const normalized = normalizeDirectionMode(mode)
      const key = {
        long_only: 'direction_long_only',
        short_only: 'direction_short_only',
        one_way: 'direction_one_way',
        both: 'direction_both',
        neutral: 'direction_neutral'
      }[normalized]
      return key ? this.$t(`script_strategy.${key}`) : '-'
    },
    applyParameterDefaults() {
      const next = { ...this.sourceParameterValues }
      this.parameterDefinitions.forEach(parameter => {
        if (next[parameter.name] === undefined && parameter.default !== undefined) {
          next[parameter.name] = parameter.default
        }
      })
      this.params = { ...next, ...this.params }
    },
    deploymentRiskDefaults() {
      const metadata = this.parseObject(this.source?.metadata)
      const direct = this.parseObject(metadata.equity_risk)
      const executor = this.parseObject(metadata.executor_config)
      const code = String(this.source?.code || '')
      const readCodeValue = (name) => {
        const match = code.match(new RegExp(`^\\s*${name}\\s*=\\s*([-+]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[-+]?\\d+)?)\\s*$`, 'im'))
        return match ? Number(match[1]) : undefined
      }
      const firstDefined = (...values) => values.find(value => value !== undefined && Number.isFinite(Number(value)))
      return {
        stopLossPct: firstDefined(
          direct.stop_loss_pct,
          executor.equity_stop_loss_pct,
          executor.equityStopLossPct,
          readCodeValue('EQUITY_STOP_LOSS')
        ),
        takeProfitPct: firstDefined(
          direct.take_profit_pct,
          executor.equity_take_profit_pct,
          executor.equityTakeProfitPct,
          readCodeValue('EQUITY_TAKE_PROFIT')
        )
      }
    },
    syncRuntimeDraft() {
      const contract = extractStrategyRuntimeContractFromCode(this.source?.code || '')
      const fallback = Array.isArray(this.manifest?.universe?.instruments) ? this.manifest.universe.instruments[0] || {} : {}
      const next = {
        asset_id: Number(contract.config.asset_id || fallback.asset_id || 0),
        market_category: String(contract.config.market_category || fallback.market || this.manifest?.markets?.[0] || 'Crypto'),
        symbol: String(contract.config.symbol || fallback.symbol || '').trim().toUpperCase(),
        market_type: String(contract.config.market_type || fallback.market_type || 'spot').toLowerCase(),
        exchange_id: String(contract.config.exchange_id || fallback.exchange_id || '').toLowerCase(),
        instrument_id: String(contract.config.instrument_id || fallback.instrument_id || ''),
        timeframe: String(contract.config.timeframe || this.manifest?.primaryFrequency || this.manifest?.subscriptions?.[0]?.frequency || '')
      }
      this.runtimeDraft = { ...next }
      this.runtimeOriginal = { ...next }
    },
    setRuntimeField(field, value) {
      this.runtimeDraft = { ...this.runtimeDraft, [field]: value }
      if (
        field === 'market_type' &&
        this.runtimeDraft.market_category === 'Crypto' &&
        String(value || '').toLowerCase() === 'spot' &&
        Object.prototype.hasOwnProperty.call(this.params, 'allow_short')
      ) this.params.allow_short = false
      this.normalizeContractFields()
    },
    selectRuntimeSymbol(item) {
      if (!item?.symbol) return
      const market = String(item.market || this.runtimeDraft.market_category || 'Crypto')
      const next = {
        ...this.runtimeDraft,
        asset_id: Number(item.asset_id || 0),
        market_category: market,
        symbol: String(item.symbol).trim().toUpperCase(),
        instrument_id: String(item.instrument_id || ''),
        exchange_id: market === 'Crypto' ? String(item.exchange_id || this.runtimeDraft.exchange_id || '').toLowerCase() : '',
        market_type: market === 'Crypto' ? String(item.market_type || this.runtimeDraft.market_type || 'spot').toLowerCase() : 'spot'
      }
      this.runtimeDraft = next
      this.showRuntimeSymbolPicker = false
      this.normalizeContractFields()
    },
    async persistRuntimeSource() {
      if (!this.runtimeDirty) return true
      const sourceCode = String(this.source?.code || '')
      const code = applyStrategyRuntimeConfigToCode(sourceCode, this.runtimeDraft)
      if (!code || code === sourceCode) {
        showToast({ message: this.$t('script_strategy.runtime_change_unsupported'), type: 'fail' })
        return false
      }
      const metadata = this.parseObject(this.source?.metadata)
      const description = this.source?.description || metadata.description || ''
      const lastRunConfig = sanitizeRuntimeConfigForSource(this.parseObject(metadata.last_run_config), code)
      await scriptSourceApi.update(this.sourceId, {
        name: this.source?.name || this.source?.title || this.source?.strategy_name || '',
        description,
        code,
        asset_type: this.source?.asset_type || 'script',
        template_key: this.source?.template_key || '',
        param_schema: this.parseObject(this.source?.param_schema),
        template_params: this.parseObject(this.source?.template_params),
        metadata: {
          ...metadata,
          description,
          last_run_config: { ...lastRunConfig, ...this.runtimeDraft },
          lifecycle_verified: false,
          script_verified: false
        }
      })
      await this.loadSource(this.sourceId)
      showToast({ message: this.$t('script_strategy.runtime_change_saved'), type: 'success' })
      return true
    },
    buildParameterValues(values = {}) {
      const result = {}
      this.parameterDefinitions.forEach(parameter => {
        const value = values[parameter.name]
        result[parameter.name] = value !== undefined ? value : parameter.default
      })
      return result
    },
    async applySourceDefinitionChanges() {
      if (!this.canEditSourceDefinition || !this.sourceDefinitionDirty || this.savingSourceDefinition) return false
      this.savingSourceDefinition = true
      try {
        const sourceCode = String(this.source?.code || '')
        let code = sourceCode
        if (this.runtimeDirty) {
          code = applyStrategyRuntimeConfigToCode(code, this.runtimeDraft)
          if (!code || code === sourceCode) throw new Error(this.$t('script_strategy.runtime_change_unsupported'))
        }
        const templateParams = this.sourceParametersDirty
          ? this.buildParameterValues(this.params)
          : this.buildParameterValues(this.sourceParameterValues)
        if (this.sourceParametersDirty) code = buildScriptCodeWithParamValues(code, this.parameterDefinitions, templateParams)
        const metadata = this.parseObject(this.source?.metadata)
        const description = this.source?.description || metadata.description || ''
        const lastRunConfig = sanitizeRuntimeConfigForSource(this.parseObject(metadata.last_run_config), code)
        await scriptSourceApi.update(this.sourceId, {
          name: this.source?.name || this.source?.title || this.source?.strategy_name || '',
          description,
          code,
          asset_type: this.source?.asset_type || 'script',
          template_key: this.source?.template_key || '',
          param_schema: this.parseObject(this.source?.param_schema),
          template_params: { ...templateParams },
          metadata: {
            ...metadata,
            description,
            last_run_config: {
              ...lastRunConfig,
              ...(this.runtimeDirty ? this.runtimeDraft : {}),
              script_template_params: { ...templateParams }
            },
            script_template_params: { ...templateParams },
            lifecycle_verified: false,
            script_verified: false
          }
        })
        await this.loadSource(this.sourceId)
        showToast({ message: this.$t('script_strategy.source_changes_applied'), type: 'success' })
        return true
      } catch (error) {
        showToast({
          message: error?.localizedMessage || error?.message || this.$t('script_strategy.source_changes_failed'),
          type: 'fail'
        })
        return false
      } finally {
        this.savingSourceDefinition = false
      }
    },
    applyDeploymentRiskDefaults() {
      const defaults = this.deploymentRiskDefaults()
      if (Number.isFinite(Number(defaults.stopLossPct))) {
        const value = Number(defaults.stopLossPct)
        this.form.equityStopLossEnabled = value > 0
        if (value > 0) this.form.equityStopLossPct = value
      }
      if (Number.isFinite(Number(defaults.takeProfitPct))) {
        const value = Number(defaults.takeProfitPct)
        this.form.equityTakeProfitEnabled = value > 0
        if (value > 0) this.form.equityTakeProfitPct = value
      }
    },
    setEquityRiskPercent(field, value) {
      const numeric = Number(value)
      if (!Number.isFinite(numeric)) return
      this.form[field] = numeric / 100
    },
    normalizeContractFields() {
      if (!this.supportsLive) {
        this.form.executionMode = 'signal'
        this.form.credentialId = null
        this.form.disclaimer = false
      }
      if (!this.supportsLeverage) {
        this.form.leverageEnabled = false
        this.form.leverage = 1
      } else {
        this.form.leverageEnabled = true
        this.form.leverage = Math.min(this.maxLeverage, Math.max(1, Number(this.form.leverage) || 1))
      }
      if (!this.supportsAiDecisionFilter) this.form.aiDecisionFilter = false
      if (!this.requiresDirectionMode) this.form.directionMode = ''
      if (!this.credentials.some(item => String(item.id) === String(this.form.credentialId))) this.form.credentialId = null
    },
    isNumericParameter(parameter) {
      return ['integer', 'number', 'float', 'percent'].includes(String(parameter?.type || '').toLowerCase())
    },
    isParameterDisabled(parameter) {
      return Boolean(
        parameter?.name === 'allow_short' &&
        String(this.runtimeDraft.market_category || '') === 'Crypto' &&
        String(this.runtimeDraft.market_type || '').toLowerCase() === 'spot'
      )
    },
    isPercentParameter(parameter) {
      return String(parameter?.type || '').toLowerCase() === 'percent'
    },
    parameterInputValue(parameter) {
      const value = this.params[parameter?.name]
      if (String(parameter?.type || '').toLowerCase() !== 'percent') return value
      const numeric = Number(value)
      return Number.isFinite(numeric) ? Number((numeric * 100).toFixed(6)) : value
    },
    setNumericParameter(parameter, value) {
      if (value === '' || value == null) {
        this.params[parameter.name] = value
        return
      }
      const numeric = Number(value)
      if (!Number.isFinite(numeric)) return
      const type = String(parameter?.type || '').toLowerCase()
      this.params[parameter.name] = type === 'percent' ? numeric / 100 : (type === 'integer' ? Math.round(numeric) : numeric)
    },
    parameterInputLimit(parameter, key) {
      const value = Number(parameter?.[key])
      if (!Number.isFinite(value)) return undefined
      return String(parameter?.type || '').toLowerCase() === 'percent' ? value * 100 : value
    },
    parameterInputStep(parameter) {
      const type = String(parameter?.type || '').toLowerCase()
      const value = Number(parameter?.step)
      if (Number.isFinite(value) && value > 0) return type === 'percent' ? value * 100 : value
      return type === 'integer' ? 1 : 0.01
    },
    parameterLabel(parameter) {
      if (parameter?.label_key && this.$te(parameter.label_key)) return this.$t(parameter.label_key)
      if (this.$te('audit.params.' + parameter?.name)) return this.$t('audit.params.' + parameter.name)
      return parameter?.label || String(parameter?.name || '').replace(/_/g, ' ')
    },
    parameterDescription(parameter) {
      const keyed = parameter?.descriptionKey || parameter?.description_key
      if (keyed && this.$te(keyed)) return this.$t(keyed)
      const standard = `strategyBuilder.params.${parameter?.name}.description`
      if (this.$te(standard)) return this.$t(standard)
      const mobile = `audit.paramDescriptions.${parameter?.name}`
      if (this.$te(mobile)) return this.$t(mobile)
      return String(this.$i18n?.locale || '').toLowerCase().startsWith('en') ? (parameter?.description || '') : ''
    },
    parameterOptions(parameter) {
      if (Array.isArray(parameter?.options)) {
        return parameter.options.map(option => option && typeof option === 'object' ? option : { value: option, label: option })
      }
      if (Array.isArray(parameter?.values)) return parameter.values.map(value => ({ value, label: value }))
      return []
    },
    parameterOptionLabel(parameter, option) {
      const value = option && typeof option === 'object' ? option.value : option
      const labelKey = option && typeof option === 'object' ? (option.labelKey || option.label_key) : ''
      if (labelKey && this.$te(labelKey)) return this.$t(labelKey)
      const standard = `strategyBuilder.params.${parameter?.name}.options.${value}`
      if (this.$te(standard)) return this.$t(standard)
      return option && typeof option === 'object' ? (option.label || value) : value
    },
    formatRiskPercent(value) {
      const ratio = Math.max(0, Number(value) || 0)
      return `${Number((ratio * 100).toFixed(2))}%`
    },
    hasNotificationTarget(channel) {
      if (channel === 'browser') return true
      const targetFields = {
        email: ['email'],
        telegram: ['telegram_chat_id'],
        phone: ['phone'],
        discord: ['discord_webhook'],
        webhook: ['webhook_url']
      }
      return (targetFields[channel] || []).some(field => String(this.notificationSettings?.[field] || '').trim())
    },
    applyNotificationChannelDefaults(channels) {
      const requested = Array.isArray(channels) ? channels : DEFAULT_NOTIFICATION_CHANNELS
      const available = [...new Set(requested.map(channel => String(channel || '').toLowerCase()))]
        .filter(channel => SUPPORTED_NOTIFICATION_CHANNELS.has(channel) && this.hasNotificationTarget(channel))
      this.notificationChannels = available.length ? available : ['browser']
    },
    openNotificationSettings() {
      this.$router.push('/profile/notification-settings')
    },
    openCredentialPicker() {
      if (!this.credentials.length) {
        this.goToCredentialBinding()
        return
      }
      this.showCredentialPicker = true
    },
    goToCredentialBinding() {
      this.$router.push('/profile/credentials/new')
    },
    onCredentialSelect(payload) {
      const selected = payload?.selectedOptions?.[0]
      if (selected) this.form.credentialId = selected.value
      this.showCredentialPicker = false
    },
    payload() {
      const targets = {
        email: this.notificationSettings.email || '',
        phone: this.notificationSettings.phone || '',
        telegram: this.notificationSettings.telegram_chat_id || '',
        telegram_bot_token: this.notificationSettings.telegram_bot_token || '',
        discord: this.notificationSettings.discord_webhook || '',
        webhook: this.notificationSettings.webhook_url || '',
        webhook_token: this.notificationSettings.webhook_token || ''
      }
      return {
        sourceId: this.sourceId,
        name: this.form.name || this.sourceName,
        initialCapital: Number(this.form.initialCapital) || 0,
        executionMode: this.form.executionMode,
        credentialId: this.form.executionMode === 'live' ? this.form.credentialId : undefined,
        leverageEnabled: Boolean(this.form.executionMode === 'live' && this.form.leverageEnabled && this.supportsLeverage && Number(this.form.leverage) > 1),
        leverage: this.form.executionMode === 'live' && this.form.leverageEnabled
          ? Math.min(this.maxLeverage, Number(this.form.leverage) || 1)
          : 1,
        equityStopLossPct: this.form.equityStopLossEnabled ? Number(this.form.equityStopLossPct) : 0,
        equityTakeProfitPct: this.form.equityTakeProfitEnabled ? Number(this.form.equityTakeProfitPct) : 0,
        params: this.params,
        directionMode: this.requiresDirectionMode ? this.effectiveDirectionMode : undefined,
        positionSide: this.requiresDirectionMode ? directionModePositionSide(this.effectiveDirectionMode) : undefined,
        notificationChannels: [...this.activeNotificationChannels],
        notificationTargets: targets,
        aiDecisionFilter: Boolean(this.form.aiDecisionFilter && this.supportsAiDecisionFilter)
      }
    },
    async submit() {
      if (this.submitting || this.contractError || (this.sourceChanged && !this.sourceChangeAccepted)) return
      if (!this.sourceId) {
        showToast({ message: this.$t('script_strategy.source_missing'), type: 'fail' })
        return
      }
      if (!this.activeNotificationChannels.length) {
        showToast({ message: this.$t('script_strategy.notification_channel_required'), type: 'fail' })
        return
      }
      if (this.form.executionMode === 'live' && !this.form.disclaimer) {
        showToast({ message: this.$t('script_strategy.live_disclaimer_required'), type: 'fail' })
        return
      }
      if (this.form.executionMode === 'live' && !this.form.credentialId) {
        showToast({ message: this.$t('bot_create.need_credential'), type: 'fail' })
        return
      }
      if (!this.form.name.trim()) {
        showToast({ message: this.$t('script_strategy.name_required'), type: 'fail' })
        return
      }
      const initialCapital = Number(this.form.initialCapital)
      if (!Number.isFinite(initialCapital) || initialCapital < 1 || initialCapital > 1000000000) {
        showToast({ message: this.$t('script_strategy.capital_required'), type: 'fail' })
        return
      }
      if (this.form.equityStopLossEnabled && !(Number(this.form.equityStopLossPct) > 0 && Number(this.form.equityStopLossPct) <= 1)) {
        showToast({ message: this.$t('script_strategy.equity_stop_loss_required'), type: 'fail' })
        return
      }
      if (this.form.equityTakeProfitEnabled && !(Number(this.form.equityTakeProfitPct) > 0 && Number(this.form.equityTakeProfitPct) <= 10)) {
        showToast({ message: this.$t('script_strategy.equity_take_profit_required'), type: 'fail' })
        return
      }
      if (this.form.executionMode === 'live' && this.requiresDirectionMode && !this.effectiveDirectionMode) {
        showToast({ message: this.$t('script_strategy.direction_mode_required'), type: 'fail' })
        return
      }
      this.submitting = true
      try {
        if (!(await this.persistRuntimeSource())) return
        if (this.isEditMode) {
          await strategyApi.update(this.editId, this.payload())
          showToast({ message: this.$t('bot_create.update_success'), type: 'success' })
        } else {
          await strategyApi.create(this.payload())
          showToast({ message: this.$t('bot_create.create_success'), type: 'success' })
        }
        this.$router.replace('/trading')
      } catch (error) {
        const body = error?.response?.data
        const reason = strategySaveError(
          body?.msg || error?.backendMessage,
          body?.data?.deployment || error?.deployment,
          key => this.$t(key)
        )
        showToast({
          message: reason || error?.localizedMessage || error?.message || this.$t('strategyV2.saveFailed'),
          className: 'strategy-save-error-toast',
          duration: 6000,
          type: 'fail'
        })
      } finally {
        this.submitting = false
      }
    }
  }
})
</script>

<style scoped src="./running-create.css"></style>
