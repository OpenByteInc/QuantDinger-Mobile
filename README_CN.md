<div align="center">
  <a id="top"></a>
  <p><a href="README.md">English</a> · <strong>简体中文</strong></p>
  <a href="https://m.quantdinger.com">
    <img src="docs/mobile.png" alt="QuantDinger 移动端" width="100%">
  </a>
  <p><strong>在手机上追踪资产变化、复盘策略交易、研究市场行情。</strong></p>
  <p><a href="https://m.quantdinger.com">打开移动端</a> &nbsp;·&nbsp; <a href="#deploy">自托管部署</a> &nbsp;·&nbsp; <a href="#develop">本地开发</a> &nbsp;·&nbsp; <a href="#build-client">应用打包</a> &nbsp;·&nbsp; <a href="#help">常见问题</a></p>
  <p>
    <a href="https://github.com/OpenByteInc/QuantDinger-Mobile/releases/latest"><img src="https://img.shields.io/github/v/release/OpenByteInc/QuantDinger-Mobile?style=flat-square&amp;color=303236" alt="最新版本"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-303236?style=flat-square" alt="Apache 2.0"></a>
  </p>
</div>

<p align="center">
  <a href="docs/screens-zh.png"><img src="docs/screens-zh.png" width="100%" alt="银灰主题下的资产首页、AI 投研和策略运行，均为示例数据"></a>
  <br>
  <em>首页 · AI 投研 · 运行。截图使用示例数据，点击可查看大图。</em>
</p>

