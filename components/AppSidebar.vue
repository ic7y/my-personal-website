<template>
  <header ref="headerRef" class="site-header">
    <NuxtLink to="/" class="site-brand" @click="closeMenus">
      <span class="brand-mark" aria-hidden="true">A</span>
      <span class="brand-text">
        <strong>Amigo</strong>
        <small>的个人主页</small>
      </span>
    </NuxtLink>

    <nav class="top-navigation" aria-label="主导航">
      <NuxtLink to="/" class="top-link" :class="{ 'is-active': isHome }" @click="closeMenus">首页</NuxtLink>

      <div class="nav-dropdown">
        <button
          type="button"
          class="top-link dropdown-trigger"
          :class="{ 'is-active': isCoursesActive, 'is-open': activeMenu === 'courses' }"
          :aria-expanded="activeMenu === 'courses'"
          aria-haspopup="true"
          @click="toggleMenu('courses')"
        >
          课程 <span class="chevron" aria-hidden="true"></span>
        </button>
        <div v-if="activeMenu === 'courses'" class="dropdown-panel course-panel">
          <div class="course-list" aria-label="课程列表">
            <NuxtLink to="/docs" class="course-overview-link" @click="closeMenus">
              全部课程
            </NuxtLink>
            <button
              v-for="course in docsCourses"
              :key="course.key"
              type="button"
              class="course-option"
              :class="{ selected: selectedCourseKey === course.key }"
              :aria-expanded="selectedCourseKey === course.key"
              @click="selectedCourseKey = course.key"
            >
              <span>{{ course.title }}</span>
              <span class="option-chevron" aria-hidden="true">›</span>
            </button>
          </div>

          <div class="document-list">
            <template v-if="selectedCourse">
              <NuxtLink
                :to="`/docs/${selectedCourse.key}`"
                class="document-course-link"
                @click="closeMenus"
              >
                {{ selectedCourse.title }} <span aria-hidden="true">→</span>
              </NuxtLink>
              <NuxtLink
                v-for="doc in selectedCourse.docs"
                :key="`${doc.file}-${doc.title}`"
                :to="`/docs/${selectedCourse.key}/${doc.key}`"
                class="document-option"
                :class="{ active: route.path === `/docs/${selectedCourse.key}/${doc.key}` }"
                @click="closeMenus"
              >
                {{ doc.title }}
              </NuxtLink>
            </template>
            <p v-else class="empty-documents">暂无课程</p>
          </div>
        </div>
      </div>

      <div class="nav-dropdown">
        <button
          type="button"
          class="top-link dropdown-trigger"
          :class="{ 'is-active': isThoughtsActive, 'is-open': activeMenu === 'thoughts' }"
          :aria-expanded="activeMenu === 'thoughts'"
          aria-haspopup="true"
          @click="toggleMenu('thoughts')"
        >
          随感 <span class="chevron" aria-hidden="true"></span>
        </button>
        <div v-if="activeMenu === 'thoughts'" class="dropdown-panel thoughts-panel">
          <NuxtLink to="/blog" class="course-overview-link" @click="closeMenus">全部随感</NuxtLink>
          <NuxtLink to="/blog/2024" class="document-option" @click="closeMenus">2024 年随笔</NuxtLink>
          <NuxtLink to="/blog/tech" class="document-option" @click="closeMenus">技术杂谈</NuxtLink>
        </div>
      </div>

      <NuxtLink to="/about" class="top-link" :class="{ 'is-active': isAbout }" @click="closeMenus">关于我</NuxtLink>
    </nav>

    <div class="header-account">
      <template v-if="me">
        <div class="nav-dropdown">
          <button
            type="button"
            class="top-link dropdown-trigger"
            :class="{ 'is-open': activeMenu === 'account' }"
            :aria-expanded="activeMenu === 'account'"
            aria-haspopup="true"
            @click="toggleMenu('account')"
          >
            我的空间 <span class="chevron" aria-hidden="true"></span>
          </button>
          <div v-if="activeMenu === 'account'" class="dropdown-panel account-panel">
            <div class="account-summary">
              <strong>{{ me.displayName }}</strong>
              <small>@{{ me.accountId }}</small>
            </div>
            <NuxtLink
              v-for="space in me.spaces"
              :key="space.id"
              :to="`/s/${space.id}`"
              class="account-option"
              :class="{ selected: space.id === me.currentSpaceId }"
              @click="closeMenus"
            >
              <span>{{ space.name }}</span>
              <small>{{ space.role === 'admin' ? '管理员' : '成员' }}</small>
            </NuxtLink>
            <NuxtLink to="/spaces" class="account-option" @click="closeMenus">管理我的空间 →</NuxtLink>
            <button type="button" class="account-option account-logout" @click="handleLogout">退出登录</button>
          </div>
        </div>
      </template>
      <template v-else>
        <NuxtLink to="/login" class="top-link" @click="closeMenus">登录</NuxtLink>
        <NuxtLink to="/register" class="top-link" @click="closeMenus">注册</NuxtLink>
      </template>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { docsCourses } from '~/utils/docs'
