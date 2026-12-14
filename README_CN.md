<div align="center">
  <a id="top"></a>
  <p><a href="README.md">English</a> · <strong>简体中文</strong></p>
  <a href="https://m.quantdinger.com">
    <img src="docs/mobile.svg" alt="QuantDinger 移动端" width="100%">
  </a>
  <p><strong>QuantDinger 移动端</strong> · Open Byte Inc.</p>
  <p>在手机上查看资产、跟踪策略运行、阅读 AI 研究报告。</p>
  <p><strong><a href="https://m.quantdinger.com">体验移动端</a> &nbsp;·&nbsp; <a href="#deploy">部署</a> &nbsp;·&nbsp; <a href="#develop">本地开发</a> &nbsp;·&nbsp; <a href="#build-client">构建</a> &nbsp;·&nbsp; <a href="#help">常见问题</a></strong></p>
  <p>
    <a href="https://github.com/OpenByteInc/QuantDinger-Mobile/releases/latest"><img src="https://img.shields.io/github/v/release/OpenByteInc/QuantDinger-Mobile?style=flat-square&amp;color=2563eb" alt="最新版本"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-2563eb?style=flat-square" alt="Apache 2.0"></a>
    <img src="https://img.shields.io/badge/Vue-3-148468?style=flat-square" alt="Vue 3">
    <img src="https://img.shields.io/badge/Vite-7-6854ce?style=flat-square" alt="Vite 7">
    <img src="https://img.shields.io/badge/Capacitor-6-1970c9?style=flat-square" alt="Capacitor 6">
  </p>
  <p><a href="https://github.com/OpenByteInc/QuantDinger">主仓库</a> &nbsp;·&nbsp; <a href="https://github.com/OpenByteInc/QuantDinger-Vue">桌面端</a> &nbsp;·&nbsp; <a href="https://github.com/OpenByteInc/QuantDinger/tree/main/docs">文档中心</a></p>
</div>

