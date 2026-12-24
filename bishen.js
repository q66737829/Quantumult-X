/*******************************

脚本功能：笔神作文 7.13.32 — 会员解锁 + 视频推广位屏蔽
脚本作者：本地分析生成
使用声明：仅供学习交流
仓库：https://github.com/q66737829/Quantumult-X
安装方式：QX 配置 -> 资源 -> 重写 -> 资源路径填本文件 raw 链接 -> 开启资源解析器

[rewrite_local]
^https?:\/\/v4\.api\.bishen\.ink\/api\/user-info(\?.*)?$ url script-response-body https://raw.githubusercontent.com/q66737829/Quantumult-X/main/bishen.js
^https?:\/\/v4\.api\.bishen\.ink\/api\/zw\/rights(\?.*)?$ url script-response-body https://raw.githubusercontent.com/q66737829/Quantumult-X/main/bishen.js
^https?:\/\/v4\.api\.bishen\.ink\/api\/bsad\/ reject
[mitm]
hostname = v4.api.bishen.ink

*******************************/
(function () {
  var url = ($request && $request.url) || "";
  var raw = ($response && $response.body) || "";

  function patch(obj) {
    if (!obj || typeof obj !== "object") return obj;

    if (/\/api\/user-info(\.json)?(\?|$)/.test(url)) {
      // isSVipAvailable(user): user.user_role === 2
      // 签名 checkResponseUser 只覆盖 uuid/svip_role/svip_expired_at/sign，不动它们
      obj.user_role = 2;
    }

    if (/\/api\/zw\/rights(\?|$)/.test(url)) {
      // hasVipPack2611State(state): vip_pack_2611_role / vip_pack_2611_expired_at
      obj.vip_pack_2611_role = 9;
      obj.vip_pack_2611_expired_at = 9999999999;
    }

    return obj;
  }

  try {
    var root = JSON.parse(raw);
    if (root && typeof root === "object") {
      patch(root);
      if (root.data && typeof root.data === "object") patch(root.data);
    }
    $done({ body: JSON.stringify(root) });
  } catch (e) {
    $done({ body: raw });
  }
})();