import { useAccount } from '~/composables/useAccount'

const route = useRoute()
const { me, refresh: refreshAccount, logout: logoutAccount } = useAccount()
const headerRef = ref<HTMLElement | null>(null)
const activeMenu = ref<'courses' | 'thoughts' | 'account' | null>(null)
const selectedCourseKey = ref(docsCourses[0]?.key ?? '')

const isHome = computed(() => route.path === '/')
const isAbout = computed(() => route.path === '/about')
const isCoursesActive = computed(() => route.path === '/docs' || route.path.startsWith('/docs/'))
const isThoughtsActive = computed(() => route.path === '/blog' || route.path.startsWith('/blog/'))

const routeCourseKey = computed(() => {
  const courseKey = route.params.course
  return typeof courseKey === 'string' ? courseKey : ''
})
const selectedCourse = computed(
  () => docsCourses.find((course) => course.key === selectedCourseKey.value) ?? null
)

const toggleMenu = (menu: 'courses' | 'thoughts' | 'account') => {
  if (activeMenu.value === menu) {
    activeMenu.value = null
    return
  }

  if (menu === 'courses' && docsCourses.some((course) => course.key === routeCourseKey.value)) {
    selectedCourseKey.value = routeCourseKey.value
  }
  activeMenu.value = menu
}

const closeMenus = () => {
  activeMenu.value = null
}

const handleLogout = async () => {
  closeMenus()
  await logoutAccount()
  await navigateTo('/')
}

const onDocumentClick = (event: MouseEvent) => {
  if (event.target instanceof Node && !headerRef.value?.contains(event.target)) {
    closeMenus()
  }
}

const onDocumentKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') closeMenus()
}

watch(() => route.fullPath, () => {
  closeMenus()
  void refreshAccount()
})

onMounted(() => {
  void refreshAccount()
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onDocumentKeydown)
})
</script>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  gap: 2.25rem;
  min-height: 66px;
  padding: 0 5vw;
  border-bottom: 1px solid rgba(20, 83, 45, 0.09);
  background: rgba(255, 255, 255, 0.84);
  box-shadow: 0 12px 32px -28px rgba(15, 23, 42, 0.6);
  font-family: inherit;
  backdrop-filter: blur(14px) saturate(1.25);
}

