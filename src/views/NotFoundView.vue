<template>
  <div class="nf">
    <div class="nf-code xc-gold-stream">404</div>
    <p class="nf-text">页面走失了，可能链接已变更或输入有误</p>
    <div class="nf-actions">
      <n-button type="primary" @click="$router.push('/')">返回首页</n-button>
      <n-button @click="$router.push('/shake')">去摇号大厅</n-button>
    </div>
  </div>
</template>

<script setup>
import { NButton } from 'naive-ui'
</script>

<style scoped>
.nf {
  min-height: 56dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 14px;
}
.nf-code {
  font-size: clamp(72px, 18vw, 140px);
  font-weight: 900;
  letter-spacing: 6px;
}
.nf-text {
  color: var(--xc-text-sub);
}
.nf-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
}
</style>
