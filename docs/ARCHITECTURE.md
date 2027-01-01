# 楠栖镇技术架构

[回到开发指南](../README.md) · [协作规则](../AGENTS.md) · [交接记录](HANDOVER.md)

## 请求与页面

浏览器加载 Vue 3 单页应用。开发时 Vite 将同源 `/api` 请求转给 Express，前端构建产物在 `client/dist/`。部署时让静态资源优先命中真实文件，保留 `/api/` 路由，其余前端路径回到 `index.html`。使用 Express 托管时，`server/index.js` 会在启动时检查构建目录。

| 修改点 | 入口与约定 |
| --- | --- |
| 页面框架 | `client/src/main.js` 加载 `App.vue` 与 `router.js`。`App.vue` 提供居民、昼夜状态和工具页顶部导航。登录、注册、找回密码共用 `/login`，标题由 `views/AuthView.vue` 管理。 |
| 样式与组件 | `client/src/styles/` 存放 `tokens.css`、`town.css` 与 `interiors.css`。`client/src/ui/` 提供确认框、密码输入、Markdown 编辑与预览等。 |
| 工具导航 | `client/src/tools/index.js` 的 `builtinTools` 定义工具标识、名称、图标、路径与简介。路由名与工具标识一致，`App.vue` 据此选择门牌与浏览器标题。地图使用这份清单，另有旧接口 `/api/tools`。 |
| 请求 | `client/src/api.js` 处理 JSON 请求、登录状态、游客空间、401 与限流。上传、下载等特殊请求也要保留正确的身份头和错误处理。 |

## 地图、居民与游戏

从 `client/src/views/HomeView.vue` 进入 `TownScene.vue`。后者负责界面标记、指南、居民名册和弹窗，按需加载 `world/start.js`，离开时释放场景。下表的前端路径相对 `client/src/views/`。

| 模块 | 作用 | 改动时重点检查 |
| --- | --- | --- |
| `world/layout.js` | 统一定义建筑、摊位、路网、区域、目标点与游戏坐标 | 主镇、风铃街、溪畔集市共用一个世界。新增目标须能从出生点往返。 |
| `world/guide.js`、`TownScene.vue` | 指南用独立正交相机俯瞰当前场景，按昼夜各缓存一张图。地名指向 `waypoints` 的投影位置 | WebGL 像素从底部开始读取，只翻转画布。扩建后检查取景范围、地标遮挡和窄屏点击范围。 |
| `world/village3d.js`、`world/terrain.js`、`world/buildings.js`、`world/props.js`、`world/grove.js` | 生成 Three.js 地面、建筑、摊位、树木与交互位置 | 模型、门口、碰撞和遮挡范围一起核对，兼顾日夜与低性能设备。 |
| `world/start.js`、`world/routes.js`、`world/camera.js`、`village.js` | 输入、渲染循环、寻路、镜头和角色 | 检查树冠遮挡、近门框头部、最远全景、跨桥、水面和不可达落点。 |
| `residents.js`、`ResidentMenu.vue` | 在线位置同步、昵称与形象修改 | `/api/town/count` 可公开读取。`/presence`、`/leave`、`/profile` 位于 `/api/town` 下，须登录。 |
| `TownGames.vue`、`ArcadeRound.vue`、`arcade.js` | 挑战列表、对局、成绩与小镇榜 | 游戏 ID 同步维护在前端定义、地图坐标、`server/routes/games.js` 和测试中。 |

在线居民通过轮询同步。`server/routes/town.js` 在进程内按账号保留最新格子和活动时间，用标签页标识处理离开事件。3D 世界使用半米网格，修改网格尺寸时同步检查服务端对 `world` 格子编号的校验。页面隐藏或卸载会尝试注销当前位置。

`/api/town/games/:game` 的榜单允许游客查看，记分对局需要登录。`town_best` 持久化每人每款游戏的个人最佳。计时项目取较小值，其他项目取较大值。进行中的对局与在线状态只在进程内，重启会丢失。扩展为多进程时需处理状态共享和定时任务重复执行。

## 账号与数据边界

`server/index.js` 挂载路由。身份验证集中在 `server/auth.js`，邮箱验证码、注册、登录和密码重置在 `server/routes/auth.js`。

