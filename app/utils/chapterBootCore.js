function bootChapterStream(overrides) {
  try {
    if (!globalThis.window || !globalThis.document) return null
    const opts = overrides || {}
    const body = document.body
    if (!body) return null
    const src = opts.url || body.getAttribute('data-chapter-source')
    if (!src) return null
    const prev = window.__chapterBoot
    if (prev && prev.url === src && !prev.done && !prev.error) return prev
    if (prev) {
      prev.canceled = true
      try { if (prev.close) prev.close() } catch {}
      window.__chapterBoot = undefined
    }
    const stale = document.getElementById('chapter-early-reader')
    if (stale) stale.remove()

    const title = opts.title || body.getAttribute('data-chapter-title') || ''
    const bookTitle = opts.bookTitle || body.getAttribute('data-book-title') || ''
    const bookHref = opts.bookHref || body.getAttribute('data-book-href') || ''

    const overlay = document.createElement('div')
    overlay.id = 'chapter-early-reader'
    overlay.className = 'chapter-early-reader'
    overlay.style.position = 'fixed'
    overlay.style.inset = '0'
    overlay.style.zIndex = '200'
    overlay.style.overflowY = 'auto'
    overlay.style.background = 'var(--bg, #fbfaf6)'

    const shell = document.createElement('div')
    shell.className = 'reader-fallback'
    const nav = document.createElement('nav')
    nav.className = 'reader-fallback-nav'
    if (bookHref) {
      const back = document.createElement('a')
      back.href = bookHref
      back.textContent = '← ' + bookTitle
      nav.appendChild(back)
    }
    const navTitle = document.createElement('span')
    navTitle.textContent = title
    nav.appendChild(navTitle)
    const status = document.createElement('span')
    status.className = 'reader-fallback-status'
    status.textContent = '正在加载正文…'
    nav.appendChild(status)
    shell.appendChild(nav)

    const article = document.createElement('article')
    article.className = 'prose reader-fallback-content'
    const h1 = document.createElement('h1')
    h1.textContent = title
    article.appendChild(h1)
    const loading = document.createElement('p')
    loading.className = 'reader-fallback-loading'
    loading.textContent = '正在从资源站加载本章内容…'
    article.appendChild(loading)
    const content = document.createElement('div')
    content.className = 'reader-partial-content chapter-early-content'
    article.appendChild(content)
    const pendingEl = document.createElement('p')
    pendingEl.className = 'chapter-early-pending'
    content.appendChild(pendingEl)
    shell.appendChild(article)
    overlay.appendChild(shell)
    body.appendChild(overlay)

    const state = {
      url: src,
      markdown: '',
      loaded: 0,
      total: null,
      done: false,
      error: null,
      used: false,
      canceled: false,
      listeners: [],
      scanPos: 0,
      overlay,
    }
    state.subscribe = function (fn) {
      state.listeners.push(fn)
      return function () {
        const i = state.listeners.indexOf(fn)
        if (i >= 0) state.listeners.splice(i, 1)
      }
    }
    state.notify = function () {
      if (state.canceled) return
      const list = state.listeners.slice()
      for (let i = 0; i < list.length; i++) {
        try { list[i](state) } catch {}
      }
    }
    state.close = function () {
      if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay)
    }
    window.__chapterBoot = state

    function cleanInline(text) {
      return text
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/\s+/g, ' ')
        .trim()
    }
    function renderLine(raw) {
      const text = raw.replace(/\s+$/, '')
      if (!text.trim()) return
      const image = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)$/.exec(text.trim())
      if (image) {
        let imageSrc = image[2]
        if (!/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(imageSrc)) {
          try { imageSrc = new URL(imageSrc, src).href } catch {}
        }
        const figure = document.createElement('figure')
        const img = document.createElement('img')
        img.src = imageSrc
        img.alt = image[1] || ''
        img.loading = 'lazy'
        img.decoding = 'async'
        img.style.maxWidth = '100%'
        img.style.height = 'auto'
        figure.appendChild(img)
        if (image[1]) {
          const cap = document.createElement('figcaption')
          cap.textContent = cleanInline(image[1])
          figure.appendChild(cap)
        }
        content.insertBefore(figure, pendingEl)
        return
      }
      const heading = /^(#{1,6})\s+(.+)$/.exec(text)
      let el
      if (heading) {
        const level = Math.max(2, Math.min(6, heading[1].length))
        el = document.createElement('h' + level)
        el.textContent = cleanInline(heading[2])
      } else {
        el = document.createElement('p')
        el.textContent = cleanInline(text.replace(/^\s*[-*+]\s+/, '').replace(/^\s*\d+\.\s+/, ''))
      }
      content.insertBefore(el, pendingEl)
    }
    function digest(final) {
      let idx
      while ((idx = state.markdown.indexOf('\n', state.scanPos)) !== -1) {
        renderLine(state.markdown.slice(state.scanPos, idx))
        state.scanPos = idx + 1
      }
      const tail = state.markdown.slice(state.scanPos)
      if (final) {
        if (tail) renderLine(tail)
        state.scanPos = state.markdown.length
        pendingEl.textContent = ''
      } else {
        pendingEl.textContent = cleanInline(tail.replace(/^#{1,6}\s+/, '').replace(/^\s*\d+\.\s+/, ''))
      }
      if (state.markdown.trim()) loading.style.display = 'none'
    }
    function updateStatus() {
      if (state.done) {
        status.textContent = '正在加载阅读器…'
      } else if (state.total && state.total > 0) {
        status.textContent = '正在加载正文… ' + Math.min(100, Math.round((state.loaded / state.total) * 100)) + '%'
      } else if (state.loaded > 0) {
        status.textContent = '正在加载正文… ' + Math.max(1, Math.ceil(state.loaded / 1024)) + ' KB'
      }
    }
    function appendText(text) {
      if (!text || state.canceled) return
      state.markdown += text
      digest(false)
      updateStatus()
      state.notify()
    }

    const decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8') : null
    fetch(src).then(function (res) {
      if (state.canceled) return
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const total = Number(res.headers.get('content-length') || 0)
      state.total = total > 0 ? total : null
      if (!res.body || !res.body.getReader || !decoder) {
        return res.text().then(function (text) {
          if (state.canceled) return
          state.loaded += text.length
          appendText(text)
        })
      }
      const reader = res.body.getReader()
      function pump() {
        return reader.read().then(function (result) {
          if (state.canceled) {
            try { reader.cancel() } catch {}
            return
          }
          if (result.done) {
            const tail = decoder.decode()
            if (tail) appendText(tail)
            return
          }
          if (result.value) {
            state.loaded += result.value.byteLength
            appendText(decoder.decode(result.value, { stream: true }))
          }
          return pump()
        })
      }
      return pump()
    }).then(function () {
      if (state.canceled) return
      digest(true)
      state.done = true
      updateStatus()
      state.notify()
    }).catch(function (err) {
      if (state.canceled) return
      state.error = (err && err.message) ? err.message : '章节正文加载失败'
      status.textContent = '正文加载失败'
      loading.style.display = ''
      loading.textContent = '无法从资源站加载本章正文，请稍后重试'
      state.notify()
    })
    return state
  } catch {
    return null
  }
}

if (globalThis.window && globalThis.document) {
  window.__startChapterBoot = bootChapterStream
  if (document.body && document.body.hasAttribute('data-chapter-source') && !window.__chapterBoot) {
    bootChapterStream()
  }
}
