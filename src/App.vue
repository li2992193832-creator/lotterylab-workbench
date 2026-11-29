<template>
  <n-config-provider
    :theme="app.isDark ? darkTheme : null"
    :theme-overrides="overrides"
    :locale="zhCN"
    :date-locale="dateZhCN"
    class="xc-root"
  >
    <n-message-provider :max="3" placement="top">
      <n-dialog-provider>
        <LlLayout />
        <InstallPWA />
        <SWToast />
        <DisclaimerModal />
      </n-dialog-provider>
    </n-message-provider>
  </n-config-provider>
</template>

<script setup>
import { computed, onMounted, watch } from 'vue'
import { NConfigProvider, NMessageProvider, NDialogProvider, darkTheme, zhCN, dateZhCN } from 'naive-ui'
import LlLayout from '@/components/layout/LlLayout.vue'
import DisclaimerModal from '@/components/DisclaimerModal.vue'
import InstallPWA from '@/components/InstallPWA.vue'
import SWToast from '@/components/SWToast.vue'
import { useAppStore } from '@/stores/app'

const app = useAppStore()

const overrides = computed(() => {
  const dark = app.isDark
  return {
    common: {
      primaryColor: dark ? '#2b6ef2' : '#1e56c4',
      primaryColorHover: dark ? '#5b8cf5' : '#2b6ef2',
      primaryColorPressed: dark ? '#1e56c4' : '#16438f',
      primaryColorSuppl: dark ? '#5b8cf5' : '#2b6ef2',
      bodyColor: dark ? '#070b12' : '#f2f5f9',
      cardColor: dark ? '#101826' : '#ffffff',
      modalColor: dark ? '#101826' : '#ffffff',
      popoverColor: dark ? '#101826' : '#ffffff',
      textColorBase: dark ? '#e9eef6' : '#15202e',
      textColor1: dark ? '#e9eef6' : '#15202e',
      textColor2: dark ? '#a8b3c4' : '#4a5a6e',
      textColor3: dark ? '#687486' : '#687486',
      borderColor: dark ? 'rgba(255,255,255,0.08)' : 'rgba(15,40,80,0.12)',
      successColor: dark ? '#68e29c' : '#16a34a',
      infoColor: dark ? '#36f0ff' : '#0891b2',
      warningColor: dark ? '#ffc76b' : '#d97706',
      errorColor: dark ? '#ff5b6b' : '#dc2626',
      borderRadius: '10px',
      fontSize: '14px'
    }
  }
})

// 主题落地到 <html>，供全局 CSS 变量使用
watch(
  () => app.theme,
  () => app.applyTheme(),
  { immediate: true }
)

onMounted(() => {
  app.applyTheme()
  const meta = document.querySelector('meta[name="theme-color"]')
  watch(
    () => app.isDark,
    (d) => meta && meta.setAttribute('content', d ? '#070b12' : '#f2f5f9'),
    { immediate: true }
  )
})
</script>

<style>
.xc-root {
  display: block;
  min-height: 100dvh;
}
</style>
