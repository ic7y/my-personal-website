<!-- pages/index.vue -->
<template>
  <div class="page-shell home-page">
    <section class="hero surface-card">
      <div class="hero-body">
        <span class="chip">Hello · 我是吴涛（Amigo）</span>
        <h1>
          把课程、技术与生活<br />
          <span class="accent">慢慢记录下来</span>
        </h1>
        <p class="hero-lead">
          这里汇集我整理的课程文档、工程笔记和零散的随感。内容会持续更新，欢迎随意翻翻。
        </p>
        <div class="hero-actions">
          <NuxtLink to="/docs" class="btn btn-primary">
            浏览课程文档 <span aria-hidden="true">→</span>
          </NuxtLink>
          <NuxtLink to="/about" class="btn btn-ghost">认识我</NuxtLink>
          <template v-if="me">
            <NuxtLink to="/spaces" class="btn btn-primary">我的空间 <span aria-hidden="true">→</span></NuxtLink>
          </template>
          <template v-else>
            <NuxtLink to="/login" class="btn btn-ghost">登录</NuxtLink>
            <NuxtLink to="/register" class="btn btn-primary">注册账号 <span aria-hidden="true">→</span></NuxtLink>
          </template>
        </div>
        <div class="hero-stats">
          <div class="stat">
            <strong>{{ stats.courses }}</strong>
            <span>门课程</span>
          </div>
          <span class="stat-divider" aria-hidden="true"></span>
          <div class="stat">
            <strong>{{ stats.docs }}</strong>
            <span>篇文档</span>
          </div>
        </div>
      </div>

      <div class="hero-visual" aria-hidden="true">
        <div class="portrait">
          <img src="/images/baidu-profile2.jpg" alt="Amigo" loading="eager" />
        </div>
        <span class="glow glow-one"></span>
        <span class="glow glow-two"></span>
      </div>
    </section>

    <section class="explore">
      <div class="section-heading">
        <h2>从这里开始</h2>
        <p>按兴趣挑一个方向逛逛</p>
      </div>

      <div class="card-grid">
        <NuxtLink v-for="item in entries" :key="item.to" :to="item.to" class="entry-card surface-card">
          <span class="entry-icon" aria-hidden="true">{{ item.icon }}</span>
          <h3>{{ item.title }}</h3>
          <p>{{ item.description }}</p>
          <span class="entry-arrow" aria-hidden="true">前往 →</span>
        </NuxtLink>
      </div>
    </section>
  </div>
</template>

<script setup>
import { docsCourses } from '~/utils/docs'

const stats = {
  courses: docsCourses.length,
  docs: docsCourses.reduce((total, course) => total + course.docs.length, 0)
}

const entries = [
  {
    to: '/docs',
    icon: '📚',
    title: '课程文档',
    description: '大数据、程序设计、软件工程等课程的笔记与实验指导，按课程整理。'
  },
  {
    to: '/blog',
    icon: '✍️',
    title: '随感',
    description: '2024 年随笔与技术杂谈，记录生活片段和一些零散的想法。'
  },
  {
    to: '/about',
    icon: '👋',
    title: '关于我',
    description: '教育背景、工作经历、研究方向与联系方式。'
  },
  {
    to: '/spaces',
    icon: '🧩',
    title: '账号与空间',
    description: '注册全局账号、创建空间、通过加入链接参与分组与互评。'
  }
]

const { me, refresh: refreshAccount } = useAccount()
onMounted(() => void refreshAccount())

useHead({
  title: 'Amigo 的个人主页',
  meta: [
    { name: 'description', content: '记录我的学习、课程与生活思考。' }
  ]
})
</script>

<style scoped>
.home-page {
  display: flex;
  flex-direction: column;
  gap: 2.75rem;
}

.hero {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  align-items: center;
  gap: 2.5rem;
  overflow: hidden;
  padding: 3rem;
  background: linear-gradient(135deg, #ffffff 0%, #f8fdf9 55%, #eefaf2 100%);
}

.hero::before {
  content: '';
  position: absolute;
  top: -140px;
  right: -120px;
  width: 420px;
  height: 420px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(34, 197, 94, 0.16), transparent 68%);
  pointer-events: none;
}

.hero-body {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.9rem;
}

.hero h1 {
  margin: 0.1rem 0 0;
  color: var(--ink);
  font-size: clamp(1.9rem, 3.6vw, 2.85rem);
  font-weight: 800;
  line-height: 1.28;
  letter-spacing: -0.025em;
}

.accent {
  background: linear-gradient(120deg, #16a34a, #0d9f6e);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.hero-lead {
  max-width: 34rem;
  margin: 0;
  color: var(--ink-soft);
  font-size: 1.02rem;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 0.5rem;
}

.hero-stats {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  margin-top: 1rem;
}

.stat {
  display: flex;
  align-items: baseline;
  gap: 0.35rem;
}

.stat strong {
  color: var(--brand-700);
  font-size: 1.55rem;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.stat span {
  color: var(--muted);
  font-size: 0.86rem;
}

.stat-divider {
  width: 1px;
  height: 24px;
  background: var(--line);
}

.hero-visual {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
}

.portrait {
  position: relative;
  z-index: 1;
  width: 238px;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  border: 6px solid #fff;
  border-radius: 26px;
  box-shadow: 0 30px 56px -34px rgba(15, 42, 28, 0.65);
  transform: rotate(2deg);
}

.portrait img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(2px);
}

.glow-one {
  top: -12px;
  right: 4px;
  width: 86px;
  height: 86px;
  background: linear-gradient(135deg, rgba(34, 197, 94, 0.35), rgba(13, 159, 110, 0.08));
}

.glow-two {
  bottom: 6px;
  left: 6px;
  width: 54px;
  height: 54px;
  background: rgba(16, 185, 129, 0.22);
}

.explore {
  display: flex;
  flex-direction: column;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1rem;
}

.entry-card {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 1.6rem;
  color: inherit;
  text-decoration: none;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.entry-card:hover {
  transform: translateY(-3px);
  border-color: var(--brand-200);
  box-shadow: 0 26px 46px -30px rgba(20, 83, 45, 0.5);
}

.entry-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 13px;
  background: var(--brand-50);
  border: 1px solid var(--brand-100);
  font-size: 1.15rem;
}

.entry-card h3 {
  margin: 0.35rem 0 0;
  color: var(--ink);
  font-size: 1.1rem;
  font-weight: 700;
}

.entry-card p {
  flex: 1;
  margin: 0;
  color: var(--muted);
  font-size: 0.92rem;
  line-height: 1.75;
}

.entry-arrow {
  margin-top: 0.5rem;
  color: var(--brand-700);
  font-size: 0.88rem;
  font-weight: 700;
}

@media (max-width: 900px) {
  .hero {
    grid-template-columns: 1fr;
    padding: 2.1rem;
  }

  .hero-visual {
    order: -1;
    justify-content: center;
  }

  .portrait {
    width: 148px;
    border-width: 5px;
    border-radius: 22px;
  }
}

@media (max-width: 560px) {
  .hero {
    padding: 1.6rem 1.3rem;
    border-radius: 18px;
  }

  .hero-stats {
    gap: 1.1rem;
  }

  .card-grid {
    grid-template-columns: 1fr;
  }
}
</style>