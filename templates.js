window.LuggageDefaults = {
  categories: ["证件材料", "衣物", "日用", "化妆护肤", "电子产品", "药品", "学习用品", "厨房用品", "收纳用品", "其他"],
  scenes: ["短途出行", "长期搬家", "随身携带", "托运", "到达后购买", "开学报到", "待定"],
  boxes: [
    { id: "box-20", name: "20寸行李箱", weightLimit: 0 },
    { id: "box-24", name: "24寸行李箱", weightLimit: 23 },
    { id: "box-28", name: "28寸行李箱", weightLimit: 23 },
    { id: "box-backpack", name: "随身背包", weightLimit: 0 },
    { id: "box-singapore", name: "新加坡直购", weightLimit: 0 },
    { id: "box-pending", name: "待定", weightLimit: 0 }
  ],
  importance: ["高", "中", "低"],
  sourceStatus: ["已有", "待购买", "已下单", "快递中", "到达后购买", "不需要"],
  volumeLevels: ["小", "中", "大", "超大"],
  fields: [
    { key: "select", label: "选择", width: 64, visible: true, locked: true },
    { key: "image", label: "图片", width: 82, visible: true },
    { key: "name", label: "物品名称", width: 180, visible: true },
    { key: "quantity", label: "数量", width: 76, visible: true },
    { key: "category", label: "分类", width: 130, visible: true },
    { key: "importance", label: "重要等级", width: 104, visible: true },
    { key: "scene", label: "使用场景", width: 130, visible: true },
    { key: "box", label: "箱子/去向", width: 140, visible: true },
    { key: "sourceStatus", label: "来源状态", width: 120, visible: true },
    { key: "weight", label: "重量kg", width: 90, visible: true },
    { key: "volume", label: "体积等级", width: 100, visible: true },
    { key: "purchased", label: "已购买", width: 92, visible: true },
    { key: "received", label: "已收到", width: 92, visible: true },
    { key: "packed", label: "已装箱", width: 92, visible: true },
    { key: "notes", label: "备注", width: 220, visible: true },
    { key: "actions", label: "操作", width: 126, visible: true, locked: true }
  ],
  templateItems: {
    "证件材料": ["护照", "身份证", "签证材料", "录取通知书", "证件照", "银行卡", "保险文件"],
    "衣物": ["内衣袜子", "睡衣", "外套", "正装", "运动鞋", "拖鞋", "围巾"],
    "日用": ["牙刷牙膏", "毛巾", "洗发水", "雨伞", "水杯", "眼镜", "指甲剪"],
    "化妆护肤": ["洁面", "防晒", "面霜", "化妆棉", "卸妆用品", "润唇膏"],
    "电子产品": ["手机充电器", "电脑充电器", "转换插头", "移动电源", "耳机", "硬盘", "数据线"],
    "药品": ["常用感冒药", "肠胃药", "创可贴", "过敏药", "体温计", "个人处方药"],
    "学习用品": ["笔记本", "签字笔", "文件夹", "计算器", "教材", "便利贴"],
    "厨房用品": ["筷子勺子", "保鲜袋", "便携饭盒", "削皮刀", "调味料"],
    "收纳用品": ["压缩袋", "分装瓶", "收纳袋", "行李牌", "密封袋"],
    "其他": ["备用现金", "礼物", "钥匙", "小锁", "针线包"]
  }
};
