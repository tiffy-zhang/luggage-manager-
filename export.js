(function () {
  function download(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function exportJson(state) {
    const date = new Date().toISOString().slice(0, 10);
    download(`luggage-manager-backup-${date}.json`, JSON.stringify(state, null, 2), "application/json;charset=utf-8");
  }

  function parseJsonFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          resolve(JSON.parse(reader.result));
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }

  function csvCell(value) {
    const text = value == null ? "" : String(value);
    return `"${text.replace(/"/g, '""')}"`;
  }

  function exportCsv(project) {
    const headers = [
      "物品名称", "数量", "分类", "重要等级", "使用场景", "箱子/去向", "来源状态",
      "重量kg", "体积等级", "已购买", "已收到", "已装箱", "备注"
    ];
    const rows = project.items.map((item) => [
      item.name,
      item.quantity,
      item.category,
      item.importance,
      item.scene,
      item.box,
      item.sourceStatus,
      item.weight,
      item.volume,
      item.purchased ? "是" : "否",
      item.received ? "是" : "否",
      item.packed ? "是" : "否",
      item.notes
    ]);
    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
    const safeTitle = (project.title || "luggage").replace(/[\\/:*?"<>|]/g, "_");
    download(`${safeTitle}.csv`, `\ufeff${csv}`, "text/csv;charset=utf-8");
  }

  window.LuggageExport = {
    exportJson,
    parseJsonFile,
    exportCsv
  };
})();
