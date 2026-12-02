<template>
  <div v-if="course && doc" class="page-shell doc-page" :class="{ 'doc-page--html': isHtmlDoc }">
    <nav class="breadcrumb" aria-label="面包屑">
      <NuxtLink to="/docs">课程文档</NuxtLink>
      <span class="breadcrumb-sep" aria-hidden="true">/</span>
      <NuxtLink :to="`/docs/${course.key}`">{{ course.title }}</NuxtLink>
      <span class="breadcrumb-sep" aria-hidden="true">/</span>
      <span class="breadcrumb-current" aria-current="page">{{ doc.title }}</span>
    </nav>

    <article class="docs-page-layout surface-card">
      <section class="docs-content">
        <header class="doc-header">
          <div class="doc-title-row">
            <h1>{{ doc.title }}</h1>
            <a
              v-if="isHtmlDoc"
              :href="htmlDocUrl"
              target="_blank"
              rel="noopener"
              class="html-doc-open"
            >
              全屏打开 <span aria-hidden="true">↗</span>
            </a>
          </div>
          <p v-if="readingMinutes" class="doc-meta">约 {{ readingMinutes }} 分钟阅读</p>
        </header>

        <div v-if="loadFailed" class="doc-missing">
          <p>该文档内容暂时无法加载，可能尚未上传。</p>
          <p>
            你可以返回
            <NuxtLink :to="`/docs/${course.key}`">《{{ course.title }}》课程目录</NuxtLink>
            查看其他文档。
          </p>
        </div>
        <iframe
          v-else-if="isHtmlDoc"
          ref="htmlFrame"
          :src="htmlDocUrl"
          :title="doc.title"
          class="html-doc-frame"
        />
        <div v-else class="doc-body" v-html="htmlContent"></div>
      </section>
    </article>

    <nav class="doc-pager" aria-label="文档导航">
      <NuxtLink
        v-if="prevDoc"
        :to="`/docs/${course.key}/${prevDoc.key}`"
        class="pager-card surface-card pager-prev"
      >
        <span class="pager-label">← 上一篇</span>
        <strong>{{ prevDoc.title }}</strong>
      </NuxtLink>
      <span v-else class="pager-gap" aria-hidden="true"></span>

      <NuxtLink
        v-if="nextDoc"
        :to="`/docs/${course.key}/${nextDoc.key}`"
        class="pager-card surface-card pager-next"
      >
        <span class="pager-label">下一篇 →</span>
        <strong>{{ nextDoc.title }}</strong>
      </NuxtLink>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { marked } from 'marked'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { getCourse, getDoc } from '../../../utils/docs'

const route = useRoute()
const courseKey = route.params.course as string
const docKey = route.params.doc as string

const course = getCourse(courseKey)
if (!course) {
  throw createError({ statusCode: 404, statusMessage: '未找到课程' })
}

const doc = getDoc(courseKey, docKey)
if (!doc) {
  throw createError({ statusCode: 404, statusMessage: '未找到文档' })
}

const rawContent = ref('')
const loadFailed = ref(false)
const isHtmlDoc = doc.file.toLowerCase().endsWith('.html')
const htmlDocUrl = `/docs/${doc.file.split('/').map(encodeURIComponent).join('/')}`
const htmlFrame = ref<HTMLIFrameElement | null>(null)

const docDir = doc.file.includes('/') ? doc.file.replace(/\/[^/]*$/, '') : ''

