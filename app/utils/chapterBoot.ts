// 章节页内联引导脚本：在 Nuxt / zreader 模块加载前立即开始拉取资源站正文，
// 按到达顺序直接渲染到页面，解决等待整包 JSON/JS 才开始显示正文的问题。
export const CHAPTER_EARLY_BOOT_SCRIPT = String.raw`
(function () {
  try {
    if (window.__chapterBoot) return;
    var src = document.body && document.body.getAttribute('data-chapter-source');
    if (!src) return;
    var title = document.body.getAttribute('data-chapter-title') || '';
    var bookTitle = document.body.getAttribute('data-book-title') || '';
    var bookHref = document.body.getAttribute('data-book-href') || '';

    var overlay = document.createElement('div');
    overlay.id = 'chapter-early-reader';
    overlay.className = 'chapter-early-reader';
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.zIndex = '200';
    overlay.style.overflowY = 'auto';
    overlay.style.background = 'var(--bg, #fbfaf6)';

    var shell = document.createElement('div');
    shell.className = 'reader-fallback';
    var nav = document.createElement('nav');
    nav.className = 'reader-fallback-nav';
    if (bookHref) {
      var back = document.createElement('a');
      back.href = bookHref;
      back.textContent = '← ' + bookTitle;
      nav.appendChild(back);
    }
    var navTitle = document.createElement('span');
    navTitle.textContent = title;
    nav.appendChild(navTitle);
    var status = document.createElement('span');
    status.className = 'reader-fallback-status';
    status.textContent = '正在加载正文…';
    nav.appendChild(status);
    shell.appendChild(nav);

    var article = document.createElement('article');
    article.className = 'prose reader-fallback-content';
    var h1 = document.createElement('h1');
    h1.textContent = title;
    article.appendChild(h1);
    var loading = document.createElement('p');
    loading.className = 'reader-fallback-loading';
    loading.textContent = '正在从资源站加载本章内容…';
    article.appendChild(loading);
    var content = document.createElement('div');
    content.className = 'reader-partial-content chapter-early-content';
    article.appendChild(content);
    var pendingEl = document.createElement('p');
    pendingEl.className = 'chapter-early-pending';
    content.appendChild(pendingEl);
    shell.appendChild(article);
    overlay.appendChild(shell);
    document.body.appendChild(overlay);

    var state = {
      url: src,
      markdown: '',
      loaded: 0,
      total: null,
      done: false,
      error: null,
      used: false,
      listeners: [],
      scanPos: 0,
      overlay: overlay
    };
    state.subscribe = function (fn) {
      state.listeners.push(fn);
      return function () {
        var i = state.listeners.indexOf(fn);
        if (i >= 0) state.listeners.splice(i, 1);
      };
    };
    state.notify = function () {
      var list = state.listeners.slice();
      for (var i = 0; i < list.length; i++) {
        try { list[i](state); } catch (e) {}
      }
    };
    state.close = function () {
      if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    };
    window.__chapterBoot = state;

    function cleanInline(text) {
      return text
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
    }
    function renderLine(raw) {
      var text = raw.replace(/\s+$/, '');
      if (!text.trim()) return;
      var heading = /^(#{1,6})\s+(.+)$/.exec(text);
      var el;
      if (heading) {
        var level = Math.max(2, Math.min(6, heading[1].length));
        el = document.createElement('h' + level);
        el.textContent = cleanInline(heading[2]);
      } else {
        el = document.createElement('p');
        el.textContent = cleanInline(text.replace(/^\s*[-*+]\s+/, '').replace(/^\s*\d+\.\s+/, ''));
      }
      content.insertBefore(el, pendingEl);
    }
    function digest(final) {
      var idx;
      while ((idx = state.markdown.indexOf('\n', state.scanPos)) !== -1) {
        renderLine(state.markdown.slice(state.scanPos, idx));
        state.scanPos = idx + 1;
      }
      var tail = state.markdown.slice(state.scanPos);
      if (final) {
        if (tail) renderLine(tail);
        state.scanPos = state.markdown.length;
        pendingEl.textContent = '';
      } else {
        pendingEl.textContent = cleanInline(tail.replace(/^#{1,6}\s+/, '').replace(/^\s*\d+\.\s+/, ''));
      }
      if (state.markdown.trim()) loading.style.display = 'none';
    }
    function updateStatus() {
      if (state.done) {
        status.textContent = '正在加载阅读器…';
      } else if (state.total && state.total > 0) {
        status.textContent = '正在加载正文… ' + Math.min(100, Math.round((state.loaded / state.total) * 100)) + '%';
      } else if (state.loaded > 0) {
        status.textContent = '正在加载正文… ' + Math.max(1, Math.ceil(state.loaded / 1024)) + ' KB';
      }
    }
    function appendText(text) {
      if (!text) return;
      state.markdown += text;
      digest(false);
      updateStatus();
      state.notify();
    }

    var decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8') : null;
    fetch(src).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var total = Number(res.headers.get('content-length') || 0);
      state.total = total > 0 ? total : null;
      if (!res.body || !res.body.getReader || !decoder) {
        return res.text().then(function (text) {
          state.loaded += text.length;
          appendText(text);
        });
      }
      var reader = res.body.getReader();
      function pump() {
        return reader.read().then(function (result) {
          if (result.done) {
            var tail = decoder.decode();
            if (tail) appendText(tail);
            return;
          }
          if (result.value) {
            state.loaded += result.value.byteLength;
            appendText(decoder.decode(result.value, { stream: true }));
          }
          return pump();
        });
      }
      return pump();
    }).then(function () {
      digest(true);
      state.done = true;
      updateStatus();
      state.notify();
    }).catch(function (err) {
      state.error = (err && err.message) ? err.message : '章节正文加载失败';
      status.textContent = '正文加载失败';
      loading.style.display = '';
      loading.textContent = '无法从资源站加载本章正文，请稍后重试';
      state.notify();
    });
  } catch (e) {}
})();
`;
