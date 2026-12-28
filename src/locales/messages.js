import equityResearch from './equity-research.js'
import runTools from './run-tools.js'
import { assetLabels } from './asset-overview.js'
import dingerMessages from './dinger-chart.js'
import manualOrderMessages from './manual-order.js'
import creditTopup from './credit-topup.js'
import forthrightMessages from './forthright.js'
import zhCN from './zh-CN.js'
import zhTW from './zh-TW.js'
import enUS from './en-US.js'
import jaJP from './ja-JP.js'
import koKR from './ko-KR.js'
import professionalReport from './professional-report.js'
import v2 from './v2.js'
import audit from './audit.js'
import accountUi from './account-ui.js'
import profileDetail from './profile-detail.js'
import aiChat from './ai-chat.js'
import researchHome from './research-home.js'
import aiParity from './ai-parity.js'
import homeDesign from './home-design.js'
import pagination from './pagination.js'
import marketDesign from './market-design.js'
import strategyRuntime from './strategy-runtime.js'
import liveDetail from './live-detail.js'
import reviewChat from './review-chat.js'
import appearance from './appearance.js'
import membership from './membership.js'
import chartWorkspace from './chart-workspace.js'
import completeness from './completeness.js'
import referralRewards from './referral-rewards.js'
import exchangeAccountErrors from './exchange-account-errors.js'
import quickTradeProtection from './quick-trade-protection.js'
import accountSyncMessages from './account-sync.js'
import brokerMobile, { brokerAccountMessages } from './broker-mobile.js'
import mobileParity from './mobile-parity.js'
import strategyLaunch from './strategy-launch.js'
import authErrors from './auth-errors.js'
import localModels from './local-models.js'

const expandKeys = (messages) => {
  const result = {}
  for (const [key, value] of Object.entries(messages)) {
    const parts = key.split('.')
    let target = result
    for (const part of parts.slice(0, -1)) target = target[part] ||= {}
    target[parts.at(-1)] = value
  }
  return result
}

const mergeLocale = (base, addition) => {
  const result = { ...base }
  for (const [key, value] of Object.entries(addition || {})) {
    result[key] = value && typeof value === 'object' && !Array.isArray(value)
      ? mergeLocale(base?.[key] || {}, value)
      : value
  }
  return result
}

const withExchangeAccountErrors = (base, locale) => mergeLocale(
  mergeLocale(base, expandKeys(exchangeAccountErrors[locale])),
  expandKeys(brokerAccountMessages[locale])
)

const buildLocale = (base, locale) => {
  let result = mergeLocale(withExchangeAccountErrors(base, locale), expandKeys(forthrightMessages[locale]))
  result = mergeLocale(result, expandKeys(dingerMessages[locale]))
  result = mergeLocale(result, expandKeys(quickTradeProtection[locale]))
  result = mergeLocale(result, expandKeys(accountSyncMessages[locale]))
  result = mergeLocale(result, {
    professional_report: professionalReport[locale],
    auth_errors: authErrors[locale],
    local_models: localModels[locale],
    broker_mobile: brokerMobile[locale],
    v2: v2[locale],
    audit: audit[locale],
    account_ui: accountUi[locale],
    profile_detail: profileDetail[locale],
    referral_rewards: referralRewards[locale],
    live_detail: liveDetail[locale],
    appearance: appearance[locale],
    membership: membership[locale],
    creditTopup: creditTopup[locale],
    chart_workspace: chartWorkspace[locale],
    ai_chat: { ...aiChat['en-US'], ...aiChat[locale] },
    research_home: researchHome[locale],
    ai_parity: aiParity[locale],
    home_design: homeDesign[locale],
    pagination: pagination[locale],
    market_design: marketDesign[locale]
  })
  result = mergeLocale(result, expandKeys(equityResearch[locale]))
  result = mergeLocale(result, expandKeys(reviewChat[locale]))
  result = mergeLocale(result, expandKeys(manualOrderMessages[locale]))
  result = mergeLocale(result, expandKeys(strategyRuntime[locale]))
  result = mergeLocale(result, expandKeys(mobileParity[locale]))
  result = mergeLocale(result, expandKeys(strategyLaunch[locale]))
  return mergeLocale(result, {
    assetHome: assetLabels(locale),
    runTools: runTools(locale),
    v2: { profile: { pointsMember: creditTopup[locale].pageTitle } },
    profile: {
      credits_recharge: creditTopup[locale].pageTitle,
      credits_recharge_desc: creditTopup[locale].pageDescription
    }
  })
}

export const messages = {
  'zh-CN': buildLocale(zhCN, 'zh-CN'),
  'zh-TW': buildLocale(mergeLocale(zhTW, expandKeys(completeness['zh-TW'])), 'zh-TW'),
  'en-US': buildLocale(enUS, 'en-US'),
  'ja-JP': buildLocale(mergeLocale(jaJP, expandKeys(completeness['ja-JP'])), 'ja-JP'),
  'ko-KR': buildLocale(mergeLocale(koKR, expandKeys(completeness['ko-KR'])), 'ko-KR')
}
