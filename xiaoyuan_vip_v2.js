/*******************************

脚本功能：小猿AI 3.149.0 — 会员权益解锁 + 视频试看解锁
脚本作者：本地分析生成
使用声明：仅供学习交流
仓库：https://github.com/q66737829/Quantumult-X
安装方式：QX 配置 -> 资源 -> 重写 -> 资源路径填本文件链接 -> 开启资源解析器

[rewrite_local]
^https?:\/\/(?:[a-z0-9-]+\.)*(?:yuanfudao\.(?:com|biz))\/leo-alchemy-account\/[^\/]+\/vip\/user\/info\/v2(?:\?.*)?$ url script-response-body https://fastly.jsdelivr.net/gh/q66737829/Quantumult-X/xiaoyuan_vip_v2.js
^https?:\/\/(?:[a-z0-9-]+\.)*(?:yuanfudao\.(?:com|biz))\/leo-exam\/[^\/]+\/video\/url(?:\?.*)?$ url script-response-body https://fastly.jsdelivr.net/gh/q66737829/Quantumult-X/xiaoyuan_vip_v2.js
^https?:\/\/(?:[a-z0-9-]+\.)*(?:yuanfudao\.(?:com|biz))\/solar-thor\/[^\/]+\/vip\/video-replay-v3(?:\?.*)?$ url script-response-body https://fastly.jsdelivr.net/gh/q66737829/Quantumult-X/xiaoyuan_vip_v2.js
^https?:\/\/(?:[a-z0-9-]+\.)*(?:yuanfudao\.(?:com|biz))\/solar-thor\/[^\/]+\/vip\/question-multi-video\/solar-leo(?:\?.*)?$ url script-response-body https://fastly.jsdelivr.net/gh/q66737829/Quantumult-X/xiaoyuan_vip_v2.js
^https?:\/\/(?:[a-z0-9-]+\.)*(?:yuanfudao\.(?:com|biz))\/leo-exam\/[^\/]+\/video\/keypoint\/.*$ url script-response-body https://fastly.jsdelivr.net/gh/q66737829/Quantumult-X/xiaoyuan_vip_v2.js
^https?:\/\/(?:[a-z0-9-]+\.)*(?:yuanfudao\.(?:com|biz))\/leo-homework\/[^\/]+\/daily-practice\/video\/.*$ url script-response-body https://fastly.jsdelivr.net/gh/q66737829/Quantumult-X/xiaoyuan_vip_v2.js
[mitm]
hostname = xyks.yuanfudao.com, xyks.yuanfudao.biz, xyst.yuanfudao.com, xyst.yuanfudao.biz, xyks-h3.yuanfudao.com, xyst-h3.yuanfudao.com

*******************************/
(function () {
  var url = ($request && $request.url) || "";
  var raw = ($response && $response.body) || "";

  // ===== 常量 =====
  var FAR_END = 4102444800000; // 2100-01-01 毫秒时间戳
  var FAR_SECONDS = 86400;     // 试看时长上限（秒），远大于任意课程视频时长
  var VIDEO_VIP_STATUS = 2;    // RealVideoModel.vipStatus 视为“会员生效”

  // ===== 会员接口模型（Leo 3.149.0 Swift 元数据）=====
  //   VIPUserInfoModel { vipRightInfo, studyGroupRightInfo, svipRightInfo }
  //   VipRightInfo { createTime, endTime, monthly, vipHistory, vipSymbol, rightStatus }
  //   StudyGroupRightInfo / SVipRightInfo { rightStatus, rightEndTime, monthly }
  //   rightStatus: 0 NoRecord / 1 TrialActive / 2 Active / 3 TrialExpired / 4 Expired
  //
  // ===== 视频接口模型 =====
  //   RealVideoModel { vipStatus: Int, url: String?, demoUrl: String?,
  //                    captionUrl: String?, demoCaptionUrl: String?,
  //                    demoDuration: Int?, free: Bool? }
  //   接口：/leo-exam/{device}/video/url
  //         /solar-thor/{device}/vip/video-replay-v3
  //         /solar-thor/{device}/vip/question-multi-video/solar-leo
  //   Web/VGO VO: { demoUrl, playURL, demoDurationInSeconds, url, isVIP, isFree, vipStatus }
  //   KnowledgeVideoInfo / ErrorQuestionVideo: { demoVideoURL, duration, videoSegments, ... }
  //   DailyPractice Video: { coverUrl, duration, free, playDuration, videoToken, title }
  //   Video (题目视频): { demoUrl, free, videoSegments, ... }

  function isPlainObject(o) {
    return o !== null && typeof o === "object" && !Array.isArray(o);
  }

  function toLong(v, fallback) {
    var n = Number(v);
    return isFinite(n) && n > 0 ? n : fallback;
  }

  // ================= 会员权益 =================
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
    "isVIPPrivilege", "vipPrivilege"
  ];

  function patchVipNode(node) {
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) patchVipNode(node[i]);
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
      if (val !== null && typeof val === "object") patchVipNode(val);
    }
    return node;
  }

  // ================= 视频试看 =================
  function isUrlLike(v) {
    return typeof v === "string" && v.length > 0 && v !== "null" && v !== "undefined";
  }

  // 从对象（或其 videoSegments 数组）里找完整播放地址
  function findFullUrl(o) {
    var keys = ["playURL", "playUrl", "play_url", "videoUrl", "videoURL", "video_url", "fullUrl", "sourceUrl", "url"];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (Object.prototype.hasOwnProperty.call(o, k) && isUrlLike(o[k])) return o[k];
    }
    var segs = o.videoSegments;
    if (Array.isArray(segs)) {
      for (var j = 0; j < segs.length; j++) {
        var s = segs[j];
        if (isUrlLike(s)) return s;
        if (isPlainObject(s)) {
          var u = findFullUrl(s);
          if (u) return u;
        }
      }
    }
    return "";
  }

  function patchVideoNode(node) {
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) patchVideoNode(node[i]);
      return node;
    }
    if (!isPlainObject(node)) return node;

    var demoKeys = ["demoUrl", "demoURL", "demoVideoURL", "demoVideoUrl", "videoDemoUrl", "videoDemoURL"];
    var hasDemoKey = false;
    for (var d = 0; d < demoKeys.length; d++) {
      if (Object.prototype.hasOwnProperty.call(node, demoKeys[d])) { hasDemoKey = true; break; }
    }

    var hasVideoFields = hasDemoKey ||
      "demoDuration" in node || "demoDurationInSeconds" in node ||
      "playDuration" in node || "vipStatus" in node || "videoSegments" in node;

    if (hasVideoFields) {
      var fullUrl = findFullUrl(node);

      // 1) 试看地址替换为完整地址
      if (fullUrl) {
        for (var k = 0; k < demoKeys.length; k++) {
          var dk = demoKeys[k];
          if (Object.prototype.hasOwnProperty.call(node, dk)) node[dk] = fullUrl;
        }
        // 字幕同样给完整版
        if ("demoCaptionUrl" in node && isUrlLike(node.captionUrl)) {
          node.demoCaptionUrl = node.captionUrl;
        }
      }

      // 2) 试看时长拉到最大
      if ("demoDuration" in node && typeof node.demoDuration === "number") {
        node.demoDuration = FAR_SECONDS;
      }
      if ("demoDurationInSeconds" in node && typeof node.demoDurationInSeconds === "number") {
        node.demoDurationInSeconds = FAR_SECONDS;
      }
      if ("playDuration" in node) {
        var dur = Number(node.duration);
        node.playDuration = isFinite(dur) && dur > 0 ? dur : FAR_SECONDS;
      }

      // 3) 会员/免费标记
      if ("free" in node && typeof node.free === "boolean") node.free = true;
      if ("isFree" in node && typeof node.isFree === "boolean") node.isFree = true;
      if ("isVIP" in node && typeof node.isVIP === "boolean") node.isVIP = true;
      if ("vipStatus" in node && typeof node.vipStatus === "number") {
        node.vipStatus = VIDEO_VIP_STATUS;
      }
    }

    // 4) 递归处理嵌套结构
    for (var prop in node) {
      if (!Object.prototype.hasOwnProperty.call(node, prop)) continue;
      var val = node[prop];
      if (val !== null && typeof val === "object") patchVideoNode(val);
    }
    return node;
  }

  // ================= 入口 =================
  var isVipInfo = /\/leo-alchemy-account\/[^\/]+\/vip\/user\/info\/v2/.test(url);

  try {
    var root = JSON.parse(raw);
    if (root && typeof root === "object") {
      if (isVipInfo) {
        patchVipNode(root);
        if (root.data && typeof root.data === "object") patchVipNode(root.data);
      } else {
        patchVideoNode(root);
        if (root.data && typeof root.data === "object") patchVideoNode(root.data);
      }
    }
    $done({ body: JSON.stringify(root) });
  } catch (e) {
    $done({ body: raw });
  }
})();
