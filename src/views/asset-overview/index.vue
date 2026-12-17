<template>
  <div class="asset-home handheld v2-page" @keydown.esc="full = false">
    <div class="canvas">
      <WorkspaceHeader :title="$t('v2.nav.strategy')">
        <template #title>
          <span class="brand-wordmark"><img src="@/assets/brand-mark.png" alt="" />{{ $t('common.app_name') }}</span>
        </template>
        <template #actions>
          <div v-if="state && accounts.length" class="switch scope-switch">
            <select :value="Number(paper)" :disabled="!mixed" :aria-label="tr('mode')" @change="switchScope($event.target.value === '1')">
              <option v-for="item in summaries" :key="String(item.paper)" :value="Number(item.paper)">
                {{ tr(item.paper ? 'signal' : 'live') }} · {{ counts[Number(item.paper)] }}
              </option>
            </select>
          </div>
          <button type="button" class="workspace-header-action" :disabled="loading" :aria-label="tr('refresh')" @click="refreshHome"><van-loading v-if="loading" size="19" /><van-icon v-else name="replay" /></button>
          <button type="button" class="workspace-header-action" :aria-label="$t('profile.notifications')" @click="$router.push('/profile/notifications')"><van-icon name="bell" /></button>
        </template>
      </WorkspaceHeader>
      <template v-if="state && (welcome || accounts.length)">
        <PortfolioWelcome
          v-if="welcome || emptyScope"
          :connected="!welcome"
          :busy="loading"
          :tr="tr"
          @connect="go('manage')"
          @entry="startHolding(false)"
          @picture="startHolding(false); selectEntryTab(true)" />
        <section v-else-if="summary" class="net-worth">
          <div class="worth-label">
            {{ tr('briefTotal') }} ·
            <select v-model="ccy" :aria-label="tr('currency')">
              <option v-for="c in currencies" :key="c">{{ c }}</option>
            </select>
            <button class="icon" type="button" :aria-label="tr(hidden ? 'show' : 'hide')" @click="hidden = !hidden"><van-icon :name="hidden ? 'closed-eye' : 'eye-o'" /></button>
          </div>
          <button type="button" class="total-amount" :aria-label="tr('performance') + ' · ' + money(totals.total)" @click="jump('performance')">
            {{ !hidden && ccy === 'USD' && Number.isFinite(totals.total) ? '$' : '' }}{{ money(totals.total) }}
          </button>
          <div v-if="totals.missing?.length || accountsWithIssues.length || summary.marginMissing" class="worth-warning">{{ balanceWarning }}</div>
          <div class="today-result">
            <span class="today-values">
              <span>{{ tr(todayChange ? 'today' : 'profit') }}</span>
              <strong :class="tint(todayChange ? todayChange.pnl : summary.pnl)">{{ !hidden && (todayChange ? todayChange.pnl : summary.pnl) > 0 ? '+' : '' }}{{ money(todayChange ? todayChange.pnl : summary.pnl) }}</strong>
              <strong v-if="todayChange && Number.isFinite(todayChange.return_ratio)" :class="tint(todayChange.return_ratio)">{{ !hidden && todayChange.return_ratio > 0 ? '+' : '' }}{{ pct(todayChange.return_ratio) }}</strong>
            </span>
            <span v-if="!hidden && curveCaption" class="curve-change">
              {{ tr('valuationChange') }}
              <strong :class="tint(curveCaption.change)">{{ curveCaption.change > 0 ? '+' : '' }}{{ fmt(curveCaption.change) }} USD</strong>
            </span>
          </div>
          <template v-if="!hidden">
            <template v-if="curveCaption">
              <ValueTrend :points="homeCurve" :change="curveCaption.change" :label="tr('valueTrend')" />
              <div class="curve-caption">
                <span>{{ curveCaption.start }}</span>
                <span>{{ curveCaption.label }}</span>
                <span>{{ curveCaption.end }}</span>
              </div>
            </template>
            <p v-else class="history-empty">{{ tr('waitingHistory') }}</p>
            <div class="horizons" role="group" :aria-label="tr('period')">
              <button v-for="k in ['day','week','month','quarter','year','all']" :key="k" type="button"
                :aria-pressed="homePeriod === k" @click="homePeriod = k">{{ tr(k) }}</button>
            </div>
          </template>
        </section>
        <PortfolioBrief
          v-if="state && accounts.length && currentReport"
          :key="String(paper)"
          :report-time="reportTime"
          :paper="paper"
          :busy="loading"
          :report="currentReport"
          :positions="positions"
          @settings="open('settings')"
          :locale="locale"
          @locate="showAccount('', $event)"
          :tr="tr"
          :time="reportTimestamp"
          @ask="askBrief" />
        <section v-if="summary && summary.count" class="holding-preview">
          <header>
            <h2>{{ tr('myHoldings') }} <small>{{ fmt(summary.count, 0) }}</small></h2>
            <button type="button" class="link" @click="showAccount('')">{{ tr('viewAll') }} <van-icon name="arrow" /></button>
          </header>
          <button v-for="{row, points, delta, quoted} in topHoldings" :key="JSON.stringify([row.account, row.id, row.symbol, row.side])"
            type="button" class="preview-position" @click="open('holding', { position: row, points, delta, quoted })">
            <AssetLogo :asset="row" />
            <span class="preview-name"><b>{{ row.symbol }}</b><small>{{ row.name || row.owner }}</small></span>
            <ValueTrend v-if="!hidden && points.length > 1" mini :points="points" :change="delta" />
            <span v-else></span>
            <span class="preview-price">
              <b :class="tint(delta)">{{ quotePrice(row.marketQuote?.price ?? row.mark) }}</b>
              <small v-if="!hidden && delta != null" :class="tint(delta)">
                {{ quoted ? '' : tr('recentDay') }} {{ delta > 0 ? '+' : '' }}{{ pct(delta) }}
              </small>
              <small v-else>{{ row.currency }}</small>
            </span>
          </button>
        </section>
        <div class="asset-actions">
          <button v-if="welcome || emptyScope" type="button" @click="go('research')">
            <AssetActionIcon name="review" />{{ tr('research') }}
          </button>
          <button v-else type="button" :disabled="!analysisAccounts.length || state.pending" @click="reviewPortfolio">
            <AssetActionIcon name="review" />{{ tr('quickReview') }}
          </button>
          <button v-if="welcome" type="button" :disabled="loading" @click="startHolding(true)">
            <AssetActionIcon name="practice" />{{ tr('quickPractice') }}
          </button>
          <button v-else type="button" @click="open('settings')"><AssetActionIcon name="report" />{{ tr('dailyEntrySettings') }}</button>
          <button type="button" @click="welcome ? jump('watchlist') : go('manage')">
            <AssetActionIcon :name="welcome ? 'watch' : 'connect'" />{{ tr(welcome ? 'watchlist' : 'quickConnect') }}
          </button>
          <button v-if="welcome" type="button" @click="go('chart')">
            <AssetActionIcon name="chart" />{{ tr('chart') }}
          </button>
          <button v-else type="button" class="quick-add" :disabled="loading" @click="open('save')">
            <AssetActionIcon name="add" />{{ tr('addPosition') }}
          </button>
          <button v-if="marketplaceEnabled" class="quick-catalog" type="button" @click="go('catalog')">
            <AssetActionIcon name="market" />{{ tr('quickCatalog') }}
          </button>
        </div>
        <div v-if="summary && !emptyScope" class="summary card">
          <div>
            <small>{{ tr('positionCount') }}</small>
            <strong>{{ fmt(summary.count,0) }}</strong>
          </div>
          <div>
            <small>{{ tr('profit') }}<metric-hint v-if="summary.unknown" :label="tr('profit')" :text="tr('unknown')" /></small>
            <strong :class="tint(summary.pnl)">{{ money(summary.pnl) }}</strong>
          </div>
          <div>
            <small>{{ tr('cash') }}<metric-hint v-if="summary.marginMissing" :label="tr('cash')" :text="tr('marginNote')" caution /></small>
            <strong>{{ money(summary.cash) }}</strong>
          </div>
          <div>
            <small>{{ tr('exposure') }}<metric-hint :label="tr('exposure')" :text="tr('contractNote')" /></small>
            <strong>{{ money(summary.exposure) }}</strong>
          </div>
        </div>
      </template>
      <MarketPulse ref="markets" />
      <div v-if="!state && issueKey" class="line">
        <button type="button" @click="run()">{{ $t('v2.common.retry') }}</button>
        <button type="button" class="link" @click="jump('watchlist')">{{ tr('watchlist') }}</button>
      </div>
      <p v-if="missingMarks && !modal" class="warn" role="status">{{ tr('unpriced') }} · {{ missingMarks }} · {{ tr('priceTip') }}</p>
      <p v-else-if="marksFailed && !modal" class="warn" role="status">{{ tr('mark') }} · {{ tr('syncFailed') }}</p>
      <p v-if="issueKey && !modal" class="warn" role="alert">{{ tr(issueKey) }}</p>
      <div v-if="!state && loading" class="empty">{{ tr('loading') }}</div>
      <template v-if="state">
        <p v-if="ccy !== 'USD' && snap.at && (!snap.rates || !snap.rates[ccy] || snap.fxTime !== snap.at)" class="warn">{{ tr('missingFx') }}</p>
        <small v-if="accounts.length && state.pending && !pendingFlow" role="status">{{ tr('previousData') }}</small>
        <section v-if="!accounts.length && syncing" class="card empty" role="status">
          <b>{{ tr('pending') }}</b><small>{{ tr('credential') }} · {{ state.credentials.length }}</small>
        </section>
        <template v-if="accounts.length">
          <div v-if="!hidden" class="grid">
            <section class="card balances">
              <div class="balance-heading">
                <h2>
                  <button type="button" :aria-expanded="!balancesCollapsed" aria-controls="account-balances"
                    @click="balancesCollapsed = !balancesCollapsed">
                    <span class="balance-title">
                      <span>{{ tr('byAccount') }}</span>
                      <span class="balance-toggle">
                        <span v-if="balancesCollapsed">({{ analysisAccounts.length }})</span>
                        <span v-else>{{ ccy }}</span>
                        <van-icon :name="balancesCollapsed ? 'arrow-down' : 'arrow-up'" aria-hidden="true" />
                      </span>
                    </span>
                    <span v-if="balancesCollapsed && accountsWithIssues.length" class="balance-issues">{{ tr('balanceIssues', { count: accountsWithIssues.length }) }}</span>
                  </button>
                </h2>
                <button type="button" class="link scope-link" @click="open('scope')">{{ tr('manageAccounts') }}</button>
              </div>
              <div v-show="!balancesCollapsed" id="account-balances" class="balance-list">
                <div v-for="a in analysisAccounts" :key="a.id" class="balance-entry">
                  <button
                    :class="{ selected: filter === a.id }"
                    :aria-pressed="filter === a.id"
                    @click="showAccount(a.id)">
                    <span class="provider-name"><ExchangeLogo v-if="providers.get(a.id)" :exchange="providers.get(a.id)" :size="17" />{{ accountLabel(a) }} <span class="scope-tag" :class="{simulated:a.paper}">{{ tr(a.paper?'signal':'live') }}</span></span>
                    <small :class="{ attention: hasBalanceIssue(a) }">{{ tr(accountStatus(a)) }}</small>
                    <b>{{ money(a.total) }}</b>
                  </button>
                  <button type="button" class="account-gear" :aria-label="tr('manageAccounts')+' · '+accountLabel(a)" :title="tr('manageAccounts')" @click="manageAccount(a)">
                    <van-icon name="setting-o" />
                  </button>
                </div>
              </div>
            </section>

            <section v-if="!emptyScope" class="card">
              <div class="line"><h2>{{ tr('allocation') }}<metric-hint :label="tr('allocation')" :text="tr('totalHint')" /></h2><select v-model="dimension" :aria-label="tr('allocation')"><option v-for="k in ['category','market','currency','owner','sector','region','group']" :key="k" :value="k">{{ tr(k==='owner'?'account':k) }}</option></select></div>
              <AllocationRing
                v-if="allocation.length"
                :key="dimension + ':' + paper"
                :items="allocation"
                :group-label="tr('groups')"
                :pct="pct" />
              <div v-else class="empty">{{ tr('noData') }}</div>
            </section>
          </div>
        </template>
      </template>
      <section v-if="state || tab==='watchlist'" ref="workspace" class="card workspace" :class="{compact:welcome || (state && emptyScope)}">
        <div v-if="!welcome" class="detail-heading">
          <button type="button" :aria-label="tr('title')" @click="$el.scrollIntoView({block:'start'})"><van-icon name="arrow-left" /></button>
          <h2>{{ tr(tab) }}</h2>
          <button type="button" v-if="tab === 'holdings'" :disabled="loading" :aria-label="tr('addPosition')" @click="open('save')"><van-icon name="plus" /></button>
        </div>
        <nav class="asset-tabs" v-if="!welcome" :style="{gridTemplateColumns: 'repeat('+tabs.length+',minmax(0,1fr))'}">
          <button v-for="k in tabs" :key="k" :aria-label="tr(k)" :aria-pressed="tab===k" @click="tab=k">
            {{ tr('shortTabs.'+k) }}
          </button>
        </nav>
        <div v-if="welcome && (scopeAccounts.length || available.length || state.legacyCount || book.daily || book.paperNotifications?.daily)" class="line">
          <button type="button" class="link" @click="open('scope')">{{ tr('manageAccounts') }} ↗</button>
        </div>
        <AssetWatchlist v-if="welcome || tab==='watchlist'" ref="watchlist">
          <h2 v-if="welcome">{{ tr('watchlist') }}</h2>
        </AssetWatchlist>
        <template v-else-if="state">
          <div v-if="accounts.length && tab==='journal'" class="line analysis-bar">
            <div v-if="fillAccounts.length" class="switch">
              <button :aria-pressed="!cashLog" :class="{on:!cashLog}" @click="cashLog=false; flowSaved=false">{{ tr('fills') }}</button>
              <button :aria-pressed="cashLog" :class="{on:cashLog}" @click="cashLog=true">{{ tr('cashLog') }}</button>
            </div>
            <button v-if="effective.length" class="flow-action link" :disabled="loading || state.pending" @click="open('flow')">＋ {{ tr('flow') }}</button>
          </div>
          <template v-if="accounts.length && tab==='holdings'">
            <div v-if="!emptyScope" class="line filters">
              <div class="row">
                <input v-model="search" type="search" :placeholder="tr('search')" :aria-label="tr('search')" />
                <select v-model="filter" :aria-label="tr('account')">
                  <option value="">{{ tr('allAccounts') }}</option>
                  <option v-for="a in analysisAccounts" :key="a.id" :value="a.id">{{ accountLabel(a) }} · {{ tr(a.paper?'signal':'live') }}</option>
                </select>
                <select v-if="portfolios.length" v-model="portfolio" :aria-label="tr('group')">
                  <option value="">{{ tr('group') }}</option>
                  <option v-for="name in portfolios" :key="name">{{ name }}</option>
                </select>
              </div>
              <div class="row holding-tools">
                <div class="position-mode">
                  <button :aria-pressed="!aggregate" @click="aggregate=false">{{ tr('bySource') }}</button>
                  <button :aria-pressed="aggregate" @click="aggregate=true">{{ tr('aggregate') }}</button>
                </div>
                <div class="holding-actions">
                  <button class="link" :disabled="loading" @click="open('import')">{{ tr('import') }}</button>
                  <button v-if="!mixed && effective.length" class="link" :disabled="loading || state.pending" @click="open('flow')">{{ tr('flow') }}</button>
                </div>
              </div>
            </div>
            <div v-if="sections.length" class="categories">
              <button :aria-pressed="!category" @click="category = ''">{{ tr('all') }} <span>{{ rowCount }}</span></button>
              <button v-for="s in sections" :key="s.type" :aria-pressed="category===s.type" @click="category=s.type">{{ typeLabel(s.type) }} <span>{{ s.rows.length }}</span></button>
            </div>
            <div v-if="emptyScope" class="line empty-tools">
              <button type="button" :disabled="loading" @click="open('import')">{{ tr('import') }}</button>
              <button v-if="effective.length" type="button" :disabled="loading" @click="open('flow')">＋ {{ tr('flow') }}</button>
            </div>
            <div v-else-if="!visibleSections.length" class="empty">
              {{ tr(syncing ? 'pending' : positions.length ? 'noMatch' : 'noData') }}
              <button v-if="positions.length" class="link" @click="filter=''; category=''; search=''; portfolio=''">{{ tr('clearFilters') }}</button>
            </div>
            <PagedRows
              v-else
              :key="holdingPageKey"
              v-slot="{ items }"
              :rows="visibleSections"
              grouped
              :size="10"
              :tr="tr">
              <HoldingList :sections="items" :aggregate="aggregate" :hidden="hidden" :ccy="ccy"
                :tr="tr" :label="label" :type-label="typeLabel" :type-color="typeColor"
                :money="money" :fmt="fmt" :tint="tint" :quote-info="quoteInfo"
                :recent="priceSamples" :quote-price="quotePrice" :pct="pct" @action="holdingAction" />
            </PagedRows>
          </template>
          <template v-if="tab==='performance'">
            <button v-if="hidden" @click="hidden=false">{{ tr('show') }}</button>
            <template v-else>
              <section class="analysis-card performance-grid">
                <div class="performance-head">
                  <div class="switch performance-tabs" role="group" :aria-label="tr('performance')">
                    <button v-for="view in ['trend','calendar']" :key="view" type="button"
                      :aria-pressed="performanceView===view" :class="{on:performanceView===view}"
                      @click="performanceView=view">{{ tr(view) }}</button>
                  </div>
                  <metric-hint :key="performanceView" :label="tr(performanceView)"
                    :text="tr(performanceView==='trend' ? 'fxNote' : paper ? 'paperCalendar' : 'liveCalendar')" />
                </div>
                <template v-if="performanceView==='trend'">
                  <section class="performance-chart">
                    <div class="line">
                      <div class="switch"><button v-for="k in ['return','drawdown']" :key="k" :aria-pressed="mode===k" :class="{on:mode===k}" @click="mode=k">{{ tr(k) }}</button></div>
                      <select v-if="mode==='return'" v-model="benchmark" :aria-label="tr('relative')"><option value="">{{ tr('none') }}</option><option>SPY</option><option>BTC</option></select>
                      <select v-model="period" :aria-label="tr('period')"><option v-for="k in periods" :key="k" :value="k">{{ tr(k) }}</option></select>
                    </div>
                    <PortfolioChart v-if="stats.series.length>1" :series="stats.series" :mode="mode" :benchmark="benchmark" :locale="locale" :label="tr(mode)" />
                    <div v-else class="empty plot-placeholder"><b>{{ tr('emptyChart') }}</b><small>{{ tr('history') }}</small></div>
                  </section>
                  <div class="summary">
                    <div><small>{{ tr('gain') }} · USD</small><strong :class="tint(stats.gain)">{{ fmt(stats.gain) }}</strong></div>
                    <div><small>TWR</small><strong :class="tint(stats.twr)">{{ pct(stats.twr) }}</strong></div>
                    <div><small>XIRR</small><strong>{{ pct(stats.irr) }}</strong></div>
                    <div><small>{{ tr('drawdown') }}</small><strong>{{ pct(stats.drawdown) }}</strong></div>
                  </div>
                </template>
                <ReturnCalendar
                  v-show="performanceView==='calendar'"
                  :history="paper ? (snap.paperDays || []) : state.history"
                  :paper-history="paper ? state.paperHistory : undefined"
                  :paper="paper"
                  :live-month="paper ? null : liveMonth"
                  :now="now"
                  :locale="locale"
                  :tr="tr" />
              </section>
              <h2 class="contribution-heading">{{ tr('contribution') }} <span>USD</span></h2>
              <PagedRows :key="'pnl-'+paper" v-slot="{ items }" :rows="comparison" :size="10" :tr="tr">
                <article v-for="r in items" :key="r.name" class="line contribution">
                  <div><b>{{ r.name.slice(r.name.indexOf(':') + 1) }}</b><small>{{ label(r.name.split(':')[0]) }}</small></div>
                  <span :class="tint(r.pnl)">{{ fmt(r.pnl) }}</span>
                </article>
              </PagedRows>
            </template>
          </template>
          <template v-if="tab==='journal'">
            <RecentFills
              v-if="!cashLog && fillAccounts.length"
              :key="String(paper)"
              :accounts="fillAccounts"
              :scope="paper?'paper':'live'"
              :tr="tr"
              :fmt="fmt"
              :account-label="accountLabel"
              :locale="locale" />
            <template v-else>
              <p v-if="flowSaved" role="status" class="plus">{{ tr('flowSaved') }} {{ pendingFlow ? tr('refreshingFlow') : '' }}</p>
              <p class="flow-note">{{ tr('flowPurpose') }}</p>
              <PagedRows
                :key="'journal-'+paper+'-'+state.version"
                v-slot="{ items }"
                :rows="journal"
                :scope="state.journalPaging ? (paper ? 'paper' : 'live') : ''"
                :tr="tr">
                <p v-if="!items.length" class="empty-journal">{{ tr('emptyJournal') }}</p>
                <article v-for="(event,i) in items" :key="i" class="line activity">
                  <div><b>{{ label(event.action || event.op) }}</b> <span>{{ activityName(event) }}</span></div>
                  <time>{{ time(event.at) }}</time>
                  <b v-if="event.amount">{{ hidden ? '' : ['withdraw','fee'].includes(event.action) ? '−' : event.action==='transfer' ? '' : '+' }}{{ fmt(event.amount,8) }} {{ event.currency }}</b>
                  <b v-else-if="event.before || event.after">{{ fmt(event.before && event.before.quantity,8) }} → {{ fmt(event.after && event.after.quantity,8) }}</b>
                  <b v-else-if="event.count">{{ event.count }}</b>
                </article>
              </PagedRows>
            </template>
          </template>
        </template>
      </section>
      <dialog v-if="modal" ref="dialog" aria-labelledby="asset-head" @cancel.prevent="!loading && close()">
        <section v-if="modal==='holding'" class="holding-sheet">
          <header class="line">
            <h2 id="asset-head"><AssetLogo :asset="form.position" />{{ form.position.symbol }}</h2>
            <button type="button" class="icon" :aria-label="tr('close')" @click="close"><van-icon name="cross" /></button>
          </header>
          <small>{{ form.position.owner }} · {{ label(form.position.market) }} · {{ tr(form.position.side === 'short' ? 'short' : 'long') }}</small>
          <div class="holding-price">
            <b :class="tint(form.delta)">{{ quotePrice(form.position.marketQuote?.price ?? form.position.mark) }}</b> {{ form.position.currency }}
            <span v-if="!hidden && form.delta != null" :class="tint(form.delta)">
              {{ form.quoted ? '' : tr('recentDay') }} {{ form.delta > 0 ? '+' : '' }}{{ pct(form.delta) }}
            </span>
          </div>
          <small v-if="!hidden">
            <template v-if="form.position.marketQuote">{{ tr(form.position.contract ? 'markPrice' : 'valuationPrice') }} {{ quotePrice(form.position.mark) }} · </template>
            {{ quoteInfo(form.position) }}
          </small>
          <ValueTrend v-if="!hidden && form.points.length > 1" :points="form.points" :change="form.delta" :currency="form.position.currency || ''" quote :label="tr('recentDay')" />
          <dl>
            <div><dt>{{ tr('quantity') }}</dt><dd>{{ fmt(form.position.quantity, 8) }}</dd></div>
            <div><dt>{{ tr('cost') }} · {{ form.position.currency }}</dt><dd>{{ quotePrice(form.position.cost) }}</dd></div>
            <div><dt>{{ tr(form.position.contract ? 'notional' : 'value') }} · {{ ccy }}</dt><dd>{{ money(form.position.contract ? form.position.notional : form.position.value) }}</dd></div>
            <div><dt>{{ tr('profit') }} · {{ ccy }}</dt><dd :class="tint(form.position.pnl)">{{ money(form.position.pnl) }}</dd></div>
          </dl>
          <section v-if="holdingStories.length" class="holding-stories">
            <strong>{{ tr('holdingNews') }}<template v-if="currentReport.at"> · {{ reportTimestamp(currentReport.at) }}</template></strong>
            <p v-for="(story,i) in holdingStories" :key="i">{{ story }}</p>
          </section>
          <div v-if="form.position.editable && !hidden" class="row">
            <button type="button" class="link" @click="holdingAction('edit', form.position)">{{ tr('edit') }}</button>
            <button type="button" class="link minus" @click="holdingAction('delete', form.position)">{{ tr('delete') }}</button>
          </div>
          <footer v-if="markets.slice(0,6).includes(form.position.market)">
            <button type="button" @click="holdingAction('chart', form.position)">{{ tr('chart') }}</button>
            <button type="button" class="primary" @click="holdingAction('research', form.position)">{{ tr('research') }}</button>
          </footer>
        </section>
        <section v-else-if="modal==='scope'" class="scope-manager">
          <div class="line">
            <h2 id="asset-head">{{ tr('manageAccounts') }}<metric-hint :label="tr('scope')" :text="tr('dedup')" /></h2>
            <button type="button" class="icon" :aria-label="tr('close')" :disabled="loading" @click="close">×</button>
          </div>
          <div class="scope-body">
            <div class="row">
              <button v-if="available.length" @click="open('account',{ kind:'api', credential:available[0].id, name:available[0].name || available[0].exchange_id, paper:false })">{{ tr('restore') }}</button>
              <button class="primary" @click="go('manage')">{{ tr('manage') }} ↗</button>
              <button @click="open('account')">＋ {{ tr('newManual') }}</button>
            </div>
            <article v-for="a in scopeAccounts" :key="a.id" class="scope-account">
              <div><b>{{ accountLabel(a) }}</b><template v-if="accountLabel(a) !== label(a.kind)"> · {{ label(a.kind) }}</template> {{ a.group }} <span v-if="a.enabled || a.kind==='manual'" class="scope-tag" :class="{simulated:paperAccount(a)}">{{ tr(paperAccount(a)?'signal':'live') }}</span>
                <small v-if="a.kind==='manual'">{{ tr(a.enabled ? 'manual' : 'excluded') }} · {{ tr('accountEntries',{count:manualCounts.get(a.id)||0}) }}</small>
                <small v-else>{{ tr(a.enabled ? accountStatus(a) : 'excluded') }} · {{ time(observed(a).observed) }}</small></div>
              <small v-if="observed(a).marginUSD!=null">{{ tr('marginEquity') }} · {{ money(observed(a).marginUSD) }} {{ ccy }}</small>
              <small v-else-if="Math.abs(observed(a).residual)>0.01">{{ tr('residual') }} · {{ money(observed(a).residual) }}</small>
              <div class="row">
                <button v-if="a.kind==='api'" class="link" @click="manageAccount(a)">{{ tr('manage') }} ↗</button>
                <button v-if="a.enabled && a.kind==='manual'" @click="open('save',{account:a.id})">＋ {{ tr('addPosition') }}</button>
                <button @click="open('rename',{id:a.id,name:a.name,group:a.group})">{{ tr('edit') }}</button>
                <button :disabled="loading" @click="run('toggle',{id:a.id})">{{ tr(a.enabled?'disable':'enable') }}</button>
                <button class="link minus" :disabled="loading" @click="open('removeAccount',{id:a.id,name:a.name,kind:a.kind,paper:paperAccount(a)})">{{ tr('removeAccount') }}</button>
              </div>
            </article>
            <article v-if="state.legacyCount" class="line"><b>{{ tr('legacy') }} · {{ state.legacyCount }}</b><button :disabled="loading" @click="run('legacy')">{{ tr(book.legacy?'disable':'enable') }}</button></article>
            <p v-if="issueKey" class="warn" role="alert">{{ tr(issueKey) }}</p>
          </div>
        </section>
        <form v-else @submit.prevent="submit">
          <div class="line"><h2 id="asset-head">{{ tr(modal==='settings'? 'dailyEntry' : modal==='save'?(form.id?'edit':'addPosition'):modal==='account'?(form.kind==='api'?'restore':'newManual'):modal) }}</h2>
            <button type="button" class="icon" :disabled="loading" :aria-label="tr('close')" @click="close">×</button></div>
          <div class="form-scroll">
            <fieldset :disabled="loading">
              <template v-if="modal==='account' || modal==='rename'">
                <label>{{ tr('name') }}<input v-model.trim="form.name" required maxlength="64"/></label>
                <label>{{ tr('group') }}<input v-model.trim="form.group" maxlength="64" :placeholder="tr('optional')"/></label>
                <template v-if="form.kind==='api'">
                  <label>{{ tr('credential') }}<select v-model="form.credential" required @change="form.name = bindingName(form.credential)"><option value="" disabled>—</option><option v-for="a in available" :key="a.id" :value="a.id">{{ a.exchange_id }} · {{ a.name }}</option></select></label>
                  <button type="button" class="link" @click="go('manage')">{{ tr('manage') }} ↗</button>
                  <label v-if="manual.length">{{ tr('replace') }}<select v-model="form.replace"><option value="">{{ tr('none') }}</option><option v-for="a in manual" :key="a.id" :value="a.id">{{ a.name }}</option></select></label>
                  <small>{{ tr('dedup') }}</small>
                </template>
                <label v-if="modal==='account' && form.kind==='manual'" class="check"><input v-model="form.paper" type="checkbox"/>{{ tr('paper') }}</label>
              </template>
              <div
                v-if="addingPosition"
                class="entry-tabs"
                role="tablist"
                :aria-label="tr('addPosition')"
                @keydown.left.prevent="selectEntryTab(!picture)"
                @keydown.right.prevent="selectEntryTab(!picture)">
                <button
                  v-for="(key,i) in ['manualAction','screenshotTab']"
                  :id="'entry-'+key"
                  :key="key"
                  type="button"
                  role="tab"
                  :aria-controls="'entry-panel-'+key"
                  :aria-selected="picture===!!i"
                  :tabindex="picture===!!i ? 0 : -1"
                  @click="selectEntryTab(!!i)">{{ tr(key) }}</button>
              </div>
              <template v-if="['save','import','flow'].includes(modal)">
                <div v-if="!mixed && (modal==='save' || modal==='import') && !form.id" class="switch">
                  <button v-for="(k,i) in ['live','signal']" :key="k" type="button" :aria-pressed="paper===!!i" :class="{on:paper===!!i}" @click="switchEntry(!!i)">{{ tr(k) }}</button>
                </div>
                <div v-else class="entry-scope">
                  <b v-if="addingPosition && writable.length===1">{{ accountLabel(writable[0]) }} · {{ tr(paper ? 'signal' : 'live') }}</b>
                  <b v-else>{{ tr(paper ? 'paper' : 'actual') }}</b> · {{ tr('manualNote') }}
                </div>
                <label v-if="form.newAccount!==undefined">{{ tr('name') }}<input v-model.trim="form.newAccount" required maxlength="64"/></label>
                <label v-else-if="!addingPosition || !mixed || writable.length!==1">{{ tr('account') }}<select v-model="form.account" required @change="issueKey=''; form.action='deposit'; form.to=''"><option v-for="a in modal==='flow'?effective:writable" :key="a.id" :value="a.id">{{ accountLabel(a) }} · {{ tr(paperAccount(a)?'signal':'live') }}</option></select></label>
              </template>
              <div
                v-if="modal==='save' && !picture"
                id="entry-panel-manualAction"
                :role="addingPosition ? 'tabpanel' : null"
                :aria-labelledby="addingPosition ? 'entry-manualAction' : null"
                class="fields">
                <label>{{ tr('market') }}<select v-model="form.market" @change="form.currency=({CNStock:'CNY',HKStock:'HKD',Crypto:'USDT'})[form.market]||'USD'"><option v-for="k in markets" :key="k" :value="k">{{ tr(k) }}</option></select></label>
                <label v-if="form.market==='Cash'">{{ tr('currency') }}<select v-model="form.currency"><option v-for="k in currencies" :key="k">{{ k }}</option></select></label>
                <label v-else>{{ tr('symbol') }}<input v-model.trim="form.symbol" required maxlength="44"/></label>
                <label :class="{wide:form.market==='Cash'}">{{ tr('quantity') }}<input v-model="form.quantity" type="number" step="any" min="0" inputmode="decimal" required/></label>
                <label v-if="form.market!=='Cash'">{{ tr('cost') }} · {{ form.currency }}<input v-model="form.cost" type="number" step="any" min="0" inputmode="decimal" :placeholder="tr('optional')"/></label>
                <small v-if="form.market!=='Cash'" class="wide">{{ ['Fund','Other'].includes(form.market) ? tr('unpriced') : tr('priceTip') }}</small>
                <details class="wide entry-options" :open="form.side==='short'">
                  <summary>{{ tr('entryOptions') }}</summary>
                  <div class="fields">
                    <template v-if="form.market!=='Cash'">
                      <label v-if="!quoteCurrencies[form.market] || quoteCurrencies[form.market]!==form.currency">{{ tr('currency') }}<select v-model="form.currency"><option v-for="k in currencies" :key="k">{{ k }}</option></select></label>
                      <label>{{ tr('side') }}<select v-model="form.side"><option v-for="k in ['long','short']" :key="k" :value="k">{{ tr(k) }}</option></select></label>
                      <label>{{ tr('sector') }}<input v-model.trim="form.sector" maxlength="64" :placeholder="tr('optional')"/></label>

                    </template>
                    <label>{{ tr('group') }}<input v-model.trim="form.group" maxlength="64" :placeholder="tr('optional')"/></label>
                    <label>{{ tr('date') }}<input v-model="form.date" type="date"/></label>
                    <label class="wide">{{ tr('note') }}<input v-model.trim="form.note" maxlength="256"/></label>
                  </div>
                </details>
              </div>
              <div
                v-if="importing"
                id="entry-panel-screenshotTab"
                :role="addingPosition ? 'tabpanel' : null"
                :aria-labelledby="addingPosition ? 'entry-screenshotTab' : null">
                <ImportReview
                  :tr="tr"
                  :image="image"
                  :consent="form.consent"
                  :picture="picture"
                  :rows="rows"
                  :preview="preview"
                  :busy="loading"
                  @file="upload"
                  @approve="form.consent=$event"
                  @read="run('extract')"
                  @remove="rows.splice($event,1)"
                  @edit="editImport"
                  @reset="resetImport" />
              </div>
              <template v-if="modal==='flow'">
                <small>{{ tr('flowNote') }}</small>
                <label>{{ tr('action') }}<select v-model="form.action"><option v-for="k in flowActions" :key="k" :value="k">{{ tr(k) }}</option></select></label>
                <label v-if="form.action==='transfer'">{{ tr('to') }}<select v-model="form.to" required><option value="" disabled>—</option><option v-for="a in effective.filter(a=>a.kind==='manual' && a.id!==form.account)" :key="a.id" :value="a.id">{{ a.name }}</option></select></label>
                <label>{{ tr('currency') }}<select v-model="form.currency"><option v-for="k in currencies" :key="k">{{ k }}</option></select></label>
                <label>{{ tr('amount') }}<input v-model="form.amount" type="number" required min="0" step="any" inputmode="decimal"/></label>
              </template>
              <template v-if="modal==='settings'">
                <section class="notice-group daily-group" aria-labelledby="daily-title">
                  <h3 id="daily-title">{{ tr('daily') }}</h3>
                  <div class="daily-options">
                    <label v-for="(prefs,i) in [form,form.paperNotifications]" :key="i" class="check" :class="{selected:prefs.daily}">
                      <input v-model="prefs.daily" type="checkbox" :aria-label="tr(i?'signal':'live')+' '+tr('daily')" :disabled="!counts[i] && !preferences[i].daily"/>
                      <span>{{ tr(i?'signal':'live') }} · {{ counts[i] }}</span>
                    </label>
                  </div>
                  <div class="report-clock">
                    <label>{{ tr('reportClock') }}<input v-model="form.reportTime" type="time" required/></label>
                    <label>{{ tr('reportZone') }}
                      <select v-model="form.reportTimeZone" required>
                        <option v-for="zone in reportZones" :key="zone" :value="zone">{{ zone }}</option>
                      </select>
                    </label>
                  </div>
                  <small v-if="nextReport" class="next-report" role="status">{{ tr('nextReport', { time: nextReport }) }}</small>
                  <small>{{ tr('dailyBilling') }}</small>
                  <label v-if="needsConsent" class="check daily-consent"><input v-model="form.consent" type="checkbox" required/>{{ tr('dailyConsent') }}</label>
                  <template v-if="!hidden">
                    <details v-for="(report,i) in reports" v-show="report.at" :key="i">
                      <summary>{{ tr(i?'signal':'live') }} · {{ tr('report') }} · {{ time(report.at) }}</summary>
                      <p class="report">{{ report.text || tr('unavailable') }}</p>
                    </details>
                  </template>
                </section>
                <section class="notice-group" aria-labelledby="channels-title">
                  <h3 id="channels-title">{{ tr('reportChannels') }}</h3>
                  <div class="daily-options channel-options">
                    <label
                      v-for="channel in channelOptions"
                      :key="channel.id"
                      class="check"
                      :class="{selected:form.reportChannels.includes(channel.id), unavailable:!channel.enabled}">
                      <input
                        v-model="form.reportChannels"
                        type="checkbox"
                        :value="channel.id"
                        :disabled="!channel.enabled && !form.reportChannels.includes(channel.id)"/>
                      <span>{{ tr('channel_' + channel.id) }}</span>
                    </label>
                  </div>
                  <small>{{ tr('channelHint') }}</small>
                </section>
              </template>
              <template v-if="modal==='removeAccount' && form.kind==='manual'">
                <b>{{ form.name }} · {{ tr(form.paper?'signal':'live') }}</b>
                <p>{{ tr('accountEntries',{count:removalRows.length}) }}</p>
                <template v-if="removalRows.length">
                  <ul class="removal-list">
                    <li v-for="r in removalRows" :key="r.id">{{ label(r.market) }} · {{ r.symbol }} · {{ fmt(r.quantity,8) }}</li>
                  </ul>
                  <label class="check"><input v-model="form.confirmPositions" type="checkbox" required/>{{ tr('removeEntries') }}</label>
                </template>
              </template>
              <p v-else-if="['removeAccount','delete'].includes(modal)">{{ form.name }} · {{ tr('confirm') }}</p>
              <label v-if="lastEntryAccount" class="check">
                <input v-model="form.removeEmptyAccount" type="checkbox"/>
                {{ tr('removeEmptyAccount',{name:lastEntryAccount.name}) }} · {{ tr(lastEntryAccount.paper?'signal':'live') }}
              </label>
              <small v-if="!['settings','flow','rename'].includes(modal) && !(modal==='save' && form.id)">{{ tr('history') }}</small>
            </fieldset>
          </div>
          <p v-if="issueKey" class="warn" role="alert">{{ tr(issueKey) }}</p>
          <footer class="row"><button type="button" :disabled="loading" @click="close">{{ tr('cancel') }}</button>
            <button v-if="!importing || rows.length" class="primary" type="submit" :disabled="loading || (removalRows.length>0 && !form.confirmPositions) || (modal==='settings' && needsConsent && !form.consent) || (importing && !canImport)">{{ tr(loading?'pending':importing?'confirmImport':modal==='removeAccount'?'removeAccount':modal==='delete'?'delete':'save') }}</button></footer>
        </form>
      </dialog>
    </div>
  </div>
</template>

<script>
import dashboard from './dashboard'
export default dashboard
</script>

<style scoped src="./style.css"></style>