- `requireAuth` 根据 Bearer 令牌确认用户，管理员接口另用 `requireAdmin` 校验。注册只创建普通居民。管理员身份和专属形象由服务端决定。
- `requireSpace` 优先验证登录令牌，未带登录令牌时使用 `X-Space-Token` 识别游客空间。失效登录令牌返回 401。不要将传入的用户 ID 或空间 ID 直接作为数据访问凭据。
- `server/spaces.js` 仅在账号尚无独立空间、游客空间未绑定其他账号时允许首次绑定。已有账号空间不会自动合并其他游客数据。退出后核查游客无法再访问已绑定账号的内容。
- `server/db.js` 初始化 SQLite、外键和 WAL。部分路由模块加载时也会建表或执行迁移。新增数据时确定按用户、空间还是房间隔离，查询、修改、导出和删除都要验证归属。

## 风铃街

- `server/routes/shops/official.js` 将随版本发布的三个内置应用绑定到正式店铺。`shop_official` 单独关联产品与店铺，标记只来自服务端。启动时在立即事务里查重，优先 02、06、08，冲突只选其他空地。没有配置运营者且无法确定唯一管理员时，跳过新增。重启保留手动打烊状态。没有删除、转移或重命名已有店铺。
- `client/src/views/shops/official/` 包含三店的门面、可走动室内与按需加载的工具。`world/buildings/official.js` 负责实景建筑。商店编号和门牌号分开，前端按 `official` 区分内置工具。运营者可在手账回信与暂停营业。自营店不接受外链替换、合伙或代售。

- `world/street.js` 以门牌确定地块，以店铺编号标识店铺。地图仅取公开目录，`village3d.js` 在营业店与花园之间切换，门牌直接投影到实景指南。共享链接用店铺编号，步行或定位同时核对编号和门牌，避免旧链接误入新店。
- `App.vue` 只在地图与风铃街间缓存 `HomeView`。离开时暂停渲染、输入和居民同步，回到原地图后更新门面。街内切页替换当前历史项。直接打开分享链接时没有旧地图，关闭后按门牌定位。
- `client/src/views/shops/` 包含场景画布、手绘像素画、装修台和手账。`street.js` 负责页面状态，`tour.js` 只读写本机示范记录。手绘作品以 `px:` 和 256 个调色板索引保存，0 表示透明。保留旧色表顺序以便重现历史明信片。
- `server/routes/shops/` 在启动时创建 SQLite 表。`GET /api/shops` 按当前身份返回名录、可编辑的店铺和本人的通信记录，游客只读营业版。`POST /api/shops` 要求登录，用立即事务检查角色、版本和名额并返回最新状态。客户端的体验角色不影响服务器授权。
- `schema.js` 用事务迁移旧的店主唯一约束，保留店铺编号、自增序列和关联记录，核验外键后恢复原外键开关。多店操作必须指定店铺编号，创建返回 `createdShopId`。上线后不得直接恢复店主唯一约束。
- `check.js` 送审时校验公开 HTTPS 域名和产品信息。仅解析地址，无服务端代请求。审核界面展示完整地址，访客页面显示目标域名，新标签页与来源页面隔离。已发布地址内容可能变化，仍需人工核查。
- `shops` 分开存储草稿、审核快照、营业版和上一版。保存和送审校验版本号。首次发布才分配独立门牌，打烊保留，下架释放。换画、改标题、网址或活动才换期。仅改变装修保留当期共创结果。一次性副钥匙在 24 小时后失效，撤权后旧页面也不能保存。
- `shop_posts`、`shop_cards`、`shop_votes`、`shop_favorites`、`shop_visits` 按店铺和居民隔离。纪念卡与采纳记录使用同一条数据，每店每期只允许一张。来访按北京时间自然日去重，不存路径。当前手账一次读取全部相关来信，扩量前补充分页与限频。

## 四个工具

前端目录相对 `client/src/tools/`，后端模块相对 `server/routes/`。

