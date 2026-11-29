<template>
  <div class="xc-container doc">
    <h1 class="xc-section-title">📜 用户协议</h1>
    <p class="xc-section-sub">最后更新：{{ updated }} · 请在使用前完整阅读</p>

    <div class="body xc-card">
      <h2>一、服务性质</h2>
      <p>
        「LotteryLab 彩研工作台」（以下简称"本工具"）是一个<strong>公开数据学习、可视化研究与本地模拟体验的技术演示工具</strong>，
        提供公开开奖公告的本地留存、频率/遗漏/冷热/形态等事后统计与图表分析，以及基于本地权重的随机抽样演示。
      </p>
      <p>
        本工具<strong>不提供投注、售彩、代出票、资金交易、付费预测或号码推荐服务</strong>，与任何彩票发行销售机构<strong>均无任何关联</strong>。
      </p>

      <h2>二、结果声明</h2>
      <p>
        1. 本工具生成的所有模拟方案均由本地算法（含伪随机数发生器、可复现种子函数）产生，
        <strong>不具备、不宣称具备任何预测能力</strong>。
      </p>
      <p>
        2. 方案抽样为本地即时生成的<strong>随机模拟</strong>；本地知识库留存的是官方公开开奖公告，其统计仅为事后描述，
        <strong>不构成对未来开奖的预测</strong>。
      </p>
      <p>
        3. 随机事件不存在"补偿机制"。历史冷热号、遗漏值等统计<strong>不影响</strong>任何未来结果。
      </p>

      <h2>三、禁止用途</h2>
      <p>使用本站时，你不得：</p>
      <ul>
        <li>将本站结果用于购彩、博彩、赌博或任何形式的营利性预测活动；</li>
        <li>以"能够预测""必中""内部数据"等话术传播、转售本站内容；</li>
        <li>将本站内容用于诈骗、引流、非法集资等违法活动；</li>
        <li>反向工程、批量抓取或对本站发起自动化攻击。</li>
      </ul>
      <p>
        因违反上述约定造成的一切后果，由使用者<strong>自行承担全部法律责任</strong>，本站不承担任何责任。
      </p>

      <h2>四、年龄限制</h2>
      <p>
        本站<strong>仅限年满 18 周岁</strong>的用户使用。未满 18 周岁者请立即关闭并停止使用本站。
      </p>

      <h2>五、数据与存储</h2>
      <p>
        本工具的主题偏好、收藏与历史记录保存在本机浏览器存储中；公开开奖公告与统计结果保存在本机用户目录下的本地知识库，
        <strong>不会上传至任何公网服务器</strong>。清除本机数据、更换设备后相关记录将无法找回，请自行导出备份。
      </p>

      <h2>六、知识产权</h2>
      <p>
        本工具界面设计、页面文案与代码实现的著作权归项目所有；所引用的开奖号码与公告信息以官方发布为准。
      </p>

      <h2>七、免责与责任限制</h2>
      <p>
        1. 本站按"现状"提供，不保证无中断、无错误、完全安全。
      </p>
      <p>
        2. 在法律允许的最大范围内，本站不对因使用或无法使用本站服务导致的任何直接、间接、偶然、特殊及后果性损失承担责任。
      </p>
      <p>
        3. 本工具的统计与图表仅为历史数据描述，<strong>不构成医疗、法律、金融或投资建议</strong>。
      </p>

      <h2>八、协议变更</h2>
      <p>
        本站可能不时修订本协议。继续使用即视为接受修订后的条款。
      </p>

      <h2>九、联系方式</h2>
      <p>
        如对协议有任何疑问，可通过本站页面底部所列渠道与我们联系。
      </p>

      <div class="tail xc-gold">
        ※ 请理性对待概率游戏，如需购买请到线下正规门店。若你或身边人出现成瘾倾向，请及时寻求专业帮助。
      </div>
    </div>
  </div>
</template>

<script setup>
const updated = '2026-11-30'
</script>

<style scoped>
.doc {
  max-width: 860px;
}
.body {
  padding: 24px;
  font-size: 14px;
  line-height: 1.9;
}
.body h2 {
  font-size: 16px;
  margin: 22px 0 8px;
  padding-left: 10px;
  border-left: 3px solid var(--xc-gold);
}
.body h2:first-child {
  margin-top: 0;
}
.body p {
  margin-bottom: 10px;
  color: var(--xc-text-sub);
}
.body ul {
  margin: 0 0 12px 22px;
  color: var(--xc-text-sub);
}
.body li {
  margin-bottom: 6px;
}
.body strong {
  color: var(--xc-text);
}
.tail {
  margin-top: 22px;
  padding-top: 14px;
  border-top: 1px dashed var(--xc-border);
  font-size: 13px;
}

@media (max-width: 768px) {
  .body {
    padding: 16px;
  }
}
</style>
