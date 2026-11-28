<!-- pages/about.vue -->
<template>
  <div class="page-shell about-page">
    <header class="about-head">
      <span class="chip">关于我</span>
      <h1>你好，我是吴涛</h1>
      <p>高级算法工程师，关注信息安全与机器人方向。</p>
    </header>

    <div class="about-grid">
      <aside class="profile-card surface-card">
        <div class="photo">
          <img src="/images/baidu-profile2.jpg" alt="吴涛（Amigo）" loading="lazy" />
        </div>
        <div class="profile-meta">
          <strong>吴涛</strong>
          <span>Amigo</span>
        </div>
        <div class="profile-links">
          <a href="mailto:wutao25@163.com" class="btn btn-primary">写邮件</a>
          <a
            href="https://github.com/ic7y"
            target="_blank"
            rel="noopener"
            class="btn btn-ghost"
          >GitHub</a>
        </div>
      </aside>

      <div class="about-main">
        <section class="info-card surface-card">
          <h2>基本信息</h2>
          <dl class="info-grid">
            <div v-for="fact in facts" :key="fact.label" class="info-item">
              <dt>{{ fact.label }}</dt>
              <dd>{{ fact.value }}</dd>
            </div>
          </dl>
        </section>

        <section class="info-card surface-card">
          <h2>技能栈</h2>
          <ul class="skill-list">
            <li v-for="skill in skills" :key="skill">{{ skill }}</li>
          </ul>
        </section>

        <section class="info-card surface-card">
          <h2>联系方式</h2>
          <ul class="contact-list">
            <li>
              <span class="contact-label">Email</span>
              <a href="mailto:wutao25@163.com">wutao25@163.com</a>
            </li>
            <li>
              <span class="contact-label">GitHub</span>
              <a href="https://github.com/ic7y" target="_blank" rel="noopener">github.com/ic7y</a>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
const facts = [
  { label: '姓名', value: '吴涛' },
  { label: '学历', value: '计算机科学硕士' },
  { label: '职位', value: '高级算法工程师' },
  { label: '履历', value: '百度、阿里巴巴' },
  { label: '研究领域', value: '信息安全、机器人' },
  { label: '兴趣', value: '马拉松、越野、爬山' }
]

const skills = ['Java / Spring Boot', 'Python / PyTorch', 'Scala / Spark', 'Go', 'Node.js']

useHead({
  title: '关于我 · Amigo',
  meta: [
    { name: 'description', content: '吴涛（Amigo）的个人简介：教育背景、工作经历、研究方向与联系方式。' }
  ]
})
</script>

<style scoped>
.about-page {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
}

.about-head {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
}

.about-head h1 {
  margin: 0.15rem 0 0;
  color: var(--ink);
  font-size: clamp(1.8rem, 3.2vw, 2.4rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.about-head p {
  margin: 0;
  color: var(--muted);
}

.about-grid {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  align-items: start;
  gap: 1.5rem;
}

.profile-card {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.15rem;
}

.photo {
  overflow: hidden;
  border-radius: 16px;
  background: #eef4f0;
  aspect-ratio: 3 / 4;
}

.photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.profile-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0 0.15rem;
}

.profile-meta strong {
  color: var(--ink);
  font-size: 1.15rem;
  font-weight: 750;
}

.profile-meta span {
  color: var(--muted);
  font-size: 0.85rem;
}

.profile-links {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.6rem;
}

.profile-links .btn {
  padding: 0.6rem 0.5rem;
  font-size: 0.88rem;
}

.about-main {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.info-card {
  padding: 1.5rem 1.6rem;
}

.info-card h2 {
  margin: 0 0 1rem;
  padding-left: 0.65rem;
  border-left: 3px solid var(--brand-500);
  color: var(--ink);
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1.2;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.85rem;
  margin: 0;
}

.info-item {
  padding: 0.85rem 1rem;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fafcfb;
}

.info-item dt {
  color: var(--muted);
  font-size: 0.8rem;
  letter-spacing: 0.04em;
}

.info-item dd {
  margin: 0.2rem 0 0;
  color: var(--ink);
  font-size: 1rem;
  font-weight: 600;
}

.skill-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.skill-list li {
  padding: 0.4rem 0.9rem;
  border: 1px solid var(--brand-100);
  border-radius: 999px;
  background: var(--brand-50);
  color: var(--brand-700);
  font-size: 0.88rem;
  font-weight: 600;
}

.contact-list {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.contact-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.6rem;
}

.contact-label {
  min-width: 4.5rem;
  color: var(--muted);
  font-size: 0.88rem;
}

.contact-list a {
  color: var(--brand-700);
  font-weight: 600;
  text-decoration: none;
  word-break: break-all;
}

.contact-list a:hover {
  text-decoration: underline;
}

@media (max-width: 880px) {
  .about-grid {
    grid-template-columns: 1fr;
  }

  .profile-card {
    max-width: 360px;
    margin: 0 auto;
    width: 100%;
  }

  .photo {
    aspect-ratio: 4 / 3;
  }

  .photo img {
    object-position: center 18%;
  }
}

@media (max-width: 560px) {
  .info-card {
    padding: 1.2rem 1.1rem;
  }

  .info-grid {
    grid-template-columns: 1fr;
  }
}
</style>