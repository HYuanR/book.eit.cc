#!/usr/bin/env node
/**
 * zreader 0.4.1 ships hard-coded English UI strings.
 * This postinstall script localizes the bundled React reader and core error messages
 * into Simplified Chinese. It is idempotent: the original file is kept as *.orig.
 */
const fs = require('node:fs')
const path = require('node:path')
const parser = require('@babel/parser')

const root = path.resolve(__dirname, '..')
const MARKER = '/* book.eit.cc zh-CN localization */'

const stringMap = {
  // Settings
  'Reading settings': '阅读设置',
  'Theme': '主题',
  'Auto': '跟随系统',
  'Light': '浅色',
  'Sepia': '护眼',
  'Dark': '深色',
  'Text size': '字号',
  'Line spacing': '行距',
  'Line width': '版心宽度',
  'Font': '字体',
  'Serif': '宋体',
  'Sans': '黑体',
  'Mono': '等宽',
  'Tight': '紧凑',
  'Normal': '标准',
  'Relaxed': '宽松',
  'Narrow': '窄',
  'Wide': '宽',
  'Highlight mode': '高亮模式',
  'Tap any sentence to highlight it.': '点击任意句子即可高亮。',
  'Reset reading settings': '重置阅读设置',
  'Your data': '你的阅读数据',
  'Stored only in this browser': '仅保存在当前浏览器',
  'Highlights, notes, bookmarks and scratchpads are removed if site data is cleared. Export a backup now and then.': '清除站点数据会同时删除高亮、笔记、书签和草稿，请定期导出备份。',
  'Export backup': '导出备份',
  'Import backup': '导入备份',
  'Highlights (.md)': '导出高亮 (.md)',
  'Replace existing data on import': '导入时替换现有数据',
  'Remove unused images': '清理未使用图片',
  'No unused images': '没有未使用的图片',
  'Ask the browser to keep this data': '请求浏览器持久保存数据',
  'This browser will keep your reader data.': '浏览器将持久保存你的阅读数据。',
  'The browser did not grant persistent storage.': '浏览器未授予持久化存储权限。',
  'Import failed': '导入失败',
  'Export failed': '导出失败',
  ' in notes and scratchpads,': '位于笔记和草稿中，',
  ' image': '张图片',

  // Highlight / note / selection
  'Highlight': '高亮',
  'Highlight colour': '高亮颜色',
  'Change the colour, add a note, or remove it.': '可以更改颜色、添加笔记或删除高亮。',
  'Note': '笔记',
  'Add note': '添加笔记',
  'Add a note…': '添加笔记…',
  'Images in this note': '笔记中的图片',
  'Add image': '添加图片',
  'Remove image': '移除图片',
  'Delete': '删除',
  'Delete highlight': '删除高亮',
  'Highlight deleted': '高亮已删除',
  'Couldn\'t add the image': '添加图片失败',
  'Copy': '复制',
  'To scratchpad': '加入草稿',
  'Selection actions': '划词操作',
  'Whole sentence': '整句',
  'Quote to scratchpad': '引用到草稿',
  'Dismiss': '取消',
  'Highlight mode: tap a sentence': '高亮模式：点击句子',
  'Highlights can\'t be drawn in this browser': '当前浏览器无法绘制高亮',
  'They are still saved and listed under Contents → Highlights.': '高亮仍会保存并显示在「目录 → 高亮」中。',
  'Resumed at ': '已恢复至 ',
  'Start from top': '从头开始',

  // Bookmarks / contents
  'Contents, highlights and bookmarks': '目录、高亮与书签',
  'Back to book': '返回书籍',
  'Bookmark this place': '书签当前位置',
  'Remove bookmark': '移除书签',
  'Bookmarked': '已添加书签',
  'Bookmark removed': '书签已移除',
  'Find it under Contents → Bookmarks.': '可在「目录 → 书签」中查看。',
  'Contents': '目录',
  'Highlights': '高亮',
  'Bookmarks': '书签',
  'Completed': '已完成',
  'Unplaced': '未定位',
  'The passage changed and this highlight could not be placed': '原文已变动，该高亮无法定位',
  'Search highlights and notes': '搜索高亮与笔记',
  'Search highlights': '搜索高亮',
  'No matches.': '没有匹配结果。',
  'Select text — or turn on highlight mode and tap a sentence — to highlight it.': '选择文字，或开启高亮模式后点击句子，即可添加高亮。',
  'Use the bookmark button to save your place.': '使用书签按钮保存当前位置。',

  // Scratchpad / reader chrome
  'Scratchpad': '草稿',
  'Scratchpad (markdown)': '草稿（Markdown）',
  'Scratchpad options': '草稿选项',
  'Scratchpad cleared': '草稿已清空',
  'Close scratchpad': '关闭草稿',
  'Write in markdown. - [ ] makes a checklist item.': '使用 Markdown 书写，- [ ] 可创建清单项。',
  'Markdown copied': 'Markdown 已复制',
  'Clear': '清空',
  'Copy markdown': '复制 Markdown',
  'Download .md': '下载 .md',
  'Book': '书籍',
  'Chapter': '章节',
  'Chapters': '目录',
  'Chapter progress': '章节进度',
  'All books': '全部书籍',
  'Added to scratchpad': '已添加到草稿',
  'Copied to the chapter\'s scratchpad': '已复制到本章草稿',
  'Copied': '已复制',
  'Could not copy': '复制失败',
  'Notes and checklists saved in this browser.': '笔记与清单保存在当前浏览器中。',
  'Undo': '撤销',
  'Previous': '上一章',
  'Next': '下一章',
  'Mark chapter as read': '标记本章为已读',
  'Back to book': '返回书籍',

  // Book shelf / nav
  'Books': '书籍',
  'Book progress': '书籍进度',
  'Continue reading': '继续阅读',
  'Start reading': '开始阅读',
  'Continue': '继续',
  'Start': '开始',
  'Read': '已读',
  'Finished': '已完成',
  ' chapters read': ' 章已读',
  ' highlights': ' 条高亮',
  ' bookmarks': ' 个书签',
  'No books published yet.': '暂未上架书籍。',

  // Offline
  'Save for offline': '离线保存',
  'Saving': '保存中',
  'Available offline': '已可离线阅读',
  'Saved for offline reading': '已保存，可离线阅读',
  'Removed the offline copy': '已移除离线副本',
  'Couldn\'t remove it': '移除失败',
  'Couldn\'t save for offline': '离线保存失败',
  'The offline worker isn\'t active yet': '离线服务尚未就绪',
  'Remove': '移除',

  // Image viewer / images
  'Close': '关闭',
  'Image': '图片',
  'Zoom in': '放大',
  'Zoom out': '缩小',
  'Reset zoom': '重置缩放',
  'Use + and - to zoom, 0 to reset, Escape to close.': '使用 + 和 - 缩放，0 重置，Esc 关闭。',
  'Image not found in this browser': '当前浏览器中找不到图片',
  'Adding images is turned off': '图片添加功能已关闭',
  'Missing image': '图片缺失',
  'Not an image': '不是图片文件',

  // Code / runnable sandbox
  'Done': '完成',
  'Failed': '失败',
  'Enter': '回车',
  'Copy the code and its Output to this chapter\'s scratchpad': '将代码和输出复制到本章草稿',
  'Copy to pad': '复制到草稿',
  'Edit': '编辑',
  'Edit code': '编辑代码',
  'Output': '输出',
  'Output image': '输出图片',
  'Reset': '重置',
  'Reset to the author\'s code': '恢复为原文代码',
  'Restart': '重启',
  'Restart Kernel': '重启内核',
  'Restart the Kernel (clears variables)': '重启内核（清除变量）',
  'Run': '运行',
  'Run (Shift+Enter)': '运行（Shift+Enter）',
  'Running…': '运行中…',
  'Stop': '停止',
  'Stopped before it ran.': '在运行前已停止。',
  'Waiting for the Kernel…': '正在等待内核…',
  'SandboxError': '运行环境错误',

  // Scratchpad / Tiptap editor
  'Formatting': '格式',
  'Checklist': '待办清单',
  'Bulleted list': '无序列表',
  'Numbered list': '有序列表',
  'Bold': '粗体',
  'Italic': '斜体',
  'Strikethrough': '删除线',
  'Inline code': '行内代码',
  'Heading': '标题',
  'Subheading': '小标题',
  'Quote': '引用',
  'Code block': '代码块',
  'Insert image': '插入图片',
  'Redo': '重做',
  'Jot notes, ideas and to-dos…  Type “- [ ]” for a checklist.': '记录笔记、想法和待办……输入 “- [ ]” 创建清单。',
  'Couldn\'t add a pasted image': '粘贴的图片添加失败',
  'Formula ': '公式 ',
  'Insert formula': '插入公式',
  'Insert formula ($…$)': '插入公式（$…$）',
  'Insert runnable code': '插入可运行代码',
  'Insert runnable code (Shift+Enter runs it)': '插入可运行代码（Shift+Enter 运行）',
  'Language': '语言',
  'Output is from an older version of this code': '输出结果来自旧版本代码',
  'TeX (Ctrl+Enter to finish)': 'TeX（Ctrl+Enter 完成）',
  'TeX (Enter to finish)': 'TeX（Enter 完成）',
  'Escape': 'Esc',
  ' isn\'t available here': ' 在此处不可用',
  '. Press Enter to edit.': '。按 Enter 编辑。',
  'An image wasn\'t kept: ': '未能保留图片：',
  'Images from this run aren\'t kept in the pad.': '本次运行的图片不会保留在草稿中。',

  // Core error messages
  'Backup is not valid JSON': '备份文件不是有效的 JSON',
  'Not a zreader backup': '不是有效的书站备份文件',
  'Backup was created by a newer version of the reader': '备份由更新版本的阅读器创建',
  'Backup has no records': '备份文件中没有记录',
  'Backup images are malformed': '备份中的图片数据格式错误',
  'IndexedDB transaction aborted': 'IndexedDB 事务已中止',
  'bad entry': '条目格式错误',
}

