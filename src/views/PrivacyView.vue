<template>
  <div class="xc-container doc">
    <h1 class="xc-section-title">🔒 隐私政策</h1>
    <p class="xc-section-sub">最后更新：{{ updated }} · 核心结论：我们不收集、不上传你的个人数据</p>

    <div class="body xc-card">
      <div class="highlight">
        <strong>一句话总结：</strong>本工具不设注册登录与账号体系，不收集、不上传你的个人信息；
        公开开奖公告、事后统计结果与模型接口配置均保存在本机，不向公网上传。
      </div>

      <h2>一、我们收集哪些信息</h2>
      <p><strong>我们不主动收集任何个人信息。</strong>特别说明：</p>
      <ul>
        <li>本工具<strong>没有注册、登录、手机号、邮箱</strong>等账号体系；</li>
        <li>本工具<strong>没有支付、充值、下单、代购、出票</strong>等功能，不收集任何支付信息；</li>
        <li>不要求填写姓名、生日等个人资料；界面上的号码组合仅为本地随机抽样的娱乐演示。</li>
      </ul>

      <h2>二、本机存储内容</h2>
      <p>以下数据仅保存在你的设备上，不上传公网：</p>
      <table class="tb">
        <thead>
          <tr><th>键名 / 文件</th><th>内容</th><th>用途</th></tr>
        </thead>
        <tbody>
          <tr><td class="xc-mono">ll_theme</td><td>明暗主题选择</td><td>下次启动保持外观</td></tr>
          <tr><td class="xc-mono">ll_notice</td><td>免责声明确认状态</td><td>避免重复弹窗</td></tr>
          <tr><td class="xc-mono">ll-llm-messages-v1</td><td>本地模型对话历史（上限 200 条）</td><td>会话回看，可一键清空</td></tr>
          <tr><td class="xc-mono">knowledge.db</td><td>本机留存的公开开奖公告与事后统计</td><td>本地知识库，位于系统用户目录</td></tr>
          <tr><td class="xc-mono">llm-config.json</td><td>模型 Provider 接口配置与密钥</td><td>仅存本机用户目录，不上传</td></tr>
        </tbody>
      </table>
      <p>
        这些数据<strong>仅保存在本机</strong>。你可以随时通过「系统设置 → 数据管理」查看与清理，
        也可卸载应用或清除本机应用数据将其删除。
      </p>

      <h2>三、网络请求与第三方服务</h2>
      <p>
        拉取公开开奖公告时，会访问对应官方公开公告来源；本工具<strong>不嵌入社交插件、广告联盟或用户行为分析 SDK</strong>。
      </p>
      <p>
        若你自行配置了云端大模型 Provider，对话时会按所选接口的规则与其通信；接口密钥仅保存在本机配置文件，
        本工具不另设账号后台留存对话内容。所选云端服务自身的隐私政策，由对应服务方负责。
      </p>

      <h2>四、数据共享与跨境</h2>
      <p>
        本站<strong>不会出售、出租或共享</strong>你的任何信息。由于数据不出设备，也不存在跨境传输问题。
      </p>

      <h2>五、数据安全</h2>
      <p>
        知识库与模型配置保存在本机用户目录。请避免在公共设备上留存接口密钥等配置；
        如需移交或清理设备，可先在「系统设置 → 数据管理」中清除本机数据。
      </p>

      <h2>六、未成年人保护</h2>
      <p>
        本站不面向未满 18 周岁的用户。若你是未成年人，请立即停止使用。
      </p>

      <h2>七、你的权利</h2>
      <p>
        你对本地数据拥有完全控制权，可随时查看、导出（TXT / CSV / JSON）或删除。
        如需协助，可通过页面底部所列渠道联系我们。
      </p>

      <h2>八、政策更新</h2>
      <p>
        本政策可能随功能调整而更新，重大变更将在页面显著位置提示。
      </p>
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
.highlight {
  padding: 12px 14px;
  border-radius: var(--xc-radius-sm);
  background: var(--xc-bg-soft);
  border-left: 3px solid var(--xc-gold);
  margin-bottom: 18px;
  color: var(--xc-text-sub);
}
.highlight strong {
  color: var(--xc-gold);
}
.body h2 {
  font-size: 16px;
  margin: 22px 0 8px;
  padding-left: 10px;
  border-left: 3px solid var(--xc-gold);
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
.tb {
  width: 100%;
  border-collapse: collapse;
  margin: 10px 0 14px;
  font-size: 13px;
}
.tb th,
.tb td {
  border: 1px solid var(--xc-border);
  padding: 8px 10px;
  text-align: left;
}
.tb th {
  background: var(--xc-bg-soft);
  color: var(--xc-text);
}
.tb td {
  color: var(--xc-text-sub);
}

@media (max-width: 768px) {
  .body {
    padding: 16px;
  }
  .tb {
    font-size: 12px;
  }
}
</style>
