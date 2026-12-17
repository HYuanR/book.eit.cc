# book.eit.cc

基于 Nuxt 4 + Vue 3 的纯静态书站前端，支持多书籍书库、zreader 阅读器（React 岛接入）。所有书籍数据托管在独立资源站 `bres.eit.cc`，书站通过多资源站契约读取数据，便于长期扩展更多仓库与域名资源站。

## 本地开发

```bash
npm install      # postinstall 会同步资源站元数据并汉化 zreader
npm run dev      # 本地开发 http://localhost:3000
npm run generate # 同步元数据并生成静态站点到 .output/public
npm run preview  # 预览构建结果
```

单独同步资源数据（书站构建只需元数据，章节正文在运行时按需从资源站加载）：

```bash
npm run sync:resources                      # 仅同步站点/目录/清单元数据到系统临时目录（书站构建使用）
npm run sync:resources:full                 # 可选：把章节正文也同步到系统临时目录（不参与构建）
node scripts/sync-resources.mjs --meta-only # 兼容旧参数，等同 sync:resources
```

## 目录结构

```text
book.eit.cc/
├── app/                    # Nuxt 应用源码
│   ├── app.vue             # 根组件，注入全局 head 与顶部加载条
│   ├── error.vue           # 错误页
│   ├── components/         # 公共组件（头部、页脚、封面、TopLoadingBar、zreader React 岛）
│   ├── composables/        # useResources / useTheme / useBook / useUptime / useLocale / useTopLoading 等
│   ├── layouts/            # 页面布局
│   ├── plugins/            # theme / locale / loading / client-sync 客户端插件
│   ├── utils/              # clientCache（云端同步预留）、download 等
│   └── pages/              # 首页、书籍详情、章节阅读、搜索、分类、标签、静态说明页
├── config/
│   ├── resource-sites.json # 资源站注册表（支持多个仓库/域名资源站）
│   └── resource-cache.mjs  # 构建期临时缓存路径（系统临时目录，不落在 book 目录）
├── public/                 # 原样复制到输出目录的站点静态文件（CSS、favicon、CNAME）
├── scripts/
│   ├── sync-resources.mjs  # 从资源站拉取元数据到系统临时缓存目录
│   └── patch-zreader.cjs   # postinstall 汉化 zreader 界面
├── server/
│   ├── routes/             # 构建期内部数据路由 + robots / sitemap
│   └── utils/library.ts    # 读取临时缓存中的书籍元数据（剥离正文摘录）
├── .github/workflows/      # GitHub Actions 自动构建部署
└── nuxt.config.ts
```

## 数据与资源站分离

- `book.eit.cc` 仓库只保留前端程序与 `config/resource-sites.json`，**不存放** `config/books`、`content/books`、`resources.json`、封面 SVG、下载文件或搜索索引。
- `bres.eit.cc` 仓库负责托管全部书籍数据（源目录）：

```text
api/books/<bookId>.json        # 书籍清单（元数据 + 章节列表）
content/books/<bookId>/*.md    # 章节正文 Markdown
content/books/<bookId>/images/*.webp # 章节插图
assets/images/books/*.webp     # 封面
resources.json                 # 书站全站配置
scripts/build.mjs              # 生成 dist/ 资源站产物
```