const normalizedStringMap = new Map(
  Object.entries(stringMap).map(([k, v]) => [k.trim(), v]),
)

function translate(value) {
  if (normalizedStringMap.has(value)) return normalizedStringMap.get(value)
  const trimmed = value.trim()
  if (!normalizedStringMap.has(trimmed)) return null
  const leading = value.match(/^\s*/)[0]
  const trailing = value.match(/\s*$/)[0]
  return leading + normalizedStringMap.get(trimmed) + trailing
}

const templateLiterals = {
  '`${alt} (image not found in this browser)`': '`${alt}（当前浏览器中找不到图片）`',
  '`Remove image${img.alt ? ` ${img.alt}` : ""}`': '`移除图片${img.alt ? ` ${img.alt}` : ""}`',
  '`Highlight ${c}`': '`高亮颜色：${{ yellow: "黄", green: "绿", blue: "蓝", pink: "粉", purple: "紫", orange: "橙" }[c] ?? c}`',
  '`${res.images} image${res.images === 1 ? "" : "s"}`': '`${res.images} 张图片`',
  '`${res.skipped + res.imagesSkipped} skipped`': '`跳过 ${res.skipped + res.imagesSkipped} 项`',
  '`Imported ${res.imported} record${res.imported === 1 ? "" : "s"}`': '`已导入 ${res.imported} 条记录`',
  '`Removed ${removed.length} unused image${removed.length === 1 ? "" : "s"}`': '`已清理 ${removed.length} 张未使用图片`',
  '`Saved, but ${r.failed} file${r.failed === 1 ? "" : "s"} failed`': '`已保存，但有 ${r.failed} 个文件失败`',
  '`Resumed at ${Math.round(engine.resume.percent * 100)}%`': '`已恢复至 ${Math.round(engine.resume.percent * 100)}%`',
  '`Chapter ${chapterIndex + 1} of ${book.chapters.length}`': '`第 ${chapterIndex + 1} 章 / 共 ${book.chapters.length} 章`',
  '`${book.chapters.length} chapters`': '`共 ${book.chapters.length} 章`',
  '`${done} read`': '`已读 ${done}`',
  '`${LANGUAGE_LABELS[language]} code (Shift+Enter runs it)`': '`${LANGUAGE_LABELS[language]} 代码（Shift+Enter 运行）`',
  '`${ok ? "Done" : "Failed"} in ${Math.round(performance.now() - t0)} ms`': '`${ok ? "完成" : "失败"}，用时 ${Math.round(performance.now() - t0)} 毫秒`',
  '`[image: ${alt}]`': '`[图片：${alt}]`',
}

