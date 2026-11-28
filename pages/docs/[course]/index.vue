<template>
  <div v-if="course" class="page-shell course-page">
    <nav class="breadcrumb" aria-label="面包屑">
      <NuxtLink to="/docs">课程文档</NuxtLink>
      <span class="breadcrumb-sep" aria-hidden="true">/</span>
      <span aria-current="page">{{ course.title }}</span>
    </nav>

    <header class="course-head surface-card">
      <span class="chip">{{ course.docs.length }} 篇文档</span>
      <h1>{{ course.title }}</h1>
      <p class="course-description">{{ course.description }}</p>
      <p class="docs-hint">从顶部“课程”菜单可以快速切换课程，也可以从下方列表直接进入文档。</p>
    </header>

    <nav class="doc-nav" aria-label="课程文档">
      <ul class="doc-list">
        <li v-for="(doc, index) in course.docs" :key="`${doc.file}-${doc.title}`">
          <NuxtLink :to="`/docs/${course.key}/${doc.key}`" class="doc-link surface-card">
            <span class="doc-index">{{ String(index + 1).padStart(2, '0') }}</span>
            <span class="doc-title">{{ doc.title }}</span>
            <span class="doc-arrow" aria-hidden="true">→</span>
          </NuxtLink>
        </li>
      </ul>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import { getCourse } from '../../../utils/docs'

const route = useRoute()
const courseKey = route.params.course as string
const course = getCourse(courseKey)

if (!course) {
  throw createError({ statusCode: 404, statusMessage: '未找到课程' })
}

useHead({
  title: course ? `${course.title} · Amigo` : '课程文档 · Amigo',
  meta: [{ name: 'description', content: course?.description || '课程文档' }]
})
</script>

<style scoped>
.course-page {
  display: flex;
  flex-direction: column;
  gap: 1rem;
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

.course-head {
  padding: 1.9rem 2rem;
  background: linear-gradient(135deg, #ffffff, #f7fdf9);
}

.course-head h1 {
  margin: 0.55rem 0 0.3rem;
  color: var(--ink);
  font-size: clamp(1.6rem, 3vw, 2.1rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.course-description {
  margin: 0;
  color: var(--ink-soft);
}

.docs-hint {
  margin: 0.6rem 0 0;
  color: var(--muted);
  font-size: 0.86rem;
}

.doc-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 0.7rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.doc-link {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.95rem 1.1rem;
  border-radius: var(--radius-md);
  color: var(--ink);
  text-decoration: none;
  transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease,
    background 0.18s ease;
}

.doc-link:hover {
  transform: translateY(-2px);
  border-color: var(--brand-200);
  background: #fbfffc;
  box-shadow: 0 20px 36px -30px rgba(20, 83, 45, 0.55);
}

.doc-index {
  flex: 0 0 auto;
  color: var(--brand-600);
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.doc-title {
  flex: 1;
  min-width: 0;
  font-size: 0.95rem;
  font-weight: 600;
  line-height: 1.5;
}

.doc-arrow {
  flex: 0 0 auto;
  color: #b3c6ba;
  font-size: 1rem;
  transition: color 0.18s ease, transform 0.18s ease;
}

.doc-link:hover .doc-arrow {
  color: var(--brand-600);
  transform: translateX(2px);
}

@media (max-width: 640px) {
  .course-head {
    padding: 1.3rem 1.2rem;
  }

  .doc-list {
    grid-template-columns: 1fr;
  }
}
</style>