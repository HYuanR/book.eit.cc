# book.eit.cc

基于 Nuxt 4 + Vue 3 的纯静态书站，通过 GitHub Actions 构建并部署到 GitHub Pages。

## 本地开发

```bash
npm install
npm run dev      # 本地开发 http://localhost:3000
npm run generate # 生成静态站点到 .output/public
npm run preview  # 预览构建结果
```

## 目录说明

- `resources.json`：全站静态资源与配置表（站点信息、导航、SEO、样式/脚本资源、章节列表）
- `app/`：Nuxt 应用源码（页面、组件、布局、composables）
- `public/`：原样复制到输出目录的静态文件（CSS、JS、favicon、CNAME）
- `server/routes/`：静态生成的 `robots.txt`、`sitemap.xml`、`resources.json`
- `.github/workflows/deploy.yml`：推送到 `main` 后自动构建并部署到 GitHub Pages

## resources.json 说明

所有页面、组件和静态路由都从 `resources.json` 读取配置：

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

修改 `resources.json` 后提交推送，GitHub Actions 会自动重新生成并部署。
`assets.version` 变化会给 CSS/JS/favicon 链接追加新的 `?v=` 参数，用于刷新浏览器缓存。
