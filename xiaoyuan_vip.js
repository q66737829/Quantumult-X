/*******************************

脚本功能：小猿AI 3.149.0 — 会员权益解锁
脚本作者：本地分析生成
使用声明：仅供学习交流
仓库：https://github.com/q66737829/Quantumult-X
安装方式：QX 配置 -> 资源 -> 重写 -> 资源路径填本文件链接 -> 开启资源解析器

[rewrite_local]
^https?:\/\/(?:[a-z0-9-]+\.)*(?:yuanfudao\.(?:com|biz))\/leo-alchemy-account\/[^\/]+\/vip\/user\/info\/v2(?:\?.*)?$ url script-response-body https://fastly.jsdelivr.net/gh/q66737829/Quantumult-X@main/xiaoyuan_vip.js
[mitm]
hostname = xyks.yuanfudao.com, xyks.yuanfudao.biz, xyst.yuanfudao.com, xyks-h3.yuanfudao.com, xyst-h3.yuanfudao.com, odin-leo.yuanfudao.com

*******************************/
(function () {
  var url = ($request && $request.url) || "";
  var raw = ($response && $response.body) || "";

  // 目标接口：/leo-alchemy-account/{device}/vip/user/info/v2
  // 模型（Leo 3.149.0 Swift 元数据）：
  //   VIPUserInfoModel { vipRightInfo, studyGroupRightInfo, svipRightInfo }
  //   VipRightInfo { createTime, endTime, monthly, vipHistory, vipSymbol, rightStatus }
  //   StudyGroupRightInfo / SVipRightInfo { rightStatus, rightEndTime, monthly }
  //   rightStatus: 0 NoRecord / 1 TrialActive / 2 Active / 3 TrialExpired / 4 Expired
  var FAR_END = 4102444800000; // 2100-01-01 毫秒时间戳

  function toLong(v, fallback) {
    var n = Number(v);
    return isFinite(n) && n > 0 ? n : fallback;
  }

  function isPlainObject(o) {
    return o !== null && typeof o === "object" && !Array.isArray(o);
  }

  function patchRightObject(o, kind) {
    if (!isPlainObject(o)) return;
    if (kind === "vip" || kind === "userVip") {
      o.createTime = toLong(o.createTime, Date.now());
      o.endTime = FAR_END;
      o.monthly = true;
      o.vipHistory = true;
      o.vipSymbol = true;
      if ("rightStatus" in o || kind === "vip") o.rightStatus = 2;
    } else {
      o.rightStatus = 2;
      o.rightEndTime = FAR_END;
      o.monthly = true;
    }
  }

  var RIGHT_KEYS = {
    vipRightInfo: "vip",
    vipRightInfoVO: "vip",
    svipRightInfo: "svip",
    svipRightInfoVO: "svip",
    studyGroupRightInfo: "svip",
    userVIPInfo: "userVip"
  };

  var BOOL_FLAGS = [
    "isVIP", "isVip", "is_vip",
    "isSVIP", "isSvip", "is_svip",
    "hasVip", "hasVIP", "hasSVIP", "hasSvip",
    "hasVipOrSvip", "hasAnyMembership", "hasMembership",
    "isMember", "isVipUser", "isVIPUser",
    "vipHistory", "vipSymbol",
    "isAnnualVip", "isAnnualVIP",
    "isDayDayUpVIP", "isDayDayUpVip",
    "isVIPPrivilege", "vipPrivilege",
    "isFree", "is_free"
  ];

  function patchNode(node) {
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) patchNode(node[i]);
      return node;
    }
    if (!isPlainObject(node)) return node;

    // 1) 已知权益字段名（原生与 Web 两套命名都覆盖）
    for (var key in RIGHT_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(RIGHT_KEYS, key)) continue;
      var child = node[key];
      if (isPlainObject(child)) patchRightObject(child, RIGHT_KEYS[key]);
    }

    // 2) 任意形状像权益的对象
    if ("rightStatus" in node && (
        "rightEndTime" in node || "vipSymbol" in node ||
        "vipHistory" in node || "monthly" in node)) {
      node.rightStatus = 2;
      if ("rightEndTime" in node) node.rightEndTime = FAR_END;
      if ("vipHistory" in node) node.vipHistory = true;
      if ("vipSymbol" in node) node.vipSymbol = true;
      if ("monthly" in node) node.monthly = true;
      if ("endTime" in node) node.endTime = FAR_END;
      if ("createTime" in node) node.createTime = toLong(node.createTime, Date.now());
    }

    // 3) 通用布尔标记
    for (var j = 0; j < BOOL_FLAGS.length; j++) {
      var f = BOOL_FLAGS[j];
      if (!Object.prototype.hasOwnProperty.call(node, f)) continue;
      var v = node[f];
      if (typeof v === "boolean") node[f] = true;
      else if (typeof v === "number") node[f] = 1;
    }

    // 4) 通用过期时间字段
    var expireKeys = ["vipExpireTime", "vipEndTime", "vipExpiredTime", "rightExpireTime"];
    for (var k = 0; k < expireKeys.length; k++) {
      var ek = expireKeys[k];
      if (Object.prototype.hasOwnProperty.call(node, ek) && typeof node[ek] === "number") {
        node[ek] = FAR_END;
      }
    }

    // 5) 递归
    for (var prop in node) {
      if (!Object.prototype.hasOwnProperty.call(node, prop)) continue;
      var val = node[prop];
      if (val !== null && typeof val === "object") patchNode(val);
    }
    return node;
  }

  try {
    var root = JSON.parse(raw);
    if (root && typeof root === "object") {
      patchNode(root);
      if (root.data && typeof root.data === "object") patchNode(root.data);
    }
    $done({ body: JSON.stringify(root) });
  } catch (e) {
    $done({ body: raw });
  }
})();
