/**
 * 手机端页面（/m）
 * 单文件内联 HTML，不依赖 Vite 构建产物，手机浏览器直接可用，可「添加到主屏幕」。
 * 所有请求携带 X-Remote-Token；首次可用 /m?token=xxx 自动记住。
 */
export function renderMobilePage() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="#070b12" />
<title>LotteryLab 手机端</title>
<style>
  *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
  body{margin:0;background:#070b12;color:#e6edf6;font:15px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;padding-bottom:64px}
  header{position:sticky;top:0;z-index:9;background:rgba(7,11,18,.92);backdrop-filter:blur(8px);border-bottom:1px solid #16202e;padding:14px 16px}
  h1{margin:0;font-size:17px;font-weight:600;letter-spacing:.5px}
  h1 span{color:#37d6b0}
  .wrap{padding:16px}
  .card{background:#0c141f;border:1px solid #16202e;border-radius:14px;padding:14px;margin-bottom:12px}
  .card h2{margin:0 0 10px;font-size:14px;color:#8fa4bd;font-weight:500}
  .big{font-size:30px;font-weight:700;color:#37d6b0;line-height:1.2}
  .row{display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid #131c28;font-size:14px}
  .row:last-child{border-bottom:none}
  .muted{color:#6f8299;font-size:13px}
  select,textarea,input,button{font:inherit}
  select,textarea,input{width:100%;background:#0a111a;border:1px solid #22303f;color:#e6edf6;border-radius:10px;padding:11px 12px;outline:none}
  textarea{min-height:88px;resize:vertical}
  button{border:none;border-radius:10px;padding:12px 16px;font-weight:600;background:#37d6b0;color:#04140f;width:100%;margin-top:10px}
  button:disabled{opacity:.5}
  button.ghost{background:#16202e;color:#c6d4e4}
  .ans{margin-top:12px;white-space:pre-wrap;font-size:14px;line-height:1.75;color:#cfe0f0}
  nav{position:fixed;left:0;right:0;bottom:0;display:flex;background:#0a111a;border-top:1px solid #16202e;padding-bottom:env(safe-area-inset-bottom)}
  nav a{flex:1;text-align:center;padding:12px 0;color:#6f8299;text-decoration:none;font-size:12px}
  nav a.on{color:#37d6b0}
  .hide{display:none}
  .tag{display:inline-block;background:#16202e;color:#8fa4bd;border-radius:6px;padding:1px 7px;font-size:12px;margin-left:6px}
  .balls{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
  .ball{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;color:#fff}
  .b-red{background:#c0392b}.b-blue{background:#1f6fd0}
</style>
</head>
<body>
<header><h1>LotteryLab <span>手机端</span></h1></header>

<div class="wrap">
  <section id="view-home">
    <div class="card">
      <h2>知识库概览</h2>
      <div class="big" id="total">—</div>
      <div class="muted">本地留存历史记录总期数</div>
    </div>
    <div class="card"><h2>各数据集</h2><div id="types"><div class="muted">加载中…</div></div></div>
    <button class="ghost" id="refresh">刷新</button>
  </section>

  <section id="view-ask" class="hide">
    <div class="card">
      <h2>问 AI</h2>
      <textarea id="q" placeholder="例如：样例集A 最近 30 期的和值分布有什么特点？"></textarea>
      <button id="send">发送</button>
      <div class="ans" id="ans"></div>
    </div>
  </section>

  <section id="view-data" class="hide">
    <div class="card">
      <h2>最近记录</h2>
      <select id="dtype"></select>
      <div id="draws" style="margin-top:12px"><div class="muted">选择数据集后加载</div></div>
    </div>
  </section>
</div>

<nav>
  <a href="#" class="on" data-v="home">概览</a>
  <a href="#" data-v="ask">问 AI</a>
  <a href="#" data-v="data">记录</a>
</nav>

<script>
(function(){
  var KEY='ll_remote_token';
  var qs=new URLSearchParams(location.search);
  if(qs.get('token')){
    localStorage.setItem(KEY,qs.get('token'));
    // 首次读取后立即把地址栏里的 token 去掉，避免留在浏览历史里
    try{
      var clean=new URL(location.href);
      clean.searchParams.delete('token');
      history.replaceState(null,'',clean.pathname+(clean.search||'')+clean.hash);
    }catch(e){}
  }
  var token=localStorage.getItem(KEY)||'';
  if(!token){
    var t=prompt('请输入手机访问令牌（在电脑端设置页查看）');
    if(t){token=t.trim();localStorage.setItem(KEY,token);}
  }

  function api(path,opts){
    opts=opts||{};
    opts.headers=Object.assign({'X-Remote-Token':token,'Content-Type':'application/json'},opts.headers||{});
    return fetch(path,opts).then(function(r){
      if(r.status===401){localStorage.removeItem(KEY);alert('令牌无效或已过期，请重新输入');location.reload();throw new Error('unauthorized');}
      return r.json();
    });
  }

  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}

  // 视图切换
  var tabs=document.querySelectorAll('nav a');
  tabs.forEach(function(a){
    a.onclick=function(e){
      e.preventDefault();
      tabs.forEach(function(x){x.classList.remove('on');});
      a.classList.add('on');
      ['home','ask','data'].forEach(function(v){
        document.getElementById('view-'+v).classList.toggle('hide',v!==a.dataset.v);
      });
    };
  });

  // 概览
  function loadHome(){
    api('/api/knowledge/status').then(function(r){
      var d=r.data||{};
      document.getElementById('total').textContent=(d.total||0)+' 期';
      var box=document.getElementById('types');
      var list=(d.types||[]);
      box.innerHTML=list.map(function(t){
        return '<div class="row"><span>'+esc(t.name)+'</span><span class="muted">'+(t.storedCount||0)+' 期</span></div>';
      }).join('')||'<div class="muted">暂无数据</div>';
      var sel=document.getElementById('dtype');
      sel.innerHTML=list.map(function(t){return '<option value="'+esc(t.key)+'">'+esc(t.name)+'</option>';}).join('');
    }).catch(function(e){document.getElementById('types').textContent='加载失败：'+e.message;});
  }
  document.getElementById('refresh').onclick=loadHome;
  loadHome();

  // 问答
  var sending=false;
  document.getElementById('send').onclick=function(){
    var q=document.getElementById('q').value.trim();
    if(!q||sending) return;
    sending=true;
    var btn=this;btn.disabled=true;
    var ans=document.getElementById('ans');
    ans.textContent='思考中…';
    api('/api/llm/chat',{method:'POST',body:JSON.stringify({messages:[{role:'user',content:q}],stream:false})})
      .then(function(r){
        if(r.code!==200){ans.textContent='失败：'+(r.msg||'未知错误');return;}
        var d=r.data||{};
        ans.textContent=(d.content||'')+'\\n\\n—— '+(d.provider||'')+' · '+(d.model||'');
      })
      .catch(function(e){ans.textContent='失败：'+e.message;})
      .then(function(){sending=false;btn.disabled=false;});
  };

  // 记录
  document.getElementById('dtype').onchange=loadDraws;
  function loadDraws(){
    var type=document.getElementById('dtype').value;
    var box=document.getElementById('draws');
    if(!type){box.innerHTML='<div class="muted">无可用数据集</div>';return;}
    box.innerHTML='<div class="muted">加载中…</div>';
    api('/api/draws?type='+encodeURIComponent(type)+'&limit=20').then(function(r){
      var list=(r.data&&r.data.draws)||[];
      if(!list.length){box.innerHTML='<div class="muted">暂无记录</div>';return;}
      box.innerHTML=list.map(function(d){
        var balls=(d.numbers||[]).map(function(n,i){
          var cls=/blue|b$/.test(String(i))?'b-blue':'b-red';
          return '<span class="ball b-red">'+esc(n)+'</span>';
        }).join('');
        return '<div style="padding:8px 0;border-bottom:1px solid #131c28"><div class="muted">'+esc(d.issue||d.period||'')+' · '+esc(d.date||d.drawDate||'')+'</div><div class="balls">'+balls+'</div></div>';
      }).join('');
    }).catch(function(e){box.innerHTML='<div class="muted">加载失败：'+esc(e.message)+'</div>';});
  }
})();
</script>
</body>
</html>`
}