.site-brand {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  flex: 0 0 auto;
  color: var(--brand-900);
  font-size: 1.02rem;
  text-decoration: none;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: linear-gradient(135deg, #22c55e, #0d9f6e);
  box-shadow: 0 10px 20px -12px rgba(13, 159, 110, 0.9);
  color: #fff;
  font-size: 1rem;
  font-weight: 800;
  letter-spacing: 0.02em;
}

.brand-text {
  display: inline-flex;
  align-items: baseline;
  gap: 0.3rem;
  white-space: nowrap;
}

.brand-text strong {
  font-size: 1.02rem;
  font-weight: 750;
  letter-spacing: -0.01em;
}

.brand-text small {
  color: var(--muted);
  font-size: 0.78rem;
  font-weight: 500;
}

.top-navigation {
  display: flex;
  align-items: stretch;
  gap: 0.2rem;
  height: 66px;
}

.nav-dropdown {
  position: relative;
  display: flex;
}

.top-link {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0 0.95rem;
  border: 0;
  border-bottom: 2px solid transparent;
  border-radius: 10px 10px 0 0;
  background: transparent;
  color: var(--ink-soft);
  font: inherit;
  font-size: 0.93rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: color 0.18s ease, background 0.18s ease, border-color 0.18s ease;
}

.top-link:hover,
.top-link:focus-visible {
  border-bottom-color: var(--brand-500);
  background: var(--brand-50);
  color: var(--brand-700);
  outline: none;
}

.top-link.is-active {
  border-bottom-color: var(--brand-600);
  background: linear-gradient(to bottom, rgba(240, 253, 244, 0.55), rgba(240, 253, 244, 0));
  color: var(--brand-700);
}

.chevron {
  width: 6px;
  height: 6px;
  border-right: 1.6px solid currentColor;
  border-bottom: 1.6px solid currentColor;
  transform: translateY(-2px) rotate(45deg);
  transition: transform 0.18s ease;
}

.top-link.is-open .chevron {
  transform: translateY(1px) rotate(-135deg);
}

.dropdown-panel {
  position: absolute;
  top: calc(100% - 2px);
  left: 0;
  z-index: 70;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 0 0 18px 18px;
  background: #fff;
  box-shadow: 0 24px 50px -24px rgba(15, 23, 42, 0.35);
  animation: panel-in 0.16s ease-out;
}

@keyframes panel-in {
  from {
    opacity: 0;
    transform: translateY(-6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.course-panel {
  display: grid;
  grid-template-columns: minmax(220px, 270px) minmax(260px, 340px);
  width: min(610px, calc(100vw - 2rem));
}

.course-list {
  max-height: min(70vh, 560px);
  overflow-y: auto;
  padding: 0.7rem;
  border-right: 1px solid var(--line);
  background: #f7faf8;
}

.course-overview-link,
.course-option,
.document-option,
.document-course-link {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 42px;
  padding: 0.62rem 0.75rem;
  border: 0;
  border-radius: 10px;
  color: var(--ink-soft);
  font: inherit;
  font-size: 0.88rem;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;
}

.course-overview-link {
  margin-bottom: 0.4rem;
  color: var(--brand-700);
  font-weight: 700;
}

.course-option {
  justify-content: space-between;
  background: transparent;
}

.course-option:hover,
.course-option.selected,
.course-overview-link:hover {
  background: var(--brand-100);
  color: var(--brand-900);
}

.option-chevron {
  margin-left: 0.5rem;
  color: #9fb3a8;
  font-size: 1.3rem;
  line-height: 1;
}

.document-list {
  max-height: min(70vh, 560px);
  overflow-y: auto;
  padding: 0.7rem;
}

.document-course-link {
  justify-content: space-between;
  margin-bottom: 0.4rem;
  color: var(--brand-700);
  font-weight: 700;
}

.document-option:hover,
.document-option.active,
.document-course-link:hover {
  background: var(--brand-50);
  color: var(--brand-700);
}

.document-option.active {
  font-weight: 600;
  box-shadow: inset 2px 0 0 var(--brand-500);
}

.empty-documents {
  padding: 0.5rem 0.75rem;
  color: var(--muted);
  font-size: 0.88rem;
}

.thoughts-panel {
  width: 210px;
  padding: 0.5rem;
}

.header-account {
  display: flex;
  align-items: stretch;
  gap: 0.2rem;
  margin-left: auto;
}

.account-panel {
  right: 0;
  left: auto;
  width: 258px;
  padding: 0.55rem;
}

.account-summary {
  display: flex;
  flex-direction: column;
  padding: 0.55rem 0.7rem 0.7rem;
  border-bottom: 1px solid var(--line);
  margin-bottom: 0.4rem;
}

.account-summary strong {
  color: var(--ink);
  font-size: 0.92rem;
}

.account-summary small {
  color: var(--muted);
  font-size: 0.76rem;
}

.account-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  width: 100%;
  min-height: 38px;
  padding: 0.5rem 0.65rem;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--ink-soft);
  font: inherit;
  font-size: 0.85rem;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}

.account-option:hover,
.account-option.selected {
  background: var(--brand-50);
  color: var(--brand-700);
}

.account-option small {
  color: var(--muted);
  font-size: 0.74rem;
}

.account-logout {
  border-top: 1px solid var(--line);
  border-radius: 0 0 12px 12px;
  color: #b91c1c;
}

@media (max-width: 760px) {
  .site-header {
    display: block;
    padding: 0.6rem 1rem 0;
  }

  .site-brand {
    padding: 0.2rem 0.25rem 0.55rem;
  }

  .brand-text small {
    display: none;
  }

  .top-navigation {
    gap: 0;
    height: 46px;
  }

  .top-link {
    padding: 0 0.7rem;
    font-size: 0.88rem;
  }

  .course-panel {
    left: -4.9rem;
    grid-template-columns: minmax(145px, 42%) minmax(180px, 58%);
    width: min(610px, calc(100vw - 1rem));
  }

  .course-list,
  .document-list {
    max-height: 65vh;
    padding: 0.5rem;
  }

  .course-option,
  .course-overview-link,
  .document-option,
  .document-course-link {
    padding: 0.55rem 0.6rem;
    font-size: 0.82rem;
  }

  .thoughts-panel {
    left: -3.6rem;
  }
}

@media (max-width: 380px) {
  .site-header {
    padding-right: 0.5rem;
    padding-left: 0.5rem;
  }

  .top-link {
    padding: 0 0.5rem;
    font-size: 0.82rem;
  }
}
</style>