- `bres.eit.cc` 构建后提供 `site.json`、`api/books.json`、`api/books/<id>.json`、`api/books/<id>/source.json`、`api/search-manifest.json`（搜索分片清单）、`api/search/lite/*.json`（轻量分片）、`api/search/full/*.json`（全文分片）、`api/search-index.json`、`api/search-index-lite.json`、`downloads/<id>.txt`、`content/books/...`、`assets/images/books/...`。
- 书站构建时由 `scripts/sync-resources.mjs --meta-only` 只同步站点配置、书籍目录和章节元数据到**系统临时目录**（`os.tmpdir()/book-eit-cc-resource-cache`，可通过 `BOOK_RESOURCE_CACHE` 覆盖）；`book.eit.cc` 仓库和目录中**不保留** `.resource-cache`、清单、目录、正文或任何书籍数据文件，book 只是纯前端壳子，所有数据文件都在 `bres.eit.cc`。**章节正文不会进入书站仓库或构建产物**，章节页只预渲染标题、简介、面包屑等元信息。
- 章节页 HTML 末尾内联极简引导脚本（`app/utils/chapterBootCore.js` / `chapterBoot.ts`），在 Nuxt/JSON/JS 模块加载完成之前就立即向 `bres.eit.cc/content/books/<bookId>/<slug>.md` 发起流式请求并直接把已到达正文渲染到页面，**加载多少就显示多少**；随后 Nuxt Vue 复用同一路流用 marked 渲染并显示进度，zreader 运行时并行预加载，就绪后无缝接管交互。
- 全站保持 **SPA** 导航：`app/plugins/chapter-links.client.ts` 在捕获阶段拦截章节链接点击，立即启动上述流式浮层并调用 Nuxt Router 切换路由，因此既有 SPA 体验又不等待 `_payload.json`/路由 JS 才显示正文；直开/刷新章节页由内联引导脚本处理。静态产物不包含 `/api`、`/downloads`、封面目录、正文或 `resources.json`。
- 阅读器支持插图：章节 Markdown 可用 `![说明](images/xxx.webp)`，前端基于章节 Markdown 地址解析相对路径为 `bres.eit.cc` 绝对 URL，为图片添加懒加载与 zreader 点击放大标记；构建期与阅读器均支持显示。资源站封面与章节插图统一为 **WebP**。
- 由于正文字符串不在预渲染 HTML 中，章节页的正文 SEO 会弱于纯静态模式（标题、描述、canonical、JSON-LD、sitemap 仍保留）；这是为了保证书站零正文、资源与展示彻底分离。
- 运行时请求：章节正文、封面、全书下载、搜索分片均直接指向对应资源站；搜索页通过 `app/utils/searchEngine.ts` 按 `search-manifest.json` 并行请求各站分片索引并逐片返回命中结果（有什么就先显示什么，不再等待整个索引下载完成），采用**最多 12 个并发 Worker 的线程池**按分片队列调度（轻量分片常驻 Worker 并在线程内缓存已解析分片，全文分片用一次性 Worker 完成即回收），避免分片数量很大时一次性创建上千线程。模糊/精确搜索使用轻量分片（合计约 10 MB，40 片），深度搜索使用全文分片（合计约 2.77 GB，5062 片）。
- 分类/标签浏览页按每页 24 部分页静态生成（`/categories/<分类>/`、`/categories/<分类>/page/<页码>/`、`/tags/<标签>/`、`/tags/<标签>/page/<页码>/`），避免把整类数千本书的列表塞进单个页面 payload；`/categories/**` 与 `/tags/**` 通过 `routeRules.prerender` 声明，修复中文动态路由 SPA 跳转时加载不到 `_payload.json` 而 404 的问题。
- 搜索性能优化（**不压缩/不裁剪任何正文内容**）：资源站为索引生成内容哈希版本号，分片 URL 带 `?v=版本`；浏览器 Worker 通过 Cache Storage（`book-search-shards-v1`）持久缓存完整未压缩分片，版本变化自动失效；文案匹配改为逐字段判断、中文直接 `indexOf` 不复制/不 lowercase 整章正文，英文按需 lowercase，结果只回传命中元数据与摘要。首次深度检索需拉取完整未压缩全文分片，后续查询/再次访问直接读取本地缓存分片。
- 搜索结果链接携带 `?q=关键词`，进入章节后自动滚动到匹配段落并高亮锁定（`.reader-search-hit`）。
- 兼容旧资源站：如果资源站没有 `search-manifest.json` 分片清单，则自动回退到 `search-index-lite.json` / `search-index.json` 单文件。
- 多个资源站：当前已启用 `bres.eit.cc` 与 `bres2.eit.cc`～`bres10.eit.cc` 共 10 个分布式资源仓库/域名（每个仓库独立 GitHub Pages 部署，产物均控制在 900 MB 以内、各预留约 100 MB 空间）；在 `config/resource-sites.json` 的 `sites` 数组继续增加仓库/域名即可；每个资源站需遵循 `book-resource-site/v1` 契约（根目录 `site.json`，提供目录、清单打包 `library.json`、正文、封面、下载、搜索索引路径）。

## 当前收录书籍（12183 部 / 16839 章）

> 在首批 95 部核心经典（下列）之外，已从公有领域古籍公开数字化资源（殆知阁古代文献）分五批收录 12194 部公版古籍：第二批 905 部（儒藏 110 部、易藏 99 部、诗藏 100 部、子藏 80 部、集藏 40 部、艺藏 375 部、医藏 30 部、佛藏 71 部）；第三批 4000 部（儒藏 300 部、易藏 120 部、史藏 700 部、子藏 550 部、诗藏 350 部、集藏 450 部、艺藏 22 部、医藏 350 部、佛藏 1158 部）；第四批 6242 部从殆知阁剩余 7542 部去重候选中按体积从小到大收录并分布到 bres2～bres5（儒藏 313 部、易藏 82 部、史藏 954 部、子藏 607 部、诗藏 239 部、集藏 1062 部、艺藏 25 部、医藏 432 部、佛藏 2528 部）；第五批 1047 部继续从殆知阁剩余候选中按体积从小到大收录并分布到 bres6～bres10（儒藏 131 部、易藏 39 部、史藏 217 部、子藏 80 部、诗藏 52 部、集藏 321 部、艺藏 7 部、医藏 80 部、佛藏 120 部；另有 203 部原在 bres～bres5 的书籍重分配到 bres6～bres10 以让每个仓库预留约 100 MB）。另有约 236 部更大文本（单部约 3–61 MB）因容量限制暂未收录。
> 数据清洗：已按内容相似度去重折叠 106 部高度相似/重复书目（12194 → 12088 部殆知阁古籍）；长尾书籍简介统一重写为「书名+作者/译者+类别+清洁摘录」，去除模板句、标题重复、藏经目录头、缺字 □ 与半截句；从原文抬头提取作者/译者与朝代（7083 部可识别，含角色「译/撰/著/述/造/录/纂/编/辑/注/疏/解/校/订」）；长尾书籍的随机评分已全部移除，仅首批 95 部核心经典保留评分；分类分布：哲学 6190、文学 2632、艺术 429、医学 896、历史 1542、军事 62、科学 77、政治 12、地理 343。

