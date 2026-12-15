# book.eit.cc

基于 Nuxt 4 + Vue 3 的纯静态书站，支持多书籍书库、zreader 阅读器（React 岛接入），通过 GitHub Actions 构建并部署到 GitHub Pages。

## 本地开发

```bash
npm install
npm run dev      # 本地开发 http://localhost:3000
npm run generate # 生成静态站点到 .output/public
npm run preview  # 预览构建结果
```

## 目录结构

```text
book.eit.cc/
├── app/                    # Nuxt 应用源码
│   ├── app.vue             # 根组件，注入全局 head
│   ├── error.vue           # 错误页
│   ├── components/         # 公共组件（头部、页脚、封面、zreader React 岛）
│   ├── composables/        # useResources / useTheme / useBook / useUptime 等
│   ├── layouts/            # 页面布局
│   └── pages/
│       ├── index.vue                 # 书库首页
│       └── books/[bookId]/
│           ├── index.vue             # 书籍详情 + 章节目录
│           └── [chapter].vue         # 章节阅读页
├── config/
│   ├── resources.json      # 全站配置（站点信息、主题、资源表、导航、页面文案）
│   └── books/
│       └── daodejing.json  # 单本书籍元数据 + 章节清单
├── content/
│   └── books/
│       └── daodejing/      # 章节正文 Markdown（<slug>.md）
├── public/                 # 原样复制到输出目录的静态文件
│   ├── CNAME
│   └── assets/
│       ├── css/style.css
│       └── images/
│           ├── favicon.svg
│           └── books/daodejing.svg
├── server/
│   ├── routes/             # 静态生成的 robots / sitemap / resources / 书库数据接口
│   └── utils/library.ts    # 读取 config/books 与章节内容
├── .github/workflows/      # GitHub Actions 自动部署
├── nuxt.config.ts
├── package.json
└── tsconfig.json
```

## 当前收录书籍（22 部 / 793 章）

- 道德经（老子）
- 孙子兵法（孙武）
- 史记（司马迁）
- 汉书（班固）
- 后汉书（范晔）
- 三国志（陈寿）
- 庄子（庄周）
- 左传（左丘明）
- 论语（孔子弟子及再传弟子）
- 孟子（孟子）
- 大学（曾子）
- 中庸（子思）
- 六祖坛经（慧能）
- 近思录（朱熹、吕祖谦）
- 素书（黄石公）
- 黄石公三略（黄石公）
- 传习录（王阳明）
- 中国史纲（张荫麟）
- 理想国（柏拉图，英文公版译本文本）
- 君主论（马基雅维利，英文公版译文本）
- 旧制度与大革命（托克维尔，英文公版译文本）
- 联邦党人文集（汉密尔顿、麦迪逊、杰伊，英文公版文本）

> 部分现当代作品及现代中文译本仍在版权保护期内，暂未收录全文；外文经典目前采用 Project Gutenberg 公版英文译本。

完整架构、搜索系统、资源站规划与后续路线见 [项目文档.md](./项目文档.md)。

## 多书籍结构

### 1. 书籍清单：`config/books/<bookId>.json`

```json
{
  "id": "daodejing",
  "title": "道德经",
  "author": "老子",
  "description": "书籍简介",
  "cover": "/assets/images/books/daodejing.svg",
  "tags": ["道家", "先秦", "哲学"],
  "order": 1,
  "updatedAt": "2026-12-16",
  "chapters": [
    {
      "slug": "01",
      "title": "道可道，非常道",
      "description": "章节摘要",
      "label": "第 1 章",
      "number": "1",
      "part": "道经",
      "updatedAt": "2026-12-16"
    }
  ]
}
```

`cover` 可省略：没有封面图时会自动使用 CSS 排版生成文字封面。`part` 可用来给章节分组（如道经/德经），未填写则不显示分组标题。

### 2. 章节正文：`content/books/<bookId>/<slug>.md`

- 只写正文 Markdown，不要写一级标题（阅读器会自动显示章节标题）
- 章节链接自动生成为 `/books/<bookId>/<slug>/`
- `nuxt.config.ts` 会自动扫描 `config/books/*.json` 并生成所有书籍页、章节页和对应 JSON 接口的静态预渲染路由

### 3. 添加一本新书

1. 新建 `config/books/<bookId>.json`
2. 新建 `content/books/<bookId>/` 并放入章节 Markdown
3. 需要封面可在 `public/assets/images/books/` 放一张图并写入 `cover`
4. 推送到 `main`，GitHub Actions 会自动构建部署

## 全站配置：`config/resources.json`

- `site`：站点名称、域名、语言、描述、上线时间（`launchedAt`，取 eit.cc 域名注册时间 `2010-07-13T02:30:01Z`）、版权、更新时间
- `theme`：浅色/深色浏览器主题色
- `assets`：favicon、样式表、脚本路径和缓存版本号
- `navigation`：顶部导航
- `footerNavigation`：页脚链接分组（关于站点、网站地图、反馈建议、侵权投诉；网站地图指向 `/sitemap.xml`）
- `contact`：站长联系邮箱，用于反馈与投诉
- `pages`：书库首页与书籍页文案

修改配置后提交推送，GitHub Actions 会自动重新生成并部署。
`assets.version` 变化会给 CSS/JS/favicon 链接追加新的 `?v=` 参数，用于刷新浏览器缓存。

## 主题切换

- 全局状态：`app/composables/useTheme.ts` 中的 `useTheme()`，基于 Nuxt `useState('theme')`
- 支持 `light` / `dark` 手动切换，并通过 `localStorage` 的 `book-theme` 持久化
- 首次访问未手动选择时跟随系统 `prefers-color-scheme`
- `app/plugins/theme.client.ts` 负责初始化与多标签页同步
- 头部按钮调用 `toggleTheme()`；`useGlobalHead()` 会同步更新 `theme-color`

## 页面与数据接口

- `/`：书库首页，响应式书籍卡片网格，支持按书名、作者、标签搜索
- `/books/<bookId>/`：书籍详情页，展示封面、作者、简介、标签、分组章节目录
- `/books/<bookId>/<chapter>/`：章节阅读页，服务端输出静态正文兜底，客户端挂载 zreader 阅读器接管高亮、笔记、书签、进度、设置等交互
- `/about/`：关于站点
- `/feedback/`：反馈建议（通过站长邮箱联系）
- `/infringement/`：侵权投诉（通过站长邮箱联系）
- `/api/books.json`、`/api/books/<bookId>.json`、`/api/books/<bookId>/chapters/<slug>.json`：构建时生成的书库/书籍/章节静态数据
- `/robots.txt`、`/sitemap.xml`、`/resources.json`：构建时生成；`/sitemap.xml` 供搜索引擎使用，页脚「网站地图」直接指向它
