<template>
  <div class="app-layout">
    <AppSidebar />

    <main class="main-content">
      <NuxtPage />
    </main>

    <footer class="site-footer">
      <span class="footer-text">© {{ currentYear }} Amigo · 记录学习、课程与生活</span>
      <a
        class="footer-link"
        href="https://beian.miit.gov.cn"
        target="_blank"
        rel="noopener noreferrer"
      >陕ICP备2025062258号-1</a>
    </footer>
  </div>
</template>

<script setup>
import AppSidebar from '~/components/AppSidebar.vue'

const currentYear = new Date().getFullYear()

useHead({
  title: 'Amigo 的个人主页',
  htmlAttrs: { lang: 'zh-CN' }
})
</script>

<style>
@import '~/assets/css/tailwind.css';
@import '~/assets/css/account.css';

html,
body {
  min-height: 100%;
}

* {
  box-sizing: border-box;
}

.app-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.main-content {
  flex: 1;
  width: 100%;
  padding: 2rem 5vw 3rem;
}

.site-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.35rem 1.25rem;
  padding: 1.4rem 5vw 1.8rem;
  color: var(--muted);
  font-size: 0.82rem;
}

.footer-link {
  color: var(--muted);
  text-decoration: none;
  transition: color 0.18s ease;
}

.footer-link:hover {
  color: var(--brand-700);
  text-decoration: underline;
}

@media (max-width: 768px) {
  .main-content {
    padding: 1.25rem 1rem 2.25rem;
  }

  .site-footer {
    flex-direction: column;
    gap: 0.3rem;
    padding: 1.1rem 1rem 1.5rem;
  }
}
</style>