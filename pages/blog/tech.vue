<!-- pages/blog/tech.vue -->
<template>
  <div class="page-shell thought-page">
    <nav class="breadcrumb" aria-label="面包屑">
      <NuxtLink to="/blog">随感</NuxtLink>
      <span class="breadcrumb-sep" aria-hidden="true">/</span>
      <span aria-current="page">技术杂谈</span>
    </nav>

    <header class="thought-head">
      <span class="chip">TECH</span>
      <h1>技术杂谈</h1>
      <p>工程实践、工具链与学习方法上的零散记录。</p>
    </header>

    <section class="thought-empty surface-card">
      <span class="empty-icon" aria-hidden="true">🧪</span>
      <h2>内容整理中</h2>
      <p>这些笔记还在整理，先放出课程文档供参考。</p>
      <NuxtLink to="/docs" class="btn btn-ghost">浏览课程文档 <span aria-hidden="true">→</span></NuxtLink>
    </section>
  </div>
</template>

<script setup>
useHead({
  title: '技术杂谈 · Amigo',
  meta: [{ name: 'description', content: '工程实践、工具链与学习方法的技术随笔。' }]
})
</script>

<style scoped>
.thought-page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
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

.thought-head {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.45rem;
}

.thought-head h1 {
  margin: 0.15rem 0 0;
  color: var(--ink);
  font-size: clamp(1.8rem, 3.2vw, 2.4rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.thought-head p {
  margin: 0;
  color: var(--muted);
}

.thought-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  max-width: 720px;
  margin: 0 auto;
  padding: 3rem 1.5rem;
  text-align: center;
  box-sizing: border-box;
}

.empty-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border: 1px solid var(--brand-100);
  border-radius: 16px;
  background: var(--brand-50);
  font-size: 1.35rem;
}

.thought-empty h2 {
  margin: 0.4rem 0 0;
  color: var(--ink);
  font-size: 1.15rem;
  font-weight: 700;
}

.thought-empty p {
  margin: 0;
  color: var(--muted);
  font-size: 0.94rem;
}

.thought-empty .btn {
  margin-top: 0.75rem;
}
</style>