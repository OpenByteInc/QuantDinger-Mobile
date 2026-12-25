<div align="center">
  <a id="top"></a>
  <p><strong>English</strong> · <a href="README_CN.md">简体中文</a></p>
  <a href="https://m.quantdinger.com">
    <img src="docs/mobile.png" alt="QuantDinger Mobile" width="100%">
  </a>
  <p><strong>Track your portfolio, review strategy trades and research markets on your phone.</strong></p>
  <p><a href="https://m.quantdinger.com">Open the app</a> &nbsp;·&nbsp; <a href="#deploy">Self-host</a> &nbsp;·&nbsp; <a href="#develop">Develop locally</a> &nbsp;·&nbsp; <a href="#build-client">Build the app</a> &nbsp;·&nbsp; <a href="#help">Troubleshoot</a></p>
  <p>
    <a href="https://github.com/OpenByteInc/QuantDinger-Mobile/releases/latest"><img src="https://img.shields.io/github/v/release/OpenByteInc/QuantDinger-Mobile?style=flat-square&amp;color=303236" alt="Latest release"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-303236?style=flat-square" alt="Apache 2.0"></a>
  </p>
</div>

<p align="center">
  <a href="docs/screens-en.png"><img src="docs/screens-en.png" width="100%" alt="Home, AI Research and Run in the silver theme, with sample data"></a>
  <br>
  <em>Home · AI Research · Run. Screens shown with sample data. Tap to enlarge.</em>
</p>

