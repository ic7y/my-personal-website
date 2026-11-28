<!-- pages/blog/index.vue -->
<template>
  <div class="page-shell blog-page">
    <header class="blog-head">
      <span class="chip">随感</span>
      <h1>随感与杂谈</h1>
      <p>记录生活片段、技术思考和一些零碎的想法。</p>
    </header>

    <div class="section-grid">
      <NuxtLink
        v-for="section in sections"
        :key="section.to"
        :to="section.to"
        class="section-card surface-card"
      >
        <div class="section-top">
          <span class="section-badge">{{ section.badge }}</span>
          <span class="section-status">{{ section.status }}</span>
        </div>
        <h2>{{ section.title }}</h2>
        <p>{{ section.description }}</p>
        <span class="section-link">进入栏目 <span aria-hidden="true">→</span></span>
      </NuxtLink>
    </div>
  </div>
</template>

<script setup>
const sections = [
  {
    to: '/blog/2024',
    badge: '2024',
    status: '持续更新',
    title: '2024 年随笔',
    description: '这一年里的生活片段、读书与运动，以及一些当时没想明白的问题。'
  },
  {
    to: '/blog/tech',
    badge: 'TECH',
    status: '整理中',
    title: '技术杂谈',
    description: '工程实践、工具链与学习方法上的零散记录，写给自己也写给同行。'
  }
]

useHead({
  title: '随感 · Amigo',
  meta: [
    { name: 'description', content: '阅读我的生活随笔、技术杂谈和零散思考。' }
  ]
})
</script>

<style scoped>
.blog-page {
  display: flex;
  flex-direction: column;
  gap: 1.75rem;
}

.blog-head {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.45rem;
}

.blog-head h1 {
  margin: 0.15rem 0 0;
  color: var(--ink);
  font-size: clamp(1.8rem, 3.2vw, 2.4rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.blog-head p {
  margin: 0;
  color: var(--muted);
}

.section-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1rem;
}

.section-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1.6rem;
  color: inherit;
  text-decoration: none;
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.section-card:hover {
  transform: translateY(-3px);
  border-color: var(--brand-200);
  box-shadow: 0 26px 46px -30px rgba(20, 83, 45, 0.5);
}

.section-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.section-badge {
  color: var(--brand-600);
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.12em;
}

.section-status {
  padding: 0.12rem 0.6rem;
  border-radius: 999px;
  background: #f2f6f3;
  color: var(--muted);
  font-size: 0.74rem;
  font-weight: 600;
}

.section-card h2 {
  margin: 0.2rem 0 0;
  color: var(--ink);
  font-size: 1.2rem;
  font-weight: 750;
}

.section-card p {
  flex: 1;
  margin: 0;
  color: var(--muted);
  font-size: 0.92rem;
}

.section-link {
  margin-top: 0.5rem;
  color: var(--brand-700);
  font-size: 0.88rem;
  font-weight: 700;
}
</style>