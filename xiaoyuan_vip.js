/**
 * 小猿AI (com.fenbi.leo) 3.149.0 —— Quantumult X 会员权益重写脚本
 *
 * 仓库文件：
 *   https://github.com/q66737829/Quantumult-X/blob/main/xiaoyuan_vip.js
 * Raw 地址（QX 里填这个）：
 *   https://raw.githubusercontent.com/q66737829/Quantumult-X/main/xiaoyuan_vip.js
 * 备用（GitHub raw 不通时替换用）：
 *   https://cdn.jsdelivr.net/gh/q66737829/Quantumult-X@main/xiaoyuan_vip.js
 *
 * 目标接口：
 *   GET/POST  /leo-alchemy-account/{device}/vip/user/info/v2
 *   例：https://xyks.yuanfudao.com/leo-alchemy-account/iphone/vip/user/info/v2
 *       https://xyks.yuanfudao.com/leo-alchemy-account/api/vip/user/info/v2
 *
 * ============ Quantumult X 配置（复制到 QX 配置文件，或存成 .conf 引用） ============
 *
 * [rewrite_local]
 * ^https?:\/\/(?:[a-z0-9-]+\.)*(?:yuanfudao\.(?:com|biz))\/leo-alchemy-account\/[^\/]+\/vip\/user\/info\/v2(?:\?.*)?$ url script-response-body https://raw.githubusercontent.com/q66737829/Quantumult-X/main/xiaoyuan_vip.js
 *
 * # 可选：以下接口走通用兜底改写（isVIP/isFree 等布尔标记），需要时取消注释
 * # ^https?:\/\/(?:[a-z0-9-]+\.)*(?:yuanfudao\.(?:com|biz))\/leo-alchemy-account\/[^\/]+\/right\/click-read-check(?:\?.*)?$ url script-response-body https://raw.githubusercontent.com/q66737829/Quantumult-X/main/xiaoyuan_vip.js
 * # ^https?:\/\/(?:[a-z0-9-]+\.)*(?:yuanfudao\.(?:com|biz))\/solar-thor\/[^\/]+\/vip\/video-replay-v3(?:\?.*)?$ url script-response-body https://raw.githubusercontent.com/q66737829/Quantumult-X/main/xiaoyuan_vip.js
 * # ^https?:\/\/(?:[a-z0-9-]+\.)*(?:yuanfudao\.(?:com|biz))\/solar-thor\/[^\/]+\/vip\/question-multi-video\/solar-leo(?:\?.*)?$ url script-response-body https://raw.githubusercontent.com/q66737829/Quantumult-X/main/xiaoyuan_vip.js
 *
 * [mitm]
 * hostname = xyks.yuanfudao.com, xyks.yuanfudao.biz, xyst.yuanfudao.com, xyks-h3.yuanfudao.com, xyst-h3.yuanfudao.com, odin-leo.yuanfudao.com
 *
 * ============ QX 操作步骤 ============
 * 1. QX → 配置文件 → 编辑当前配置：把上面 [rewrite_local] 的那一行加到已有 [rewrite_local] 段落下；
 *    把上面 hostname 追加到已有 [mitm] 段落的 hostname 后面（逗号分隔）。
 * 2. QX → 开启「重写」和「MitM」。
 * 3. 设置 → MitM → 生成证书 → 安装证书（Safari 下载描述文件并安装）；
 *    iOS 设置 → 通用 → 关于本机 → 证书信任设置 → 打开 Quantumult X 的完全信任开关。
 * 4. 划掉 QX 后台重开；再完全退出并重开小猿AI，进「我的」/会员页触发接口。
 *
 * ============ 逆向依据 ============
 * 从 Leo 3.149.0 二进制 Swift 元数据 + WebOfflineCache 还原：
 *   VIPUserInfoModel   { vipRightInfo, studyGroupRightInfo, svipRightInfo }
 *   VipRightInfo       { createTime, endTime, monthly, vipHistory, vipSymbol, rightStatus }
 *   StudyGroupRightInfo{ rightStatus, rightEndTime, monthly }
 *   SVipRightInfo      { rightStatus, rightEndTime, monthly }
 *   UserVIPInfo        { createTime, endTime, monthly, vipHistory, vipSymbol }
 *   rightStatus: 0 NoRecord / 1 TrialActive / 2 Active / 3 TrialExpired / 4 Expired
 *   vipSymbol / vipHistory / monthly: Bool
 */

var FAR_END = 4102444800000; // 2100-01-01T00:00:00Z，毫秒时间戳
var NOW = Date.now();

function toLong(v, fallback) {
  var n = Number(v);
  return isFinite(n) && n > 0 ? n : fallback;
}

function isPlainObject(o) {
  return o !== null && typeof o === "object" && !Array.isArray(o);
}

/* 把单个权益对象改成“已开通、长期有效” */
function patchRightObject(o, kind) {
  if (!isPlainObject(o)) return;
  if (kind === "vip" || kind === "userVip") {
    // VipRightInfo / UserVIPInfo
    o.createTime = toLong(o.createTime, NOW);
    o.endTime = FAR_END;
    o.monthly = true;
    o.vipHistory = true;
    o.vipSymbol = true;
    if ("rightStatus" in o || kind === "vip") o.rightStatus = 2;
  } else {
    // StudyGroupRightInfo / SVipRightInfo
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

  // 2) 任意形状像权益的对象：有 rightStatus 且有 rightEndTime/vipSymbol/vipHistory/monthly 之一
  if ("rightStatus" in node && (
      "rightEndTime" in node || "vipSymbol" in node ||
      "vipHistory" in node || "monthly" in node)) {
    node.rightStatus = 2;
    if ("rightEndTime" in node) node.rightEndTime = FAR_END;
    if ("vipHistory" in node) node.vipHistory = true;
    if ("vipSymbol" in node) node.vipSymbol = true;
    if ("monthly" in node) node.monthly = true;
    if ("endTime" in node) node.endTime = FAR_END;
    if ("createTime" in node) node.createTime = toLong(node.createTime, NOW);
  }

  // 3) 通用布尔标记
  for (var j = 0; j < BOOL_FLAGS.length; j++) {
    var f = BOOL_FLAGS[j];
    if (!Object.prototype.hasOwnProperty.call(node, f)) continue;
    var v = node[f];
    if (typeof v === "boolean") node[f] = true;
    else if (typeof v === "number") node[f] = 1;
  }

  // 4) 通用过期时间字段（只在值是数字时改成远期）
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

function main() {
  var body = ($response && typeof $response.body === "string") ? $response.body : "";
  if (!body) {
    $done({});
    return;
  }
  try {
    var data = JSON.parse(body);
    patchNode(data);
    $done({ body: JSON.stringify(data) });
  } catch (e) {
    // 非 JSON（错误页等）原样放回
    $done({ body: body });
  }
}

main();