**QuantDinger Mobile** is the mobile web (H5), Android and iOS client for [QuantDinger](https://github.com/OpenByteInc/QuantDinger) by Open Byte Inc. Sign in to the same deployment you use on [desktop](https://github.com/OpenByteInc/QuantDinger-Vue) to see your accounts and strategies. Use the desktop workspace to write code, design backtests or administer your deployment.

## On your phone

| Tab | What you can do |
| --- | --- |
| **Home** | Switch between live and simulated accounts, compare holdings by account or in aggregate, and review returns on a chart or calendar. |
| **Run** | Switch currencies in the portfolio summary. Open a strategy to inspect its health, positions, fills, fees and logs. Open **AI review** on its own page to ask about the selected period or a specific trade. |
| **AI Research** | Pick a symbol, check a trend, assess a news event or request a report. Reopen a conversation to ask follow-up questions. |
| **Indicators** | Explore charts and signals, change venues and open a quick order ticket for a supported account. |
| **Me** | Manage connected accounts, purchases, credits, notifications, MFA, language and appearance. |

The first visit defaults to **light mode with silver accents**. Saved preferences take precedence. Under **Me → Language & theme**, choose English, Simplified Chinese, Traditional Chinese, Japanese or Korean.

<details>
<summary><strong>Strategies, chart trading and broker authorization</strong></summary>

- Browse strategies and indicators, compare prices and check whether the source is visible or protected. Select a saved or purchased strategy, a compatible account and live or signal-only mode. Review parameters, risk limits and notifications before starting.
- **My runs** shows each currency separately. Switching tabs changes the displayed totals without converting balances. AI review is read-only and cannot change a running strategy.
- Use one of 12 chart styles. Live bars are available for Binance, OKX, Bitget, Bybit, Gate.io and HTX. The Dinger heatmap, 3D terrain and price cells use WebGL2 and estimate volume distribution from OHLCV bars. For order-book depth, consult the venue directly.
- Quick trading supports crypto spot and perpetual orders, US stocks through Alpaca and US or Hong Kong stocks through Forthright. Complete any required broker unlock and SMS verification, then review the account, side, quantity and order type before confirming a live order.

Available markets, order types, payments and notifications depend on your backend configuration and account permissions.

</details>

<a id="ai-research-parity"></a>

<details>
<summary><strong>AI research, document limits and privacy</strong></summary>

Choose a model, attach a chart or document, and review usage after a request. Professional analysis can incur model charges. A large paste becomes an attachment.

The client extracts text locally from text-based PDFs, DOCX, CSV and XLSX. The message includes selected excerpts with page or cell references where available. The original document stays on the device. Check the selection before sending, especially for long files where the first excerpt is selected by default.

Each message accepts up to five documents, 10 MB per file and 20,000 selected characters in total. Scanned PDFs requiring OCR, legacy XLS files and password-protected documents are unsupported.

</details>

<p align="center">
  <strong>Sign up through an exchange referral link for up to 20% back on trading fees</strong><br>
  <a href="https://www.bsmkweb.net/register?ref=DINGER001">Binance</a> ·
  <a href="https://www.gatesites.cc/share/VFFMBGONAA">Gate.io</a> ·
  <a href="https://partner.bitget.expert/bg/M3MWW6">Bitget</a> ·
  <a href="https://partner.bybit.com/b/DINGER">Bybit</a> ·
  <a href="https://www.mitxcqvwnhj.com/join/QUANTDINGER">OKX</a> ·
  <a href="https://www.htx.com/invite/zh-cn/1f?invite_code=dinger">HTX</a><br>
  <sub>Each exchange sets its own rates and eligibility rules. QuantDinger may earn a referral commission.</sub>
</p>

<a id="deploy"></a>

## Self-host the mobile site

**First deployment.** Follow the [main repository’s deployment guide](https://github.com/OpenByteInc/QuantDinger) for the backend, database and web clients. The default mobile URL is `http://localhost:8889` on the host. The desktop site uses port `8888`. On a phone connected to the same LAN, replace `localhost` with the host’s LAN address, for example `http://192.168.1.10:8889`.

**Existing backend.** Join the mobile container to the existing Docker network. In this example, replace `quantdinger` with your network name. The network must resolve `backend:5000` for API requests and `chart-stream:5010` for live charts.

```bash
docker run -d --name quantdinger-mobile \
  --network quantdinger -p 8889:80 \
  -e BACKEND_URL=http://backend:5000 \
  ghcr.io/openbyteinc/quantdinger-mobile:latest
```

Check `http://localhost:8889/health` for an `OK` response from Nginx. Then sign in and open a live chart to check both upstream services.

**Choosing a version.** Screenshots show the source on `master`. The [release workflow](.github/workflows/release-mobile.yml) publishes a multi-architecture image and a [static H5 bundle](https://github.com/OpenByteInc/QuantDinger-Mobile/releases/latest) on version tags (`v*`). The `latest` image can lag behind `master`. Pin `MOBILE_TAG` in the main stack’s `.env` to select a mobile release independently of `IMAGE_TAG`.

<a id="develop"></a>

## Local development

Use Node.js 22.13 or later and the pnpm version pinned in [package.json](package.json). Install Corepack first if it is unavailable. The development server needs a running QuantDinger API for sign-in and account data.

```bash
git clone https://github.com/OpenByteInc/QuantDinger-Mobile.git
cd QuantDinger-Mobile
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:5173`. To test on a phone on the same network, use `http://<host-LAN-IP>:5173`.

<a id="api-config"></a>

### API and live chart connections

The browser calls the site’s own origin by default. [Vite](vite.config.js) and [Docker Nginx](deploy/nginx-mobile.conf) forward requests by path.

| Request | Vite development target | Docker target |
| --- | --- | --- |
| `/api/indicator/chart-stream` (WebSocket) | `http://127.0.0.1:8889` | `http://chart-stream:5010` |
| Other `/api/` requests | `http://127.0.0.1:5000` | `BACKEND_URL`, default `http://backend:5000` |

To change the development targets, copy the defaults below into `.env.local`, edit the URLs and restart `pnpm dev`. For the stream, use a gateway that forwards the WebSocket upgrade. If you already have the full stack on port 8889, that gateway can also proxy the regular API.

```dotenv
VITE_DEV_API_TARGET=http://127.0.0.1:5000
VITE_CHART_STREAM_PROXY=http://127.0.0.1:8889
```

<a id="build-client"></a>

## Build and distribute

### Mobile web (H5)

Run `pnpm build` to create `dist/` and `pnpm preview` to inspect it locally. Alternatively, download `dist.tar.gz` and verify it against `dist.tar.gz.sha256` from the same release. Serve the extracted files over HTTPS. Configure both proxy routes above before falling back to `index.html` for client-side routes. Forward WebSocket `Upgrade` and `Connection` headers on the chart route.

### Choose what the native app loads

- **Remote site (default).** [capacitor.config.json](capacitor.config.json) sets `server.url` to `https://m.quantdinger.com`. To use your own site, change that value to its HTTPS URL before syncing. The site supplies the UI and proxy configuration. Redeploy it to update the web interface. Changing a local Vite variable alone leaves the site address unchanged.
- **Bundled files.** Remove `server.url` from the Capacitor configuration. Set the two [public URLs](src/config/index.js) below in `.env.local` and rebuild the app. Use an API origin reachable from the device, without an `/api` suffix. The public web origin is used for invitations and shared links.

```dotenv
VITE_DEFAULT_SERVER_URL=https://api.example.com
VITE_PUBLIC_WEB_BASE_URL=https://m.example.com
```

Keep secrets out of `VITE_*` variables. Native changes such as permissions, plugins, icons and the remote site address require a new app build.

### Android

Install Android Studio and configure its JDK. After installing dependencies and choosing the content source, run these commands from the repository root.

```bash
pnpm build:android
cd android
sh gradlew assembleDebug
```

On Windows, use `.\gradlew.bat assembleDebug` for the last step. The APK is at `android/app/build/outputs/apk/debug/app-debug.apk`. Keep release keystores and signing properties outside Git.

### iOS

Use macOS and Xcode. Create the local `ios/` project once with `pnpm build` followed by `pnpm exec cap add ios`. For each build, run the following from the repository root and select the signing team and device in Xcode.

```bash
pnpm build:ios
pnpm cap:ios
```

<details>
<summary><strong>Google and GitHub sign-in for web and native apps</strong></summary>

Configure the backend with your actual origins. Register the exact backend callback URLs with each OAuth provider. The native shell opens the provider in the system browser and uses the app link to return.

```dotenv
FRONTEND_URL=https://app.example.com,https://m.example.com
OAUTH_ALLOWED_REDIRECTS=com.quantdinger.mobile://login
GOOGLE_REDIRECT_URI=https://api.example.com/api/auth/oauth/google/callback
GITHUB_REDIRECT_URI=https://api.example.com/api/auth/oauth/github/callback
```

Android includes the intent filter for `com.quantdinger.mobile://login`. In Xcode, add the `com.quantdinger.mobile` URL scheme under `CFBundleURLTypes`. Rebuild the shell after native changes.

</details>

<a id="verify"></a>

## Validation

```bash
pnpm test:i18n
pnpm test:unit
pnpm build
```

The checks cover all five locales, trading safeguards, strategy parameters, chart streams, themes and research conversations. For native builds, also check sign-in, return from the system browser and live charts on a device.

<a id="help"></a>

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Refreshing a page returns 404 | Enable the `index.html` fallback for browser routes. |
| The site loads but sign-in fails | Check `/api/` in the browser and verify that the proxy can reach `BACKEND_URL` from the container network. During development, check `VITE_DEV_API_TARGET`. |
| Prices load once but stop updating | Look for a WebSocket handshake on `/api/indicator/chart-stream`. Check `VITE_CHART_STREAM_PROXY` in development or `chart-stream:5010` in Docker. |
| A phone cannot reach the service | Use the host’s LAN address or a reachable HTTPS origin. On a phone, `localhost` refers to the phone. |
| The installed app opens the wrong site | Check `server.url`, sync Capacitor and rebuild the native package. |
| OAuth returns to the wrong page | Check the provider callback, `FRONTEND_URL`, `OAUTH_ALLOWED_REDIRECTS` and the app’s URL scheme. Restart the backend after configuration changes. |

## Development resources

[Platform documentation](https://github.com/OpenByteInc/QuantDinger/tree/main/docs) · [Contributing](CONTRIBUTING.md) · [Tests](tests/) · [Build scripts](package.json)

Vue 3 and Vant 4 power the [screens](src/views/) and [shared components](src/components/). See the [router](src/router/), [Pinia stores](src/stores/) and [Axios API modules](src/api/) for navigation, state and requests. Vite 7 builds the site and Capacitor 6 packages the native apps.

Document parsing uses PDF.js (Apache-2.0), ExcelJS, Papa Parse, fflate and fast-xml-parser (MIT). Model icons come from [Lobe Icons](src/assets/model-logos/README.md) ([MIT](src/assets/model-logos/LICENSE)). Model marks belong to their respective owners.

## License

This project is licensed under [Apache License 2.0](./LICENSE). Commercial use, self-hosting, modification and redistribution are free under its terms. Preserve required notices and respect [trademarks](https://github.com/OpenByteInc/QuantDinger/blob/main/TRADEMARKS.md) and third-party licenses.

[Free deployment registration](https://quantdinger.com/#license) is optional. [Professional services](https://quantdinger.com/#services) and hosted usage are billed separately.

## Legal notice and compliance

Use your own branding for third-party services. You may accurately identify QuantDinger as the source. Without written permission, do not use the QuantDinger name, trademarks, logo or visual identity to impersonate the project or imply official operation, authorization, partnership or endorsement. Voluntary registration is for internal records only. It grants no trademark rights or regulatory approval.

QuantDinger is intended for **lawful research, education, and compliant trading
only**. It must not be used for fraud, market manipulation, sanctions evasion,
money laundering, or other illegal activity. Operators are responsible for
following the laws, licensing requirements, tax rules, broker or exchange terms,
and data regulations that apply in every jurisdiction where they deploy or use
the software.

**This project does not provide legal, tax, investment, financial, or regulatory
advice.** Trading, including automated and leveraged trading, can result in the
loss of some or all capital. Historical data, backtests, simulated results, AI
output, indicators, and strategy examples do not guarantee future performance.
Users must independently review strategies, permissions, order limits, and risk
controls before enabling live execution.

The software is provided under the terms of the applicable license and is used
at the operator's own risk. To the extent permitted by law, project maintainers
and contributors disclaim liability for trading losses, data loss, service
interruption, third-party failures, security incidents, or regulatory consequences
arising from use or misuse of the software.

## Contact

- Website: [quantdinger.com](https://quantdinger.com)
- Telegram: [t.me/worldinbroker](https://t.me/worldinbroker)
- Email: [support@quantdinger.com](mailto:support@quantdinger.com)

<p align="right"><a href="#top">↑ Back to top</a></p>
