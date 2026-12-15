# book.eit.cc

基于 Nuxt 4 + Vue 3 的纯静态书站，阅读器使用 [zreader](https://github.com/Alchemyst-ai/zreader)（React 岛接入），通过 GitHub Actions 构建并部署到 GitHub Pages。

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
│   ├── components/         # 公共组件（头部、页脚、zreader React 岛）
│   ├── composables/        # useResources / useTheme / useBook 等组合式函数
│   ├── layouts/            # 页面布局
│   └── pages/              # 页面路由（首页、章节目录、章节阅读页）
├── config/
│   └── resources.json      # 全站静态资源与配置表
├── content/
│   └── chapters/           # 章节正文 Markdown 源文件（<slug>.md）
├── public/                 # 原样复制到输出目录的静态文件
│   ├── CNAME
│   └── assets/
│       ├── css/style.css
│       └── images/favicon.svg
├── server/
│   └── routes/             # robots.txt / sitemap.xml / resources.json / 章节数据接口
├── .github/workflows/      # GitHub Actions 自动部署
├── nuxt.config.ts
├── package.json
└── tsconfig.json
```

## config/resources.json 说明

所有页面、组件和静态路由都从 `config/resources.json` 读取配置：

- `site`：站点名称、域名、语言、描述、上线时间（`launchedAt`，取 eit.cc 域名注册时间 `2010-07-13T02:30:01Z`）、版权、更新时间
- `book`：书籍 id、书名、作者、简介（阅读器书目标题与作者取自这里）
- `theme`：浅色/深色浏览器主题色
- `assets`：favicon、样式表、脚本路径和缓存版本号
- `navigation`：顶部导航
- `pages`：首页与章节目录页文案
- `chapters`：章节列表，格式示例：

```json
{
  "slug": "01",
  "title": "第 1 章 章节标题",
  "description": "章节摘要",
  "label": "第 1 章",
  "number": "1",
  "part": "道经",
  "href": "/chapter/01/",
  "updatedAt": "2026-12-16"
}
```

修改配置后提交推送，GitHub Actions 会自动重新生成并部署。
`assets.version` 变化会给 CSS/JS/favicon 链接追加新的 `?v=` 参数，用于刷新浏览器缓存。

## 章节与阅读器

- 正文写在各章节的 Markdown 文件：`content/chapters/<slug>.md`
- 在 `config/resources.json` 的 `chapters` 中登记章节元数据，`nuxt.config.ts` 会自动把所有章节加入静态预渲染路由
- `server/routes/api/chapters/[slug].json.ts` 在构建时用 `zreader/content` 的 `renderMarkdown` 渲染正文并输出静态 JSON
- `app/pages/chapter/[slug].vue` 服务端先输出完整正文作为首屏与 SEO 兜底，客户端再挂载 `app/components/ReaderIsland.vue` 中的 zreader 阅读器接管高亮、笔记、书签、进度、设置等交互
- 阅读器 UI 懒加载 `zreader/styles.css` 和 React/zreader 依赖，只在章节页加载
- 主题与站点主题同步（`light` / `dark`），zreader 内切换会写回 `localStorage` 的 `book-theme`

### 添加新章节

1. 在 `content/chapters/` 新建 `<slug>.md`（正文不要重复写一级标题，阅读器会自动显示章节标题）
2. 在 `config/resources.json` 的 `chapters` 中添加对应元数据
3. 推送到 `main`，等待 GitHub Actions 构建部署

## 主题切换

- 全局状态：`app/composables/useTheme.ts` 中的 `useTheme()`，基于 Nuxt `useState('theme')`
- 支持 `light` / `dark` 手动切换，并通过 `localStorage` 的 `book-theme` 持久化
- 首次访问未手动选择时跟随系统 `prefers-color-scheme`
- `app/plugins/theme.client.ts` 负责初始化与多标签页同步
- 头部按钮调用 `toggleTheme()`；`useGlobalHead()` 会同步更新 `theme-color`