- 哲学（27）：道德经、传习录、理想国、庄子、素书、六祖坛经、论语、孟子、大学、中庸、近思录、礼记、周易、墨子、韩非子、荀子、列子、鬼谷子、颜氏家训、吕氏春秋、菜根谭、围炉夜话、小窗幽记、周礼、仪礼、孝经、尔雅
- 历史（16）：史记、中国史纲、旧制度与大革命、汉书、后汉书、三国志、左传、尚书、战国策、国语、晏子春秋、史通、资治通鉴、容斋随笔、春秋公羊传、春秋谷梁传
- 政治（3）：君主论、联邦党人文集、贞观政要
- 军事（6）：孙子兵法、黄石公三略、六韬、吴子、司马法、尉缭子
- 文学（33）：诗经、世说新语、文心雕龙、浮生六记、楚辞、古文观止、三国演义、水浒传、西游记、红楼梦、儒林外史、聊斋志异、封神演义、镜花缘、东周列国志、老残游记、官场现形记、二十年目睹之怪现状、孽海花、隋唐演义、说岳全传、三侠五义、儿女英雄传、唐诗三百首、宋词三百首、千家诗、诗品、人间词话、沧浪诗话、幽梦影、陶庵梦忆、阅微草堂笔记、随园诗话
- 地理（3）：山海经、水经注、徐霞客游记
- 科学（2）：梦溪笔谈、齐民要术
- 医学（5）：伤寒论、神农本草经、难经、黄帝内经、本草纲目

> 部分现当代作品及现代中文译本仍在版权保护期内，暂未收录全文；外文经典采用 Project Gutenberg 公版英文译本。

## 交互与加载

- 页面切换无淡入淡出，内容即时呈现。
- 全局顶部循环进度条（`TopLoadingBar`）：路由跳转、搜索索引加载、章节流式加载/阅读器加载时在页面顶部循环滚动动画，章节加载中还会显示已加载百分比或大小。
- `scripts/patch-zreader.cjs` 将 zreader 0.4.1 的阅读器、目录、设置、高亮、草稿编辑器及错误提示汉化为简体中文。
- 阅读器数据（高亮、笔记、书签、进度、草稿、设置）通过 `app/utils/clientCache.ts` 的 StorageAdapter 保存在 `book:v1:*`，同时记录结构化操作到 outbox，预留云端同步。

## 云端同步预留

- `app/utils/clientCache.ts`：本地缓存封装与同步协议客户端，outbox 键 `book:sync:v1:outbox`，元数据 `book:sync:v1:meta`。
- `app/composables/useClientSync.ts` 与 `app/plugins/client-sync.client.ts`：`syncNow()`、快照导出/导入、自动同步预留；调试入口 `window.__bookCacheSync`。
- 后端协议：`POST <endpoint>/v1/sync/push`、`GET <endpoint>/v1/sync/pull`。
- 同步开关与地址配置位于资源站的 `resources.json` 的 `sync` 节，默认关闭。

## 页面与路由

- `/`：书库首页（搜索、分类/标签入口）
- `/books/<bookId>/`：书籍详情与章节目录
- `/books/<bookId>/<chapter>/`：章节阅读页（运行时从资源站加载正文 + zreader + 复制/下载工具）
- `/search/`：模糊/精确/深度搜索与多条件筛选
- `/categories/`、`/tags/`：分类与标签总览及详情页
- `/about/`、`/feedback/`、`/infringement/`：静态说明页
- `/robots.txt`、`/sitemap.xml`：构建时生成，供搜索引擎使用

## 部署

- 资源仓库 `HYuanR/bres.eit.cc`：推送到 `main` 后由 GitHub Actions 执行 `node scripts/build.mjs` 并部署 `dist/` 到 `bres.eit.cc`。
- 书站仓库 `HYuanR/book.eit.cc`：推送到 `main` 后由 GitHub Actions 执行 `npm ci`、`npm run generate` 并部署 `.output/public` 到 `book.eit.cc`。
- 更新书籍数据时先推送资源仓库并等待部署完成，再触发/等待书站构建（书站构建会从线上资源站拉取最新数据）。

完整架构、搜索系统、资源站协议与后续路线见 [项目文档.md](./项目文档.md)。