const resolveRelativeToDoc = (href = '') => {
  if (!href) return href
  if (/^(?:https?:\/\/|\/|#)/.test(href)) return href

  const docParts = docDir ? docDir.split('/').filter(Boolean) : []
  const hrefParts = href.split('/').filter(Boolean)
  // Support Markdown that accidentally repeats the current doc directory prefix
  // or includes an extra leading "docs" segment (e.g. './docs/competitions/..').
  if (hrefParts[0] === 'docs') {
    hrefParts.shift()
  }
  if (docParts.length && hrefParts[0] === docParts[0]) {
    hrefParts.shift()
  }

  const stack = [...docParts]

  for (const part of hrefParts) {
    if (part === '.') continue
    if (part === '..') stack.pop()
    else stack.push(part)
  }

  return '/docs/' + stack.join('/')
}

const normalizeDocsUrls = (markdown = '') => {
  // 1) Markdown links/images: ![alt](path) or [link](path)
  markdown = markdown.replace(/(!?\[[^\]]*\]\()([^)"]+)(\))/g, (m, prefix, url, suffix) => {
    const clean = url.trim()
    if (/^(?:https?:\/\/|\/|#)/.test(clean)) return m
    return `${prefix}${resolveRelativeToDoc(clean)}${suffix}`
  })

  // 2) HTML attributes like src="..." or poster='...'
  markdown = markdown.replace(/(\b(?:src|poster|href)=["'])([^"']+)(["'])/g, (m, p1, url, p3) => {
    const clean = url.trim()
    if (/^(?:https?:\/\/|\/|#)/.test(clean)) return m
    return `${p1}${resolveRelativeToDoc(clean)}${p3}`
  })

  return markdown
}

marked.use({
  breaks: true,
  gfm: true
})

const htmlContent = computed(() => {
  if (!rawContent.value) {
    return '<p>正在加载文档...</p>'
  }
  return marked.parse(rawContent.value)
})

const readingMinutes = computed(() => {
  if (isHtmlDoc || !rawContent.value) return 0
  const chars = rawContent.value.replace(/\s+/g, '').length
  return Math.max(1, Math.round(chars / 400))
})

const docIndex = course.docs.findIndex(
  (item) => item.file === doc.file && item.title === doc.title
)
const prevDoc = docIndex > 0 ? course.docs[docIndex - 1] : null
const nextDoc =
  docIndex >= 0 && docIndex < course.docs.length - 1 ? course.docs[docIndex + 1] : null

useHead({
  title: doc ? `${doc.title} · ${course?.title ?? ''} · Amigo` : '课程文档 · Amigo',
  meta: [{ name: 'description', content: doc ? `${course?.title ?? ''}：${doc.title}` : '课程文档' }]
})

let frameResizeObserver: ResizeObserver | null = null
let frameMutationObserver: MutationObserver | null = null
let frameLoadHandler: (() => void) | null = null

const syncHtmlFrameHeight = () => {
  const frame = htmlFrame.value
  const frameDoc = frame?.contentDocument
  if (!frame || !frameDoc?.body) return

  // Remove viewport-based min-height so the embedded page can be measured by its content.
  if (!frameDoc.getElementById('embedded-doc-height-fix')) {
    const style = frameDoc.createElement('style')
    style.id = 'embedded-doc-height-fix'
    style.textContent = 'html, body { min-height: 0 !important; overflow: hidden !important; }'
    frameDoc.head.appendChild(style)
  }

  const nextHeight = `${Math.ceil(frameDoc.documentElement.scrollHeight)}px`
  if (frame.style.height !== nextHeight) {
    frame.style.height = nextHeight
  }

  // Keep the iframe height in sync when inner content changes
  // (e.g. expanding an answer box) or when the inner document resizes.
  if (!frameResizeObserver) {
    frameResizeObserver = new ResizeObserver(() => syncHtmlFrameHeight())
  }
  frameResizeObserver.observe(frameDoc.documentElement)
  frameResizeObserver.observe(frameDoc.body)

  if (!frameMutationObserver) {
    frameMutationObserver = new MutationObserver(() => syncHtmlFrameHeight())
  }
  frameMutationObserver.observe(frameDoc.body, {
    childList: true,
    subtree: true,
    attributes: true,
    characterData: true
  })
}

const onWindowResize = () => syncHtmlFrameHeight()

onMounted(async () => {
  if (isHtmlDoc) {
    window.addEventListener('resize', onWindowResize)

    const frame = htmlFrame.value
    if (frame) {
      frameLoadHandler = () => {
        syncHtmlFrameHeight()
        requestAnimationFrame(() => syncHtmlFrameHeight())
      }
      frame.addEventListener('load', frameLoadHandler)
      // The iframe may finish loading before hydration, so the load event can be missed.
      frameLoadHandler()
    }
    return
  }

  try {
    const res = await $fetch<string>(`/docs/${doc.file}`, { responseType: 'text' })
    rawContent.value = normalizeDocsUrls(typeof res === 'string' ? res : String(res))
  } catch {
    loadFailed.value = true
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onWindowResize)
  if (frameLoadHandler) {
    htmlFrame.value?.removeEventListener('load', frameLoadHandler)
    frameLoadHandler = null
  }
  frameResizeObserver?.disconnect()
  frameResizeObserver = null
  frameMutationObserver?.disconnect()
  frameMutationObserver = null
})
</script>

<style>
.doc-page {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.doc-page--html {
  max-width: 1440px;
}

.breadcrumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  color: var(--muted);
  font-size: 0.86rem;
}

.breadcrumb a {
  color: var(--brand-700);
  font-weight: 600;
  text-decoration: none;
}

.breadcrumb a:hover {
  text-decoration: underline;
}

.breadcrumb-sep {
  color: #c3d2c9;
}

.breadcrumb-current {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--ink-soft);
}

.docs-page-layout {
  width: 100%;
  padding: 2.2rem 2.4rem;
  box-sizing: border-box;
}

.docs-content {
  min-width: 0;
}

.doc-header {
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--line);
}

.doc-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1rem;
}

.html-doc-open {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.45rem 0.85rem;
  border: 1px solid var(--brand-200);
  border-radius: 999px;
  background: var(--brand-50);
  color: var(--brand-700);
  font-size: 0.82rem;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  transition: background 0.18s ease, border-color 0.18s ease;
}

.html-doc-open:hover {
  border-color: var(--brand-500);
  background: var(--brand-100);
}

.doc-header h1 {
  margin: 0;
  color: var(--ink);
  font-size: clamp(1.6rem, 3vw, 2.15rem);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: -0.02em;
}

.doc-meta {
  margin: 0.5rem 0 0;
  color: var(--muted);
  font-size: 0.84rem;
}

.doc-missing {
  margin-top: 1.5rem;
  padding: 1rem 1.25rem;
  border: 1px solid #fde68a;
  border-radius: 12px;
  background: #fefce8;
  color: #854d0e;
  line-height: 1.8;
}

.doc-missing a {
  color: var(--brand-700);
  font-weight: 600;
  text-decoration: underline;
}

.html-doc-frame {
  display: block;
  width: 100%;
  min-height: 60vh;
  margin-top: 1.5rem;
  border: 0;
  border-radius: 16px;
  background: #0f0c29;
}

.doc-body {
  margin-top: 1.6rem;
  color: var(--ink-soft);
  font-size: 1rem;
  line-height: 1.9;
}

.doc-body > :first-child {
  margin-top: 0;
}

.doc-body p {
  margin: 0.85rem 0;
  color: var(--ink-soft);
}

.doc-body h1,
.doc-body h2,
.doc-body h3,
.doc-body h4,
.doc-body h5,
.doc-body h6 {
  scroll-margin-top: 88px;
  color: var(--ink);
  line-height: 1.4;
}

.doc-body h1 {
  margin: 2rem 0 0.6rem !important;
  padding-bottom: 0.45rem;
  border-bottom: 1px solid var(--line);
  font-size: 1.6rem !important;
  font-weight: 700 !important;
}

.doc-body h2 {
  margin: 1.9rem 0 0.6rem !important;
  padding-bottom: 0.4rem;
  border-bottom: 1px solid var(--line);
  font-size: 1.32rem !important;
  font-weight: 700 !important;
}

.doc-body h3 {
  margin: 1.6rem 0 0.5rem !important;
  font-size: 1.14rem !important;
  font-weight: 700 !important;
}

.doc-body h4 {
  margin: 1.4rem 0 0.4rem !important;
  font-size: 1rem !important;
  font-weight: 600 !important;
}

.doc-body h5 {
  margin: 1.2rem 0 0.35rem !important;
  font-size: 0.95rem !important;
  font-weight: 600 !important;
}

.doc-body h6 {
  margin: 1.1rem 0 0.3rem !important;
  font-size: 0.9rem !important;
  font-weight: 600 !important;
}

.doc-body ul,
.doc-body ol {
  margin: 0.8rem 0;
  padding-left: 1.6rem;
}

.doc-body ul {
  list-style-type: disc;
}

.doc-body ol {
  list-style-type: decimal;
}

.doc-body li {
  margin: 0.35rem 0;
}

.doc-body li > p {
  margin: 0.25rem 0;
}

.doc-body blockquote {
  margin: 1.1rem 0;
  padding: 0.7rem 1.1rem;
  border-left: 4px solid var(--brand-200);
  border-radius: 0 10px 10px 0;
  background: var(--brand-50);
  color: var(--ink-soft);
}

.doc-body blockquote p {
  margin: 0.25rem 0;
}

.doc-body img {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 1.1rem auto;
  border: 1px solid var(--line);
  border-radius: 12px;
}

.doc-body hr {
  margin: 2rem 0;
  border: 0;
  border-top: 1px solid var(--line);
}

.doc-body table {
  display: block;
  width: 100%;
  margin: 1.2rem 0;
  overflow-x: auto;
  border-collapse: collapse;
  font-size: 0.94rem;
}

.doc-body th,
.doc-body td {
  padding: 0.6rem 0.85rem;
  border: 1px solid var(--line);
  text-align: left;
}

.doc-body th {
  background: #f5faf7;
  color: var(--ink);
  font-weight: 700;
}

.doc-body tr:nth-child(even) td {
  background: #fbfdfc;
}

.doc-body pre {
  margin: 1.1rem 0;
  padding: 1.05rem 1.2rem;
  overflow-x: auto;
  border-radius: 12px;
  background: #0f2018;
  color: #e7f5ec;
  font-size: 0.9rem;
  line-height: 1.7;
}

.doc-body pre code {
  padding: 0;
  background: transparent;
  color: inherit;
}

.doc-body code {
  padding: 0.15rem 0.4rem;
  border-radius: 6px;
  background: #eef4f0;
  color: #166534;
  font-size: 0.9em;
}

.doc-body a {
  color: var(--brand-700);
  font-weight: 500;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.doc-body a:hover {
  color: var(--brand-900);
}

.doc-pager {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
}

.pager-card {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.95rem 1.15rem;
  border-radius: var(--radius-md);
  color: inherit;
  text-decoration: none;
  transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}

.pager-card:hover {
  transform: translateY(-2px);
  border-color: var(--brand-200);
  box-shadow: 0 20px 36px -30px rgba(20, 83, 45, 0.55);
}

.pager-next {
  text-align: right;
}

.pager-label {
  color: var(--muted);
  font-size: 0.78rem;
}

.pager-card strong {
  color: var(--ink);
  font-size: 0.92rem;
  font-weight: 600;
  line-height: 1.5;
}

@media (max-width: 640px) {
  .docs-page-layout {
    padding: 1.35rem 1.15rem;
    border-radius: 18px;
  }

  .doc-body {
    font-size: 0.96rem;
  }

  .doc-pager {
    grid-template-columns: 1fr;
  }

  .pager-gap {
    display: none;
  }

  .pager-next {
    text-align: left;
  }
}
</style>