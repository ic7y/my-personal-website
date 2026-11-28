<template>
  <div class="page-shell docs-overview-page">
    <header class="docs-head">
      <span class="chip">课程文档</span>
      <h1>课程文档</h1>
      <p class="subtitle">按课程组织文档，点击课程即可查看该课程下的全部文档。</p>
      <div class="docs-stats">
        <span><strong>{{ docsCourses.length }}</strong> 门课程</span>
        <span class="dot" aria-hidden="true"></span>
        <span><strong>{{ totalDocs }}</strong> 篇文档</span>
      </div>
    </header>

    <div class="course-grid">
      <NuxtLink
        v-for="(course, index) in docsCourses"
        :key="course.key"
        :to="`/docs/${course.key}`"
        class="course-card surface-card"
      >
        <div class="card-top">
          <span class="course-index">{{ String(index + 1).padStart(2, '0') }}</span>
          <span class="doc-count">{{ course.docs.length }} 篇</span>
        </div>
        <h2>{{ course.title }}</h2>
        <p class="course-desc">{{ course.description }}</p>
        <ul class="doc-preview">
          <li v-for="doc in course.docs.slice(0, 3)" :key="`${doc.file}-${doc.title}`">
            {{ doc.title }}
          </li>
          <li v-if="course.docs.length > 3" class="more">等 {{ course.docs.length }} 篇文档</li>
        </ul>
        <span class="course-link">查看文档 <span aria-hidden="true">→</span></span>
      </NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { docsCourses } from '../../utils/docs'

const totalDocs = docsCourses.reduce((total, course) => total + course.docs.length, 0)

useHead({
  title: '课程文档 · Amigo',
  meta: [{ name: 'description', content: '按课程整理的学习文档：大数据、程序设计、软件工程等。' }]
})
</script>

<style scoped>
.docs-overview-page {
  display: flex;
  flex-direction: column;
  gap: 1.75rem;
}

.docs-head {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.45rem;
}

.docs-head h1 {
  margin: 0.15rem 0 0;
  color: var(--ink);
  font-size: clamp(1.8rem, 3.2vw, 2.4rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.subtitle {
  margin: 0;
  color: var(--muted);
}

.docs-stats {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 0.35rem;
  color: var(--muted);
  font-size: 0.88rem;
}

.docs-stats strong {
  color: var(--brand-700);
  font-size: 1.05rem;
  font-weight: 750;
}

.dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--brand-200);
}

.course-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1rem;
}

.course-card {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  padding: 1.5rem;
  color: inherit;
  text-decoration: none;
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.course-card:hover {
  transform: translateY(-3px);
  border-color: var(--brand-200);
  box-shadow: 0 26px 46px -30px rgba(20, 83, 45, 0.5);
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.course-index {
  color: var(--brand-600);
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.12em;
}

.doc-count {
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  background: var(--brand-50);
  color: var(--brand-700);
  font-size: 0.75rem;
  font-weight: 600;
}

.course-card h2 {
  margin: 0;
  color: var(--ink);
  font-size: 1.15rem;
  font-weight: 750;
  line-height: 1.4;
}

.course-desc {
  margin: 0;
  color: var(--muted);
  font-size: 0.9rem;
}

.doc-preview {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  flex: 1;
  margin: 0.35rem 0 0;
  padding: 0;
  list-style: none;
  color: var(--ink-soft);
  font-size: 0.86rem;
}

.doc-preview li {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.doc-preview li::before {
  content: '·';
  margin-right: 0.5rem;
  color: var(--brand-500);
  font-weight: 700;
}

.doc-preview .more {
  color: var(--muted);
}

.doc-preview .more::before {
  content: '';
  margin: 0;
}

.course-link {
  margin-top: 0.6rem;
  color: var(--brand-700);
  font-size: 0.88rem;
  font-weight: 700;
}

@media (max-width: 560px) {
  .course-grid {
    grid-template-columns: 1fr;
  }
}
</style>