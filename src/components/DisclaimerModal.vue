<template>
  <n-modal
    v-model:show="visible"
    :mask-closable="false"
    :close-on-esc="false"
    preset="card"
    style="max-width: 520px"
    title="使用须知与免责声明"
  >
    <div class="dm-body">
      <p><strong>1. 工具性质</strong>：LotteryLab 彩研工作台仅为公开数据学习、可视化研究与本地模拟体验的技术演示工具；模拟方案由本地随机算法生成，开奖公告仅留存本地做事后统计。</p>
      <p><strong>2. 无关联性</strong>：本工具不隶属于任何彩票发行销售机构，不投注、不售彩、不代购、不出票，不预测开奖、不推荐号码，历史频率不代表未来概率。</p>
      <p><strong>3. 禁止用途</strong>：严禁将本工具结果用于购彩、博彩、赌博或任何营利性预测、引流活动。</p>
      <p><strong>4. 年龄限制</strong>：未满 18 周岁请勿使用。</p>
      <p><strong>5. 数据说明</strong>：模拟方案为本地随机演示；历史开奖数据来自官方公开公告并留存本机，统计结果仅供研究参考，不构成购彩建议。如需购买请到线下正规门店。</p>
      <p class="dm-strong xc-gold">继续使用即表示您已阅读并同意《用户协议》与《隐私政策》。</p>
    </div>

    <template #footer>
      <div class="dm-footer">
        <n-button @click="leave">我不同意，离开</n-button>
        <n-button type="primary" @click="agree">我已满 18 岁，同意并继续</n-button>
      </div>
    </template>
  </n-modal>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { NModal, NButton } from 'naive-ui'
import { useAppStore } from '@/stores/app'

const app = useAppStore()
const visible = ref(false)

onMounted(() => {
  if (!app.noticeAck) visible.value = true
})

function agree() {
  app.ackNotice()
  visible.value = false
}

function leave() {
  window.location.href = 'about:blank'
}
</script>

<style scoped>
.dm-body p {
  margin-bottom: 10px;
  font-size: 14px;
  line-height: 1.75;
  color: var(--xc-text-sub);
}
.dm-body strong {
  color: var(--xc-text);
}
.dm-strong {
  margin-top: 14px;
  font-weight: 600;
}
.dm-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
}
</style>