**QuantDinger 移动端** 由 Open Byte Inc. 开发，支持手机浏览器（H5）、Android 和 iOS。登录与[桌面端](https://github.com/OpenByteInc/QuantDinger-Vue) 相同的 [QuantDinger](https://github.com/OpenByteInc/QuantDinger) 服务，即可查看同一组账户和策略。编写策略与指标、设计回测和管理系统请使用桌面端。

## 在手机上使用

| 入口 | 常用操作 |
| --- | --- |
| **首页** | 切换实盘与模拟盘，按账户查看或合并持仓，通过收益曲线和日历回看表现。 |
| **运行** | 切换币种查看组合盈亏。点开策略查看运行状态、持仓、成交、费用和日志。进入独立的 **AI 复盘** 页面，按时间段分析表现，也可以追问某笔交易。 |
| **AI 投研** | 选择标的，分析走势、评估新闻影响或生成专业报告。打开历史会话可以继续追问。 |
| **指标** | 查看行情与指标信号，切换交易场所，使用支持的账户打开闪电交易面板。 |
| **我的** | 管理账户连接、已购项目、积分、通知、双重验证、语言和外观。 |

首次打开默认使用**浅色模式和银灰主题色**，已有偏好会保留。在 **我的 → 语言与主题** 中可切换简体中文、繁体中文、英语、日语和韩语。

<details>
<summary><strong>策略运行、图表交易与券商授权</strong></summary>

- 在市场中比较策略和指标的价格，查看源码是否公开。选好已保存或已购买的策略后，选择兼容账户和实盘或仅信号模式，核对参数、风控限制和通知设置后再启动。
- **我的运行** 按币种分别汇总。切换标签只改变展示的币种，不会折算或合并不同币种的金额。AI 复盘只读，不会修改运行中的策略。
- 图表支持 12 种样式，可查看 Binance、OKX、Bitget、Bybit、Gate.io 和 HTX 的实时 K 线。Dinger 热力图、3D 地形和价格方块需要 WebGL2，成交量分布由 K 线数据估算。查看真实盘口深度请以交易所为准。
- 闪电交易支持加密货币现货和永续合约、Alpaca 美股，以及方德证券（Forthright）的美股和港股。按券商要求完成交易解锁和短信验证，提交实盘委托前请核对账户、方向、数量和订单类型。

可用市场、订单类型、支付方式和通知渠道取决于后端配置与账户权限。

</details>

<a id="ai-research-parity"></a>

<details>
<summary><strong>AI 投研、文档限制与隐私</strong></summary>

可以选择模型、附上图表或文档，并在请求完成后查看用量。专业分析可能产生模型费用。粘贴大段文字时，系统会自动转为附件。

客户端在本地解析文字版 PDF、DOCX、CSV 和 XLSX。发送的消息只包含选中的片段，并尽量保留页码或单元格位置。原始文档留在设备上。长文档默认选中首个片段，发送前请核对引用范围。

每条消息最多附 5 份文档，每份不超过 10 MB，选中文字合计不超过 20,000 个字符。暂不支持需要 OCR 的扫描版 PDF、旧版 XLS 和加密文档。

</details>

<p align="center">
  <strong>交易所邀请注册 · 最高 20% 手续费返佣</strong><br>
  <a href="https://www.bsmkweb.net/register?ref=DINGER001">Binance</a> ·
  <a href="https://www.gatesites.cc/share/VFFMBGONAA">Gate.io</a> ·
  <a href="https://partner.bitget.expert/bg/M3MWW6">Bitget</a> ·
  <a href="https://partner.bybit.com/b/DINGER">Bybit</a> ·
  <a href="https://www.mitxcqvwnhj.com/join/QUANTDINGER">OKX</a> ·
  <a href="https://www.htx.com/invite/zh-cn/1f?invite_code=dinger">HTX</a><br>
  <sub>返佣比例和参与资格以各交易所规则为准。QuantDinger 可能获得推荐佣金。</sub>
</p>

<a id="deploy"></a>

## 自托管部署

**首次部署**时，建议按[主仓库部署指南](https://github.com/OpenByteInc/QuantDinger)安装后端、数据库和网页客户端。宿主机上的移动端默认地址为 `http://localhost:8889`，桌面端使用 `8888` 端口。手机连入同一局域网后，把 `localhost` 换成宿主机的局域网 IP，例如 `http://192.168.1.10:8889`。

**已有后端**时，可以把移动端容器接入现有的 Docker 网络。将示例中的 `quantdinger` 替换为实际网络名。该网络需要能通过 `backend:5000` 访问后端，并通过 `chart-stream:5010` 获取实时行情。

```bash
docker run -d --name quantdinger-mobile \
  --network quantdinger -p 8889:80 \
  -e BACKEND_URL=http://backend:5000 \
  ghcr.io/openbyteinc/quantdinger-mobile:latest
```

访问 `http://localhost:8889/health`，返回 `OK` 表示 Nginx 已启动。再登录账户并打开实时图表，分别检查后端和行情服务。

**版本选择**。预览图展示的是 `master` 分支的界面。[发布工作流](.github/workflows/release-mobile.yml)在推送版本标签（`v*`）后发布多架构镜像和 [H5 静态资源包](https://github.com/OpenByteInc/QuantDinger-Mobile/releases/latest)。`latest` 镜像可能晚于 `master` 的更新。可以在主仓库的 `.env` 中设置 `MOBILE_TAG`，独立指定移动端版本，保留整套服务的 `IMAGE_TAG` 设置。

<a id="develop"></a>

## 本地开发

使用 Node.js 22.13 或更高版本，pnpm 版本以 [package.json](package.json) 为准。如果本机没有 Corepack，请先安装。登录和查看账户数据需要已启动的 QuantDinger 后端。

```bash
git clone https://github.com/OpenByteInc/QuantDinger-Mobile.git
cd QuantDinger-Mobile
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

在电脑浏览器打开 `http://localhost:5173`。同一局域网内的手机可访问 `http://<电脑局域网IP>:5173`。

<a id="api-config"></a>

### API 和实时行情

浏览器默认向当前站点发起请求。[Vite](vite.config.js) 和 [Docker 中的 Nginx](deploy/nginx-mobile.conf) 按路径转发到不同服务。

| 请求 | Vite 开发环境 | Docker 容器 |
| --- | --- | --- |
| `/api/indicator/chart-stream`（WebSocket） | `http://127.0.0.1:8889` | `http://chart-stream:5010` |
| 其余 `/api/` 请求 | `http://127.0.0.1:5000` | `BACKEND_URL`，默认 `http://backend:5000` |

如需调整开发环境的代理地址，把下面的默认配置复制到 `.env.local`，修改后重启 `pnpm dev`。行情地址应指向支持 WebSocket 升级的网关。如果已经部署整套服务，也可以通过 `8889` 端口的移动端网关转发普通 API 请求。

```dotenv
VITE_DEV_API_TARGET=http://127.0.0.1:5000
VITE_CHART_STREAM_PROXY=http://127.0.0.1:8889
```

<a id="build-client"></a>

## 构建与分发

### 移动网页（H5）

运行 `pnpm build` 生成 `dist/`，使用 `pnpm preview` 在本地检查构建结果。也可以下载已发布的 `dist.tar.gz`，使用同一版本的 `dist.tar.gz.sha256` 校验。通过 HTTPS 提供静态文件，先配置上面的两条代理路由，再将前端路由回退到 `index.html`。行情路由需要转发 WebSocket 的 `Upgrade` 和 `Connection` 请求头。

### 选择原生应用加载的内容

- **远端网页（默认）**。[capacitor.config.json](capacitor.config.json) 的 `server.url` 默认指向 `https://m.quantdinger.com`。自托管时，请在同步原生工程前把它改为自己的 HTTPS 移动站地址。界面和代理配置由该站点提供，重新部署站点即可更新网页。仅修改本地 Vite 环境变量不会改变应用打开的站点。
- **内置网页资源**。从 Capacitor 配置中移除 `server.url`，在 `.env.local` 中设置以下两个[公开地址](src/config/index.js)，然后重新打包。API 地址应能从手机直接访问，末尾无需添加 `/api`。公开网页地址用于邀请和分享链接。

```dotenv
VITE_DEFAULT_SERVER_URL=https://api.example.com
VITE_PUBLIC_WEB_BASE_URL=https://m.example.com
```

请勿将密钥写入 `VITE_*` 变量。修改权限、插件、图标或原生应用加载的站点地址后，需要重新打包。

### Android

安装 Android Studio 并配置其 JDK。安装项目依赖并选定加载方式后，从仓库根目录执行以下命令。

```bash
pnpm build:android
cd android
sh gradlew assembleDebug
```

Windows 上的最后一步改用 `.\gradlew.bat assembleDebug`。调试包输出到 `android/app/build/outputs/apk/debug/app-debug.apk`。请将发布密钥库和签名配置保存在 Git 仓库之外。

### iOS

需要 macOS 和 Xcode。首次构建时先执行 `pnpm build`，再执行 `pnpm exec cap add ios` 创建本地 `ios/` 工程。每次构建都从仓库根目录执行以下命令，然后在 Xcode 中选择签名团队和设备。

```bash
pnpm build:ios
pnpm cap:ios
```

<details>
<summary><strong>网页和原生应用的 Google 与 GitHub 登录</strong></summary>

将后端配置中的示例域名替换为实际地址，并在各 OAuth 提供方登记完全一致的后端回调地址。原生应用会在系统浏览器中打开授权页，授权完成后通过应用链接返回。

```dotenv
FRONTEND_URL=https://app.example.com,https://m.example.com
OAUTH_ALLOWED_REDIRECTS=com.quantdinger.mobile://login
GOOGLE_REDIRECT_URI=https://api.example.com/api/auth/oauth/google/callback
GITHUB_REDIRECT_URI=https://api.example.com/api/auth/oauth/github/callback
```

Android 工程已声明 `com.quantdinger.mobile://login` 对应的 Intent Filter。iOS 需要在 Xcode 的 `CFBundleURLTypes` 中注册 `com.quantdinger.mobile` URL Scheme。修改原生配置后请重新构建应用。

</details>

<a id="verify"></a>

## 验证

```bash
pnpm test:i18n
pnpm test:unit
pnpm build
```

检查涵盖五种语言、交易保护、策略参数、行情推送、主题和投研会话。打包原生应用后，还需在设备上验证登录、从系统浏览器返回应用和实时图表。

<a id="help"></a>

## 常见问题

| 现象 | 排查方法 |
| --- | --- |
| 刷新页面后返回 404 | 为前端路由配置 `index.html` 回退。 |
| 页面能打开，账户无法登录 | 在浏览器中检查 `/api/` 请求，确认容器网络能访问 `BACKEND_URL`。开发环境检查 `VITE_DEV_API_TARGET`。 |
| 行情有初始价格，之后不再更新 | 检查 `/api/indicator/chart-stream` 的 WebSocket 握手。开发环境核对 `VITE_CHART_STREAM_PROXY`，Docker 环境检查 `chart-stream:5010`。 |
| 手机无法连接服务 | 使用宿主机局域网 IP 或手机能访问的 HTTPS 地址。手机上的 `localhost` 指向手机本身。 |
| 安装后打开了错误的站点 | 检查 `server.url`，同步 Capacitor 并重新打包。 |
| 第三方登录返回了错误页面 | 检查提供方回调地址、`FRONTEND_URL`、`OAUTH_ALLOWED_REDIRECTS` 和应用的 URL Scheme。修改后重启后端。 |

## 开发资源

[平台文档](https://github.com/OpenByteInc/QuantDinger/tree/main/docs) · [贡献指南](CONTRIBUTING.md) · [测试用例](tests/) · [构建脚本](package.json)

[页面](src/views/)和[公共组件](src/components/)使用 Vue 3 与 Vant 4。导航、状态和请求分别见[路由配置](src/router/)、[Pinia 状态管理](src/stores/)和 [Axios 接口模块](src/api/)。网页由 Vite 7 构建，原生应用使用 Capacitor 6 打包。

文档解析使用 PDF.js（Apache-2.0）以及 ExcelJS、Papa Parse、fflate 和 fast-xml-parser（MIT）。模型图标来自 [Lobe Icons](src/assets/model-logos/README.md)（[MIT 许可](src/assets/model-logos/LICENSE)）。各模型商标归相应权利人所有。

## 许可协议

本项目采用 [Apache License 2.0](./LICENSE)，可免费商用，允许自行部署、修改和再分发。请遵守协议中的声明保留等要求，并尊重[商标政策](https://github.com/OpenByteInc/QuantDinger/blob/main/TRADEMARKS.md)和第三方许可。

[免费部署登记](https://quantdinger.com/index-zh-CN.html#license)完全自愿。[官方专业服务](https://quantdinger.com/index-zh-CN.html#services)与云端用量另行计费。

## 法律声明与合规

对外提供服务时，请使用自有品牌。可如实注明软件来源。未经书面许可，不得冒用 QuantDinger 名称、商标、Logo 或品牌形象，或暗示由官方运营、授权、合作或背书。自愿提交的部署资料仅作内部记录，登记不授予商标使用权，也不代表监管许可。

QuantDinger 仅用于**合法研究、教育和合规交易**。不得用于欺诈、市场操纵、规避制裁、洗钱或
其他违法活动。运营者有责任遵守其部署或使用本软件的每个司法辖区所适用的法律、许可要求、
税务规则、券商或交易所条款以及数据法规。

**本项目不提供法律、税务、投资、金融或监管建议。** 交易（包括自动交易和杠杆交易）可能导致
部分或全部本金损失。历史数据、回测、模拟结果、AI 输出、指标和策略示例均不能保证未来表现。
启用实盘执行前，用户必须独立审查策略、权限、订单限制和风险控制。

本软件依据适用许可证条款提供，运营者自行承担使用风险。在法律允许的范围内，项目维护者和
贡献者不对因使用或误用本软件导致的交易损失、数据丢失、服务中断、第三方故障、安全事件或
监管后果承担责任。

## 联系方式

- 官网：[quantdinger.com](https://quantdinger.com)
- Telegram：[t.me/worldinbroker](https://t.me/worldinbroker)
- 邮箱：[support@quantdinger.com](mailto:support@quantdinger.com)

<p align="right"><a href="#top">↑ 返回顶部</a></p>
