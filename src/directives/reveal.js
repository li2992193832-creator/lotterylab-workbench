/**
 * v-reveal —— 元素进入视口时触发入场动画
 * 用法：<div v-reveal> / <div v-reveal="120">（延迟毫秒）
 * 依赖全局样式 .xc-reveal / .is-in
 */
let observer = null

function ensureObserver() {
  if (observer || typeof IntersectionObserver === 'undefined') return observer
  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          const delay = Number(e.target.dataset.revealDelay || 0)
          setTimeout(() => e.target.classList.add('is-in'), delay)
          observer.unobserve(e.target)
        }
      })
    },
    { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
  )
  return observer
}

export default {
  mounted(el, binding) {
    // 系统要求降低动效时直接显示，不做动画
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) return

    el.classList.add('xc-reveal')
    el.dataset.revealDelay = String(binding.value || 0)

    const ob = ensureObserver()
    if (ob) ob.observe(el)
    else el.classList.add('is-in')
  },
  unmounted(el) {
    if (observer) observer.unobserve(el)
  }
}