| 工具 | 模块 | 关键约定 |
| --- | --- | --- |
| 听雨书院 | `tang-poetry/TangPoetry.vue` | `/tools/poem` 内嵌 `client/public/tools/poem/index.html`，同步夜间样式和顶部高度。保留 `/tools/tang-poetry` 跳转。更新静态文件时验证实际引用的资源均已纳入版本控制。 |
| 求职事务所 | `recruitment/RecruitmentTracker.vue` 与 `recruitment/` | `/api/recruitment` 按空间访问。公司下可以有多条投递，再关联节点与笔记。改动状态时同时核对列表、看板、统计和提醒。日程与跟进分别开关，收件人取账号注册邮箱。 |
| 星灯文献馆 | `literature/LiteratureTracker.vue` 与 `literature/` | `/api/literature` 按空间访问。`papers.js` 接收 PDF、TXT、Markdown，单文件上限 20 MiB，单批最多 300 件。提取文本后再由用户触发分析。`analysis.js` 管理分析任务，`export.js` 提供导出。 |
| 暖灯合租屋 | `roomie/RoomieApp.vue` 与 `roomie.js` | `/api/roomie` 要求登录。创建、加入房间后，房内接口还要校验成员关系。修改账目时验证分摊精确到分、付款与收款确认以及跨房间隔离。 |

新增带地图入口的工具时，按顺序补齐工具清单、路由、地图布局和交互、服务端接口与权限、回归测试。沿用现有独立模块目录和表名前缀。主要界面变化参考 [设计约定](DESIGN.md)。

## 扫描版 PDF

`server/text-extract.js` 通过 `pdf-parse` 提取文本。去除两端空白后少于 80 个字符时，使用 Tesseract.js 逐页识别整份文档的简体中文和英语。大文档会增加内存和耗时，验证时先用小型合成样本。

检查 `server/tessdata/` 中是否已有 `chi_sim.traineddata.gz` 和 `eng.traineddata.gz`。下列命令适合在 Linux 云端仓库根目录执行。先校验已有资源，缺失时再准备语言包。

```sh
gzip -t server/tessdata/chi_sim.traineddata.gz server/tessdata/eng.traineddata.gz
```

若环境未预装，可在独立目录安装固定版本的数据包，仅补缺失文件，不改项目依赖或覆盖已有语言包。

```sh
(
  set -eu
  data_dir=$(mktemp -d)
  npm install --prefix "$data_dir" --no-save --package-lock=false --ignore-scripts \
    @tesseract.js-data/chi_sim@1.0.0 @tesseract.js-data/eng@1.0.0
  mkdir -p server/tessdata
  for lang in chi_sim eng
  do
    file="$lang.traineddata.gz"
    src="$data_dir/node_modules/@tesseract.js-data/$lang/4.0.0/$file"
    gzip -t "$src"
    cp -n "$src" "server/tessdata/$file"
    gzip -t "server/tessdata/$file"
  done
)
```

压缩文件校验只确认文件完整。要验证识别能力，还应上传不含真实资料的扫描样本，检查提取的中英文。无需调用付费分析服务。

## 启动副作用与数据保护

| 对象 | 开发与维护注意事项 |
| --- | --- |
| `server/.env` 和进程变量 | `server/mailer.js` 读取可选环境文件，已有进程变量优先。配置管理员时涉及 `ADMIN_USERNAME`、`ADMIN_PASSWORD`、`ADMIN_EMAIL`，管理员邮箱可回退到 `MAIL_TO`。勿将配置值写进仓库。 |
| 发信与外部接口 | 发信读取 `SMTP_HOST`、`SMTP_PORT`、`SMTP_SECURE`、`SMTP_USER`、`SMTP_PASS`，还会回退到数据库配置。启动后调度器约 5 秒开始首轮，之后每轮结束约 60 秒再检查。开发时使用无凭据的干净数据库和隔离环境。邮件测试用模拟发送器，未经授权不外发。 |
| AI 配置 | 求职识别可使用空间配置或全局配置，文献馆按空间独立保存。系统可能将用户提交的材料传给配置的模型服务。开发验证使用合成数据和模拟响应。 |
| `server/data.db`、`server/uploads/` | 数据库含用户、会话、业务记录和服务配置，文献原文件另存于 `server/uploads/literature/`。备份需考虑 SQLite 一致性、上传文件和配置。单工具导出只覆盖部分数据。不要把运行中的数据库主文件单独拷贝当作完整备份。 |
| `server/tessdata/`、`client/dist/` | 前者是额外准备的语言数据，后者可重新构建。发布时保留语言数据，确认静态入口与其引用资源版本一致。 |

`server/tests/town.test.js` 将后端模块复制到临时目录，在独立数据库上测试接口，替换外发邮件等操作，结束后清理。新增跨用户或跨房间功能时补上拒绝越权的用例。服务端集成测试与浏览器验收各有范围，运行步骤见 [开发指南](../README.md#测试与构建)。
