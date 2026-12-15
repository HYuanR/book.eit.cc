# book.eit.cc

基于 Nuxt 4 + Vue 3 的纯静态书站，通过 GitHub Actions 构建并部署到 GitHub Pages。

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
│   ├── components/         # 公共组件（头部、页脚）
│   ├── composables/        # useResources 等组合式函数
│   ├── layouts/            # 页面布局
│   └── pages/              # 页面路由
├── config/
│   └── resources.json      # 全站静态资源与配置表
├── public/                 # 原样复制到输出目录的静态文件
│   ├── CNAME
│   └── assets/
│       ├── css/style.css
│       └── images/favicon.svg
├── server/
│   └── routes/             # 静态生成的 robots.txt / sitemap.xml / resources.json
├── .github/workflows/      # GitHub Actions 自动部署
├── nuxt.config.ts
├── package.json
└── tsconfig.json
```

## config/resources.json 说明

所有页面、组件和静态路由都从 `config/resources.json` 读取配置：

- `site`：站点名称、域名、语言、描述、版权、更新时间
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
  "href": "/chapter/01/",
  "updatedAt": "2026-12-16"
}
```

修改配置后提交推送，GitHub Actions 会自动重新生成并部署。
`assets.version` 变化会给 CSS/JS/favicon 链接追加新的 `?v=` 参数，用于刷新浏览器缓存。

## 主题切换

- 全局状态：`app/composables/useTheme.ts` 中的 `useTheme()`，基于 Nuxt `useState('theme')`
- 支持 `light` / `dark` 手动切换，并通过 `localStorage` 的 `book-theme` 持久化
- 首次访问未手动选择时跟随系统 `prefers-color-scheme`
- `app/plugins/theme.client.ts` 负责初始化与多标签页同步
- 头部按钮调用 `toggleTheme()`；`useGlobalHead()` 会同步更新 `theme-color`