const templateQuasis = {
  'Import failed': '导入失败',
  'Export failed': '导出失败',
}

function localize(js) {
  let patched = js
  const ast = parser.parse(patched, { sourceType: 'module' })
  const edits = []
  const seen = new Set()

  function addEdit(start, end, replacement) {
    if (seen.has(start)) return
    seen.add(start)
    edits.push({ start, end, replacement })
  }

  function walk(node) {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    if (node.type === 'StringLiteral') {
      const zh = translate(node.value)
      if (zh && zh !== node.value) addEdit(node.start, node.end, JSON.stringify(zh))
    } else if (node.type === 'TemplateLiteral') {
      const raw = patched.slice(node.start, node.end)
      if (templateLiterals[raw]) {
        addEdit(node.start, node.end, templateLiterals[raw])
        return
      }
    }
    for (const key of Object.keys(node)) {
      if (key === 'loc' || key === 'start' || key === 'end' || key === 'extra') continue
      walk(node[key])
    }
  }
  walk(ast)

  edits.sort((a, b) => b.start - a.start)
  for (const { start, end, replacement } of edits) {
    patched = patched.slice(0, start) + replacement + patched.slice(end)
  }
  // Normalize English plural suffix ternaries remaining in JSX (Chinese has no plural form).
  patched = patched.replace(/\? "" : "s"/g, '? "" : ""')
  return patched
}

function patchFile(relativePath) {
  const file = path.join(root, relativePath)
  if (!fs.existsSync(file)) return
  const orig = file + '.orig'
  if (!fs.existsSync(orig)) fs.copyFileSync(file, orig)
  const source = fs.readFileSync(orig, 'utf8')
  let out = MARKER + '\n' + localize(source)
  if (relativePath === 'node_modules/zreader/dist/react/index.js') {
    // 浏览器不支持 CSS Custom Highlight API 时 zreader 每次进入章节都会弹提示，这里移除重复打扰。
    // 高亮数据仍会正常保存并在「目录 → 高亮」中列出。
    out = out.replace(/\s*toast\.info\("当前浏览器无法绘制高亮",\s*\{[^}]*\}\);?/g, '')
  }
  fs.writeFileSync(file, out, 'utf8')
  console.log('[patch-zreader] localized', relativePath)
}

patchFile('node_modules/zreader/dist/react/index.js')
patchFile('node_modules/zreader/dist/core/index.js')
patchFile('node_modules/zreader/dist/editor/index.js')
