# 楠栖镇

一个可步行探索的 3D 像素小镇。居民可以从主镇走到风铃街和溪畔集市，在地图上遇见在线邻居，或到游艺阁参加六项挑战。主镇的四栋建筑也是可直接访问的工具页面。

| 地点 | 入口 | 用途 |
| --- | --- | --- |
| 听雨书院 | `/tools/poem` | 整本书阅读、诗文收藏与背诵 |
| 求职事务所 | `/tools/recruitment` | 投递跟踪、看板、仪表盘、复盘笔记与邮件提醒 |
| 星灯文献馆 | `/tools/literature` | 上传文献、文本提取与 OCR、自定义分析字段、Excel 和 JSON 导出 |
| 暖灯合租屋 | `/tools/roomie` | 房间公约、值日、物品、分摊与结算 |
| 风铃街 | `/street` 逛街，`/street?open=1` 开店 | 八个独立门牌，同一居民可开多店。支持外链产品、作品和反馈，见[试玩流程](docs/ROADMAP.md) |

官方自营店入口为 `/street?tour=off&page=official`，含图片压缩、像素明信片和萤火翻牌。首次启动需配置运营管理员或使用已有的唯一管理员。开发演练使用隔离数据库和测试账号。

游客可以逛地图、试游戏和使用部分工具。居民在 `/login` 通过邮箱登记，可选择形象、修改昵称。验证码 10 分钟有效，30 秒后可重发。支持密码登录、验证码登录与找回密码。在线互动、榜单记分和合租协作需要登录。

## 新任务先读

先看 [协作规则](AGENTS.md) 和 [交接进度](docs/HANDOVER.md)。在仓库根目录核对工作区和 GitHub 上当前的 `master`。云端任务可能保留较早的代码，分支名也可能是 `work`。

```sh
git status --short --branch
git rev-parse HEAD
git ls-remote --heads origin master
```

若两端提交不同，先查清本地工作和远端差异，按协作规则选择开发基准。保留未提交修改。更新 `master` 可能触发正式站部署。

## 运行开发版

建议使用 **Node.js 24** 和 npm。仓库锁定的 `pdfjs-dist` 需要至少 Node.js 22.13。前端与后端分别维护锁文件，根目录提供启动与构建命令。

使用独立开发目录和测试数据。后端启动会初始化 SQLite、同步配置的管理员、重置未完成的文献分析并启动邮件调度。**不要复制线上数据库、上传目录、环境文件或真实发信凭据来跑预览。** 浏览小镇无需配置邮件或 AI。

首次安装或锁文件变化时，在根目录执行以下命令。云端已准备好匹配的依赖时可跳过安装。

```sh
npm --prefix client ci --registry=https://registry.npmjs.org/ --replace-registry-host=always
npm --prefix server ci --registry=https://registry.npmjs.org/ --replace-registry-host=always
```

本机运行 `npm run dev` 会同时启动 Vite 与 Express。默认打开 [开发首页](http://localhost:5173/)，Vite 将 `/api` 转给本机的 3000 端口。首页地图需要 WebGL 2，渲染失败时仍可通过备用入口访问工具和游艺阁。

### 云端私有预览

使用现有的 5173 预览入口。若尚未启动服务，在两个终端分别运行以下命令。不要与 `npm run dev` 重复启动。

```sh
# 终端一
npm --prefix server start
```

```sh
# 终端二，仅在隔离的云端开发环境里监听预览接口
npm --prefix client run dev -- --host 0.0.0.0 --port 5173 --strictPort
```

打开 5173 的私有预览，确认首页显示，并检查同一入口的 `/api/town/count` 返回含 `total` 和 `online` 的 JSON。后端保持本机监听，无需开放 3000。若接口失败，先检查后端端口是否与 [Vite 代理](client/vite.config.js) 一致。

## 测试与构建

```sh
node --test client/tests/camera.test.mjs client/tests/world.test.mjs client/tests/shops.test.mjs
npm --prefix server test
npm run build
```

- 前端测试覆盖镜头、遮挡、碰撞和路径可达性。地图变化还要在支持 WebGL 2 的浏览器验证移动、旋转、缩放、昼夜与建筑入口。
- 后端测试使用临时数据库、模拟邮件和测试数据，覆盖登录、榜单和工具流程。它不验证真实邮件送达或外部 AI 可用性。
- 构建产物在 `client/dist/`。构建后可在独立开发目录运行 `npm start`，由 Express 托管静态文件与接口。先停掉占用同一端口的开发后端。测试工具直达、刷新及返回小镇。

扫描版 PDF 需要额外的中英文语言包。安装和校验步骤见 [架构与数据边界](docs/ARCHITECTURE.md#扫描版-pdf)。

## 文档索引

| 要解决的问题 | 文档 |
| --- | --- |
| 当前有哪些功能，哪些仍是设想 | [产品说明](docs/PRODUCT.md) |
| 页面与小镇的风格如何保持一致 | [设计约定](docs/DESIGN.md) |
| 怎样修改地图、工具、接口与数据 | [技术架构](docs/ARCHITECTURE.md) |
| 过去为什么这样设计 | [决策记录](docs/DECISIONS.md) |
| 开店、经营与共创如何分阶段推进 | [建设计划](docs/ROADMAP.md) |
| 上次做到哪里，下一步如何接续 | [交接记录](docs/HANDOVER.md) |
