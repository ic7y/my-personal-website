<!-- error.vue -->
<template>
  <div class="error-page">
    <div class="error-card">
      <span class="error-code">{{ error?.statusCode || 404 }}</span>
      <h1>{{ isNotFound ? '页面走丢了' : '出了点问题' }}</h1>
      <p>{{ message }}</p>
      <div class="error-actions">
        <button type="button" class="error-btn error-btn-primary" @click="handleError">
          返回首页
        </button>
        <NuxtLink to="/docs" class="error-btn error-btn-ghost">浏览课程文档</NuxtLink>
      </div>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  error: {
    type: Object,
    default: null
  }
})

const isNotFound = computed(() => props.error?.statusCode === 404)
const message = computed(
  () =>
    props.error?.statusMessage ||
    '页面不存在或已被移动，可以从下方重新开始，或者从顶部导航继续浏览。'
)

const handleError = () => clearError({ redirect: '/' })

useHead({
  title: isNotFound.value ? '页面未找到 · Amigo' : '出错了 · Amigo'
})
</script>

<style>
.error-page {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 2rem 1.25rem;
  background-color: #f5f8f5;
  background-image:
    radial-gradient(60rem 32rem at 10% -10%, rgba(34, 197, 94, 0.1), transparent 65%),
    radial-gradient(46rem 30rem at 94% 0%, rgba(16, 185, 129, 0.08), transparent 62%);
  font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', 'PingFang SC',
    'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
  color: #16281d;
  box-sizing: border-box;
}

.error-page *,
.error-page *::before,
.error-page *::after {
  box-sizing: border-box;
}

.error-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  max-width: 520px;
  padding: 2.75rem 2rem;
  border: 1px solid #e3ebe5;
  border-radius: 22px;
  background: #fff;
  box-shadow: 0 18px 40px -30px rgba(20, 83, 45, 0.45);
  text-align: center;
}

.error-code {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 64px;
  padding: 0.2rem 0.85rem;
  border: 1px solid #dcfce7;
  border-radius: 999px;
  background: #f0fdf4;
  color: #15803d;
  font-size: 0.82rem;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.error-card h1 {
  margin: 1rem 0 0.4rem;
  font-size: clamp(1.6rem, 4vw, 2.1rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.error-card p {
  margin: 0;
  color: #6b7d73;
  font-size: 0.95rem;
  line-height: 1.8;
}

.error-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.7rem;
  margin-top: 1.5rem;
}

.error-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.7rem 1.4rem;
  border: 1px solid transparent;
  border-radius: 999px;
  font-family: inherit;
  font-size: 0.92rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: transform 0.18s ease, background 0.18s ease, border-color 0.18s ease,
    color 0.18s ease;
}

.error-btn-primary {
  background: linear-gradient(135deg, #22c55e, #0d9f6e);
  color: #fff;
}

.error-btn-primary:hover {
  transform: translateY(-1px);
}

.error-btn-ghost {
  border-color: #e3ebe5;
  background: #fff;
  color: #3f5449;
}

.error-btn-ghost:hover {
  border-color: #bbf7d0;
  color: #15803d;
}
</style>