[QuantDinger](https://github.com/OpenByteInc/QuantDinger) 移动端与桌面端共用后端 API。一套 Vue 3 代码支持 H5、Android 和 iOS，可通过 Docker 或静态站点部署，也可用 Capacitor 打包成原生应用。

| 目标 | 从这里开始 |
| --- | --- |
| 自托管手机站 | [部署完整系统](#deploy)，通过主机的 8889 端口访问。 |
| 开发 H5 页面 | [启动本地开发服务](#develop)，通过 5173 端口预览并[配置 API](#api-config)。 |
| 打包原生应用 | 查看 [Android](#android) 或 [iOS](#ios) 打包指南，再执行[构建验证](#verify)。 |

## 当前产品功能

| 页面 | 主要用途 |
|------|----------|
| 首页 | 查看资产余额、持仓、资金流水和自选行情。 |
| 运行 | 对比策略，启动实盘或仅信号运行，检查持仓、成交、盈亏和运行状态。 |
| AI 投研 | 选择标的后生成带证据的专业报告，或执行趋势诊断、新闻影响、机会与风险分析。 |
| 指标 | 查看多市场行情、K 线和信号，切换标的与交易场所，并通过已连接账户确认后下单。 |
| 我的 | 管理交易所和券商凭证、已购内容、积分与会员、通知、账户安全、多语言、明暗模式和主题色。 |

界面完整支持简体中文、繁体中文、英文、日文和韩文，并针对真机窄屏、安全区域和桌面浏览器预览做了响应式适配。

<details>
<summary><strong>查看移动端界面预览</strong></summary>

<p align="center">
  <a href="banner-v6.png" title="查看完整 Mobile V6 海报"><img src="banner-v6.png" alt="QuantDinger Mobile V6 新版预览" width="720" /></a>
</p>

</details>

<details>
<summary><strong>展开市场、交易与账户功能</strong></summary>

- **策略与指标市场：**支持搜索、筛选、排序和分页；展示业绩与价格；区分开源和源码保护；支持积分购买、查看已购内容和兼容性检查。
- **运行策略：**从已保存或已购买的策略开始，选择兼容账户，切换实盘或仅信号模式，配置带明确单位的参数、单次运行的总权益止损/止盈和通知渠道，并在最后提交时确认实盘风险。
- **运行管理：**查看健康状态、延迟、待处理订单、净值、盈亏、持仓、交易所挂单、成交、AI 复盘和策略日志，并按当前状态启动、停止、编辑或删除。
- **图表交易：**支持 12 种价格图表、Binance、OKX、Bitget、Bybit、Gate.io 和 HTX 的交易所实时 K 线、加密货币现货与永续的市价/限价单、可选止盈止损、持仓和订单记录；Alpaca 账户使用独立的美股股数下单流程。所有实盘订单提交前都要求确认。
- **Dinger 图：**在图表类型菜单中选择 Dinger，即可查看成交量估算热力图、3D 山地或 3D 触价图。触屏操作共用 K 线时间窗口，横屏全屏时双图联动，量价详情通过底部弹层查看。需要 WebGL2 支持，不支持时可返回 K 线。分布基于已加载的 OHLCV 数据估算，并非真实订单簿深度。
- **AI 投研：**支持带标的上下文的对话、专业报告、趋势诊断、新闻影响、机会与风险、图表附件、对话历史和记忆。
- **账户与安全：**支持邮箱密码和已启用的第三方登录、MFA、登录记录、资料编辑、邀请、交易账户、通知渠道、积分、会员及后端已配置的支付方式。

部分能力只有在后端启用对应登录服务、交易场所、支付方式或通知渠道后才会显示。

</details>

<details>
<summary><strong>AI 投研与文档附件</strong></summary>

可以在输入框发起专业分析、切换模型、追问报告，查看用量回执和已保存的研究结果。策略源码编辑在桌面端完成。

粘贴长文本会生成附件卡片。文本型 PDF、DOCX、CSV 和 XLSX 在本地解析，消息仅发送选中的摘录，并保留 PDF 页码和表格坐标。原文件不会上传或存入对象存储。暂不支持扫描件 OCR、旧版 XLS 和加密文档。每个文件最大 10 MB，每条消息最多包含 5 份文档、20,000 个字符。长文档默认选取首段。

文档解析与模型图标使用 PDF.js（Apache-2.0）、ExcelJS、Papa Parse、fflate、fast-xml-parser 和 Lobe Icons（MIT）。模型商标归各自权利人所有，图标署名和许可见 `src/assets/model-logos/`。

</details>

### 手机端功能边界

手机端聚焦随身监控、AI 投研、市场发现、策略启动和交易操作。源码编辑、指标或策略开发、完整回测编排和系统管理仍属于桌面端工作流；兼容重定向会继续承接旧手机端链接，但不会在手机端重复维护这些桌面工具。

<a id="deploy"></a>

## 推荐部署方式

大多数用户建议直接跟随主仓库部署整套 QuantDinger。主仓库 Compose 会自动拉取手机端镜像，并把 `/api/` 转发到后端，不需要手动配置前后端连接。

Linux 或 macOS：

```bash
curl -fsSL https://raw.githubusercontent.com/OpenByteInc/QuantDinger/main/install.sh | bash
```

Windows PowerShell：

```powershell
irm https://raw.githubusercontent.com/OpenByteInc/QuantDinger/main/install.ps1 | iex
```

完整部署后的默认地址：

| 客户端 | 地址 |
|--------|------|
| 桌面端 Web | `http://localhost:8888` |
| 手机端 H5 | `http://localhost:8889` |
| 后端 API | 由前端容器通过 `/api/` 自动反向代理 |

如果用手机访问同一局域网内的电脑，请把 `localhost` 换成电脑的局域网 IP，例如：

```text
http://192.168.1.10:8889
```

## GHCR 镜像

手机端镜像地址：

```text
ghcr.io/openbyteinc/quantdinger-mobile
```

常用标签包括 `latest`、具体语义化版本，以及 `4.0` 这样的主次版本标签。在主仓库 `.env` 中可以用 `IMAGE_TAG` 固定整套系统版本，也可以用 `MOBILE_TAG` 单独固定手机端版本。

如果后端已经部署好，也可以单独运行手机端镜像：

```bash
docker run -d --name quantdinger-mobile \
  -p 8889:80 \
  -e BACKEND_URL=http://host.docker.internal:5000 \
  ghcr.io/openbyteinc/quantdinger-mobile:latest
```

`BACKEND_URL` 控制容器内 Nginx 的 `/api/` 反向代理目标。主仓库 Compose 里通常保持为 `http://backend:5000`。

<p align="right"><a href="#top">↑ 返回顶部</a></p>

<a id="develop"></a>

## 本地开发

### 环境要求

| 工具 | 版本 |
|------|------|
| Node.js | Node 22.13+（pnpm 11 的最低要求）。 |
| pnpm | pnpm 11，与 `packageManager` 声明一致；推荐通过 Corepack 使用。 |
| 后端 | 默认要求 QuantDinger API 可通过 `http://localhost:5000` 访问。 |
| 原生构建 | Android 需要 Android Studio；iOS 需要 macOS 和 Xcode。 |

### 启动 H5 开发服务

```bash
git clone https://github.com/OpenByteInc/QuantDinger-Mobile.git
cd QuantDinger-Mobile
corepack enable
pnpm install
pnpm dev
```

浏览器打开：

```text
http://localhost:5173
```

Vite 会把 `/api/*` 默认转发到：

```text
http://localhost:5000
```

如果后端不在这个地址，启动前设置：

```bash
VITE_DEV_API_TARGET=http://127.0.0.1:5000 pnpm dev
```

开发者工具里看到 `http://localhost:5173/api/...` 是正常现象：浏览器先请求 Vite，Vite 再把请求转发到真正的后端。

<a id="api-config"></a>

## API 地址应该怎么配

手机端和 H5 优先推荐使用同源 `/api/` 反向代理。这样最少遇到跨域问题，也和 Docker 部署方式一致。

| 运行方式 | 推荐做法 |
|----------|----------|
| 主仓库 Docker 部署 | 通常不用改。手机端在 `MOBILE_PORT` 提供 H5，`/api/` 自动转发到后端。 |
| 单独运行手机端 Docker 镜像 | 如果后端不是同网络里的 `http://backend:5000`，启动容器时传入 `BACKEND_URL`。 |
| `pnpm dev` 本地开发 | 如果后端不在 `http://localhost:5000`，设置 `VITE_DEV_API_TARGET`。 |
| 自己部署静态 H5 | 发布 `dist/`，并在 Web 服务器上把 `/api/` 反代到 QuantDinger 后端。 |
| 仓库内的 Android 远端 H5 壳 | 加载 `https://m.quantdinger.com`，通常通过该站点的同源 `/api/` 反向代理访问后端。 |
| 自建远端 H5 壳 | 把 Capacitor `server.url` 指向自己的 HTTPS 手机站，并在该站点反代 `/api/`。 |
| 内置 Web 资源的原生包 | 构建时设置 `VITE_DEFAULT_SERVER_URL=https://api.example.com`，并保证手机可以访问。 |

`VITE_DEFAULT_SERVER_URL` 属于 Vite 构建产物。仓库内的 Android 工程加载 `capacitor.config.json` 指定的远端手机站，因此普通 Vue 页面和 API 行为可通过部署手机站更新，无需重打 APK。如果你要分发内置 Web 资源的安装包，或把壳指向自己的站点，请在构建环境或本机 `.env.local` 中设置地址，不要把私有地址提交到仓库。

例如在本机创建或修改 `.env.local`：

```env
VITE_DEFAULT_SERVER_URL=https://api.example.com
VITE_PUBLIC_WEB_BASE_URL=https://m.example.com
```

注意：

- 仓库不提供硬编码的 `.env.production`，因此预构建 H5 和 Docker 镜像默认走同源 `/api/`，不会绕过 `BACKEND_URL`。
- `VITE_DEFAULT_SERVER_URL` 必须是手机能访问到的地址，不能只在你的电脑上能访问。
- 公网部署建议使用 HTTPS。部分 Android 设备或网络环境会限制不安全的 HTTP 请求。
- APK 里不要填 `localhost` 或 `127.0.0.1`，手机上的 `localhost` 指的是手机自己，不是你的电脑或服务器。
- 局域网测试可以填电脑的局域网 IP，例如 `http://192.168.1.10:5000`。
- 地址末尾有没有 `/` 都可以，应用会自动去掉末尾斜杠。

## Google 与 GitHub 第三方登录

H5 与原生壳共用后端 OAuth 接口，但原生壳会在系统浏览器中打开登录服务。部署时要同时配置完整链路：

```env
FRONTEND_URL=https://app.example.com,https://m.example.com
OAUTH_ALLOWED_REDIRECTS=com.quantdinger.mobile://login
GOOGLE_REDIRECT_URI=https://api.example.com/api/auth/oauth/google/callback
GITHUB_REDIRECT_URI=https://api.example.com/api/auth/oauth/github/callback
```

- 在 Google Cloud Console 中逐字注册 `GOOGLE_REDIRECT_URI`。Google 的回调地址属于后端 API，不是手机端首页。
- 把手机站 HTTPS 域名加入 `FRONTEND_URL`，这样 `/api/auth/oauth/google` 才能保留正确的前端目标。
- 把 `com.quantdinger.mobile://login` 加入 `OAUTH_ALLOWED_REDIRECTS`，完成登录后才能回到已安装的 App。
- 未设置 `VITE_DEFAULT_SERVER_URL` 时，原生远端 H5 壳现在会先把当前 `https://m.example.com` 补成完整 OAuth 地址，再调用 Capacitor Browser。原生浏览器插件不能直接打开相对路径 `/api/...`。
- Android 已声明对应的 `com.quantdinger.mobile://login` intent filter。修改原生清单或插件后仍需重新打包。

<a id="build-client"></a>

## 构建

### H5 构建

```bash
pnpm build
pnpm preview
```

生产产物会输出到 `dist/`。

如果自行托管静态 H5，请确认：

- SPA 路由回退到 `index.html`
- `/api/` 已反向代理到 QuantDinger 后端
- 公网环境启用了 HTTPS
- 如果启用 OAuth，后端允许当前 H5 域名作为回跳地址

### 原生 App 固定远端 H5

仓库中已提交的 Android 壳，以及使用同一份 Capacitor 配置生成的 iOS 壳，会加载线上手机站：

```json
{
  "server": {
    "url": "https://m.quantdinger.com"
  }
}
```

这种模式下，Vue 页面、路由、文案、主题、接口调用等 Web 层改动，只要发布 `m.quantdinger.com` 就能让 App 用户看到更新，不需要重新下载安装 APK。只有涉及 Capacitor 插件、权限、图标、启动图、包名、系统级配置或应用商店要求时，才需要重新打 APK/IPA。

### Android

如果你要打包给自己的服务器使用，先在 `.env.production` 里写好默认后端地址：

```env
VITE_DEFAULT_SERVER_URL=https://api.example.com
VITE_PUBLIC_WEB_BASE_URL=https://m.example.com
```

然后再打包：

```bash
corepack enable
pnpm install
pnpm cap:assets
pnpm build:android
cd android
./gradlew assembleDebug
```

Windows PowerShell 示例：

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
pnpm.cmd cap:assets
pnpm.cmd build:android
cd android
.\gradlew.bat assembleDebug
```

也可以在 PowerShell 里临时指定一次，不改 `.env.production`：

```powershell
$env:VITE_DEFAULT_SERVER_URL = "https://api.example.com"
$env:VITE_PUBLIC_WEB_BASE_URL = "https://m.example.com"
pnpm.cmd build
pnpm.cmd exec cap sync android
cd android
.\gradlew.bat assembleDebug
```

Debug APK 输出位置：

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

发布版签名文件不会提交到仓库。请把 keystore 和签名配置保存在本机安全位置或 CI secrets 中。

### iOS

iOS 构建需要 macOS 和 Xcode。生成的 `ios/` 工程不会提交到仓库，首次构建前需要创建一次：

```bash
pnpm install
pnpm exec cap add ios
pnpm cap:assets
pnpm build:ios
pnpm cap:ios
```

在 iOS 真机测试第三方登录前，还要在生成的 Xcode 工程 `CFBundleURLTypes` 中注册 `com.quantdinger.mobile://login`。

<a id="verify"></a>

## 验证

```bash
pnpm test:i18n
pnpm test:unit
pnpm build
```

单元测试覆盖多语言完整性、交易请求与安全校验、策略参数与市场功能边界、六家交易所 WebSocket 解析、全部 12 种价格图表、视口保持、主题配置、AI 报告处理和原生 OAuth 地址生成。

多语言检查覆盖五种语言合并后的实际文案、插值参数、消息语法、静态键引用和重复键。单元测试支持 Windows、macOS 和 Linux。代码与仓库清理约定见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 目录结构

```text
QuantDinger-Mobile/
├── src/
│   ├── api/                # 请求封装和接口模块
│   ├── assets/             # 图片和静态资源
│   ├── components/         # 手机端通用组件
│   ├── config/             # 默认服务地址、H5 地址、主题等
│   ├── router/             # Vue Router 4
│   ├── stores/             # Pinia 状态
│   ├── styles/             # 全局样式
│   ├── utils/              # 工具函数
│   └── views/              # 页面模块
├── android/                # Capacitor Android 工程
├── public/                 # Web Manifest 和公开静态资源
├── resources/              # 原生图标与启动图源文件
├── tests/                  # 单元与浏览器回归检查
├── deploy/                 # Docker 镜像使用的 Nginx 模板
├── .github/workflows/      # 版本化 GHCR 镜像与静态包发布流程
├── capacitor.config.json
├── vite.config.js
├── package.json
└── LICENSE
```

## 技术栈

| 层级 | 技术 |
|------|------|
| 框架 | Vue 3 |
| 构建 | Vite 7 |
| 原生壳 | Capacitor 6 |
| 移动端 UI | Vant 4 |
| 状态管理 | Pinia |
| 路由 | Vue Router 4 |
| 多语言 | vue-i18n |
| 请求 | Axios |

<p align="right"><a href="#top">↑ 返回顶部</a></p>

<a id="help"></a>

## 常见问题

| 现象 | 排查方向 |
|------|----------|
| Vite 提示需要 Node 20.19+ 或 22.12+ | 切换到 Node 22 LTS。 |
| H5 刷新页面后 404 | Web 服务器没有配置 SPA 回退到 `index.html`。 |
| H5 接口跨域或请求失败 | 优先使用同源 `/api/` 反向代理；或者在后端显式放行当前 H5 域名。 |
| 手机访问不到本地后端 | 用电脑的局域网 IP，不要用 `localhost`。手机上的 `localhost` 指手机自己。 |
| Docker 容器启动了但接口不通 | 检查 `BACKEND_URL`，以及容器内部是否能访问这个地址。 |
| 只有已安装的 App 点击第三方登录后立即失败 | 确认部署的前端已经包含原生 OAuth 完整地址修复，并检查手机站同源 `/api/` 反向代理是否可访问。Capacitor Browser 不能打开相对路径 `/api/...`。 |
| OAuth 能打开服务商，但完成后回错页面 | 更新后端 `FRONTEND_URL` 和 `OAUTH_ALLOWED_REDIRECTS`，然后重启或重新部署后端。 |

## 相关仓库

| 仓库 | 作用 |
|------|------|
| [QuantDinger](https://github.com/OpenByteInc/QuantDinger) | 后端 API、Docker Compose、数据库服务和部署文档 |
| [QuantDinger-Vue](https://github.com/OpenByteInc/QuantDinger-Vue) | 桌面端 Web 前端 |
| **QuantDinger-Mobile** | 本仓库：手机端和 H5 前端 |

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
