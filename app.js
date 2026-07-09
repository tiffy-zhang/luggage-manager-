(function () {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));

  let state;
  let imageDraft = "";
  let saveTimer = null;
  let selectedIds = new Set();

  const els = {
    title: $("#projectTitleInput"),
    projectSelect: $("#projectSelect"),
    addItem: $("#addItemBtn"),
    duplicateProject: $("#duplicateProjectBtn"),
    deleteProject: $("#deleteProjectBtn"),
    newProject: $("#newProjectBtn"),
    search: $("#searchInput"),
    categoryFilter: $("#categoryFilter"),
    boxFilter: $("#boxFilter"),
    head: $("#itemsHead"),
    body: $("#itemsBody"),
    summary: $("#summaryStrip"),
    bulkPacked: $("#bulkPackedBtn"),
    bulkPurchased: $("#bulkPurchasedBtn"),
    bulkReceived: $("#bulkReceivedBtn"),
    bulkBox: $("#bulkBoxSelect"),
    bulkScene: $("#bulkSceneSelect"),
    bulkDelete: $("#bulkDeleteBtn"),
    selectionCount: $("#selectionCount"),
    dialog: $("#itemDialog"),
    form: $("#itemForm"),
    itemDialogTitle: $("#itemDialogTitle"),
    imageInput: $("#itemImage"),
    imagePreview: $("#imagePreview"),
    clearImage: $("#clearImageBtn")
  };

  document.addEventListener("DOMContentLoaded", init);

  async function init() {
    state = LuggageStorage.normalizeState(await LuggageStorage.getState());
    bindEvents();
    render();
    await persist();
  }

  function bindEvents() {
    $$(".tab").forEach((tab) => {
      tab.addEventListener("click", () => switchTab(tab.dataset.tab));
    });

    els.title.addEventListener("input", () => {
      currentProject().title = els.title.value.trim() || "未命名项目";
      touch();
      renderProjectSelect();
      scheduleSave();
    });

    els.projectSelect.addEventListener("change", () => {
      state.currentProjectId = els.projectSelect.value;
      render();
      scheduleSave();
    });

    els.newProject.addEventListener("click", () => {
      const title = prompt("新项目标题", "新行李管理项目");
      if (!title) return;
      const project = LuggageStorage.makeDefaultProject(title.trim());
      state.projects.push(project);
      state.currentProjectId = project.id;
      render();
      scheduleSave();
    });

    els.duplicateProject.addEventListener("click", () => {
      const copy = LuggageStorage.clone(currentProject());
      copy.id = LuggageStorage.uid("project");
      copy.title = `${copy.title} 副本`;
      copy.createdAt = new Date().toISOString();
      copy.updatedAt = copy.createdAt;
      copy.items = copy.items.map((item) => ({ ...item, id: LuggageStorage.uid("item") }));
      state.projects.push(copy);
      state.currentProjectId = copy.id;
      render();
      scheduleSave();
    });

    els.deleteProject.addEventListener("click", () => {
      if (state.projects.length <= 1) {
        alert("至少保留一个项目。");
        return;
      }
      if (!confirm(`确认删除「${currentProject().title}」吗？`)) return;
      state.projects = state.projects.filter((project) => project.id !== state.currentProjectId);
      state.currentProjectId = state.projects[0].id;
      render();
      scheduleSave();
    });

    els.addItem.addEventListener("click", addBlankItem);
    els.bulkPacked.addEventListener("click", () => bulkSet("packed", true));
    els.bulkPurchased.addEventListener("click", () => bulkSet("purchased", true));
    els.bulkReceived.addEventListener("click", () => bulkSet("received", true));
    els.bulkBox.addEventListener("change", () => bulkSetFromSelect("box", els.bulkBox));
    els.bulkScene.addEventListener("change", () => bulkSetFromSelect("scene", els.bulkScene));
    els.bulkDelete.addEventListener("click", bulkDelete);
    els.search.addEventListener("input", renderList);
    els.categoryFilter.addEventListener("change", renderList);
    els.boxFilter.addEventListener("change", renderList);

    els.form.addEventListener("submit", (event) => {
      event.preventDefault();
      saveItemFromDialog();
    });
    $("#cancelItemBtn").addEventListener("click", () => els.dialog.close());
    els.imageInput.addEventListener("change", handleImageUpload);
    els.clearImage.addEventListener("click", () => {
      imageDraft = "";
      els.imageInput.value = "";
      els.imagePreview.removeAttribute("src");
    });

    $("#addBoxBtn").addEventListener("click", () => addBox());
    $("#addAllTemplatesBtn").addEventListener("click", () => addAllTemplates());
    $("#exportJsonBtn").addEventListener("click", () => LuggageExport.exportJson(state));
    $("#exportCsvBtn").addEventListener("click", () => LuggageExport.exportCsv(currentProject()));
    $("#importJsonInput").addEventListener("change", importJson);
    $("#addCategoryBtn").addEventListener("click", () => addOption("categories", "#newCategoryInput"));
    $("#addSceneBtn").addEventListener("click", () => addOption("scenes", "#newSceneInput"));
    $("#addSettingsBoxBtn").addEventListener("click", addSettingsBox);
    $("#settingsProjectTitle").addEventListener("input", (event) => {
      currentProject().title = event.target.value.trim() || "未命名项目";
      els.title.value = currentProject().title;
      touch();
      renderProjectSelect();
      scheduleSave();
    });
  }

  function currentProject() {
    return state.projects.find((project) => project.id === state.currentProjectId) || state.projects[0];
  }

  function touch() {
    currentProject().updatedAt = new Date().toISOString();
  }

  async function persist() {
    await LuggageStorage.saveState(state);
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 180);
  }

  function render() {
    renderProjectSelect();
    renderFilters();
    renderList();
    renderBoxes();
    renderScenes();
    renderPurchase();
    renderTemplates();
    renderSettings();
  }

  function renderProjectSelect() {
    const project = currentProject();
    els.title.value = project.title;
    els.projectSelect.innerHTML = state.projects.map((candidate) => (
      `<option value="${escapeHtml(candidate.id)}"${candidate.id === project.id ? " selected" : ""}>${escapeHtml(candidate.title)}</option>`
    )).join("");
  }

  function renderFilters() {
    const project = currentProject();
    fillSelect(els.categoryFilter, ["全部分类", ...project.categories], "全部分类");
    fillSelect(els.boxFilter, ["全部箱子", ...project.boxes.map((box) => box.name)], "全部箱子");
    fillSelect(els.bulkBox, ["批量改箱子/去向", ...project.boxes.map((box) => box.name)], "批量改箱子/去向");
    fillSelect(els.bulkScene, ["批量改使用场景", ...project.scenes], "批量改使用场景");
  }

  function renderList() {
    const project = currentProject();
    const fields = visibleFields(project);
    selectedIds = new Set(Array.from(selectedIds).filter((id) => project.items.some((item) => item.id === id)));
    renderSummary();
    els.head.innerHTML = `<tr>${fields.map((field) => (
      `<th class="resizable" data-key="${field.key}" style="width:${field.width || 120}px">${renderHeader(field)}<span class="resize-handle" data-key="${field.key}"></span></th>`
    )).join("")}</tr>`;
    bindColumnResize();
    bindSelectAll();

    const items = filteredItems();
    if (items.length === 0) {
      els.body.innerHTML = `<tr><td colspan="${fields.length}">${$("#emptyStateTemplate").innerHTML}</td></tr>`;
      updateBulkBar();
      return;
    }

    els.body.innerHTML = items.map((item) => (
      `<tr class="${selectedIds.has(item.id) ? "is-selected" : ""}">${fields.map((field) => `<td class="${field.key === "select" ? "select-cell" : ""}" style="width:${field.width || 120}px">${renderCell(item, field.key)}</td>`).join("")}</tr>`
    )).join("");

    bindInlineControls();
    els.body.querySelectorAll("[data-delete]").forEach((button) => {
      button.addEventListener("click", () => deleteItem(button.dataset.delete));
    });
    els.body.querySelectorAll("[data-edit]").forEach((button) => {
      button.addEventListener("click", () => openItemDialog(button.dataset.edit));
    });
    updateBulkBar();
  }

  function renderHeader(field) {
    if (field.key !== "select") return escapeHtml(field.label);
    const items = filteredItems();
    const allSelected = items.length > 0 && items.every((item) => selectedIds.has(item.id));
    return `<input id="selectAllItems" class="inline-check" type="checkbox" aria-label="全选物品" ${allSelected ? "checked" : ""}>`;
  }

  function visibleFields(project) {
    return project.fields.filter((field) => field.visible || field.locked);
  }

  function filteredItems() {
    const term = els.search.value.trim().toLowerCase();
    const category = els.categoryFilter.value;
    const box = els.boxFilter.value;
    return currentProject().items.filter((item) => {
      const text = [item.name, item.category, item.scene, item.box, item.sourceStatus, item.notes].join(" ").toLowerCase();
      return (!term || text.includes(term))
        && (category === "全部分类" || item.category === category)
        && (box === "全部箱子" || item.box === box);
    });
  }

  function renderCell(item, key) {
    const project = currentProject();
    const textInput = (field, type = "text") => `<input class="inline-control" type="${type}" value="${escapeAttr(item[field] ?? "")}" data-inline="${item.id}" data-field="${field}">`;
    const boolCell = (field) => `<input class="inline-check" type="checkbox" ${item[field] ? "checked" : ""} data-inline="${item.id}" data-field="${field}" aria-label="${escapeAttr(field)}">`;
    const select = (field, values) => `<select class="inline-control" data-inline="${item.id}" data-field="${field}">${values.map((value) => (
      `<option value="${escapeAttr(value)}"${item[field] === value ? " selected" : ""}>${escapeHtml(value)}</option>`
    )).join("")}</select>`;
    if (key === "select") {
      return `<input class="inline-check item-select" type="checkbox" data-select-item="${item.id}" ${selectedIds.has(item.id) ? "checked" : ""} aria-label="选择 ${escapeAttr(item.name || "物品")}">`;
    }
    if (key === "image") {
      return `<label class="image-picker">${item.image ? `<img class="thumb" src="${item.image}" alt="">` : `<span class="thumb placeholder">加图</span>`}<input type="file" accept="image/*" data-image-item="${item.id}"></label>`;
    }
    if (key === "name") return textInput("name");
    if (key === "quantity") return textInput("quantity", "number");
    if (key === "category") return select("category", project.categories);
    if (key === "importance") return select("importance", LuggageDefaults.importance);
    if (key === "scene") return select("scene", project.scenes);
    if (key === "box") return select("box", project.boxes.map((box) => box.name));
    if (key === "sourceStatus") return select("sourceStatus", LuggageDefaults.sourceStatus);
    if (key === "weight") return textInput("weight", "number");
    if (key === "volume") return select("volume", LuggageDefaults.volumeLevels);
    if (key === "purchased") return boolCell("purchased");
    if (key === "received") return boolCell("received");
    if (key === "packed") return boolCell("packed");
    if (key === "notes") return textInput("notes");
    if (key === "actions") {
      return `<div class="row-actions"><button type="button" data-edit="${item.id}">详细</button><button type="button" class="danger" data-delete="${item.id}">删除</button></div>`;
    }
    return escapeHtml(item[key] == null ? "" : item[key]);
  }

  function bindInlineControls() {
    els.body.querySelectorAll("[data-select-item]").forEach((input) => {
      input.addEventListener("change", () => {
        if (input.checked) selectedIds.add(input.dataset.selectItem);
        else selectedIds.delete(input.dataset.selectItem);
        renderList();
      });
    });

    els.body.querySelectorAll("[data-inline]").forEach((control) => {
      const eventName = control.tagName === "INPUT" && control.type !== "checkbox" ? "input" : "change";
      control.addEventListener(eventName, () => {
        updateInlineItem(control);
      });
    });

    els.body.querySelectorAll("[data-image-item]").forEach((input) => {
      input.addEventListener("change", handleInlineImageUpload);
    });
  }

  function bindSelectAll() {
    const checkbox = $("#selectAllItems");
    if (!checkbox) return;
    checkbox.addEventListener("change", () => {
      filteredItems().forEach((item) => {
        if (checkbox.checked) selectedIds.add(item.id);
        else selectedIds.delete(item.id);
      });
      renderList();
    });
  }

  function updateInlineItem(control) {
    const item = currentProject().items.find((candidate) => candidate.id === control.dataset.inline);
    if (!item) return;
    const field = control.dataset.field;
    if (control.type === "checkbox") item[field] = control.checked;
    else if (["quantity", "weight"].includes(field)) item[field] = Number(control.value || 0);
    else item[field] = control.value;
    item.updatedAt = new Date().toISOString();
    touch();
    renderSummary();
    renderBoxes();
    renderScenes();
    renderPurchase();
    scheduleSave();
  }

  function updateBulkBar() {
    const count = selectedIds.size;
    els.selectionCount.textContent = count ? `已选择 ${count} 件` : "未选择";
    [els.bulkPacked, els.bulkPurchased, els.bulkReceived, els.bulkDelete, els.bulkBox, els.bulkScene].forEach((control) => {
      control.disabled = count === 0;
    });
  }

  function renderSummary() {
    const items = currentProject().items;
    const totalWeight = items.reduce((sum, item) => sum + Number(item.weight || 0) * Number(item.quantity || 1), 0);
    const packed = items.filter((item) => item.packed).length;
    const needBuy = items.filter((item) => !item.purchased && ["待购买", "到达后购买"].includes(item.sourceStatus)).length;
    els.summary.innerHTML = [
      summaryItem(items.length, "物品总数"),
      summaryItem(totalWeight.toFixed(2), "估算总重量 kg"),
      summaryItem(packed, "已装箱"),
      summaryItem(needBuy, "待采购")
    ].join("");
  }

  function summaryItem(value, label) {
    return `<div class="summary-item"><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></div>`;
  }

  function bindColumnResize() {
    els.head.querySelectorAll(".resize-handle").forEach((handle) => {
      handle.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        const key = handle.dataset.key;
        const field = currentProject().fields.find((candidate) => candidate.key === key);
        const startX = event.clientX;
        const startWidth = field.width || handle.parentElement.offsetWidth;
        const columnIndex = Array.from(handle.parentElement.parentElement.children).indexOf(handle.parentElement) + 1;
        handle.setPointerCapture(event.pointerId);
        handle.onpointermove = (moveEvent) => {
          field.width = Math.max(64, startWidth + moveEvent.clientX - startX);
          handle.parentElement.style.width = `${field.width}px`;
          els.body.querySelectorAll(`td:nth-child(${columnIndex})`).forEach((cell) => {
            cell.style.width = `${field.width}px`;
          });
        };
        handle.onpointerup = () => {
          handle.onpointermove = null;
          handle.onpointerup = null;
          touch();
          scheduleSave();
        };
      });
    });
  }

  function openItemDialog(id) {
    const project = currentProject();
    const item = id ? project.items.find((candidate) => candidate.id === id) : null;
    fillSelect($("#itemCategory"), project.categories, item?.category);
    fillSelect($("#itemImportance"), LuggageDefaults.importance, item?.importance || "中");
    fillSelect($("#itemScene"), project.scenes, item?.scene || "待定");
    fillSelect($("#itemBox"), project.boxes.map((box) => box.name), item?.box || "待定");
    fillSelect($("#itemSource"), LuggageDefaults.sourceStatus, item?.sourceStatus || "已有");
    fillSelect($("#itemVolume"), LuggageDefaults.volumeLevels, item?.volume || "中");
    $("#itemId").value = item?.id || "";
    $("#itemName").value = item?.name || "";
    $("#itemQuantity").value = item?.quantity || 1;
    $("#itemWeight").value = item?.weight || "";
    $("#itemPurchased").checked = Boolean(item?.purchased);
    $("#itemReceived").checked = Boolean(item?.received);
    $("#itemPacked").checked = Boolean(item?.packed);
    $("#itemNotes").value = item?.notes || "";
    imageDraft = item?.image || "";
    els.imageInput.value = "";
    els.imagePreview.src = imageDraft || "";
    els.itemDialogTitle.textContent = item ? "编辑物品" : "新增物品";
    els.dialog.showModal();
  }

  function saveItemFromDialog() {
    const project = currentProject();
    const id = $("#itemId").value || LuggageStorage.uid("item");
    const item = {
      id,
      image: imageDraft,
      name: $("#itemName").value.trim(),
      quantity: Number($("#itemQuantity").value || 1),
      category: $("#itemCategory").value,
      importance: $("#itemImportance").value,
      scene: $("#itemScene").value,
      box: $("#itemBox").value,
      sourceStatus: $("#itemSource").value,
      weight: Number($("#itemWeight").value || 0),
      volume: $("#itemVolume").value,
      purchased: $("#itemPurchased").checked,
      received: $("#itemReceived").checked,
      packed: $("#itemPacked").checked,
      notes: $("#itemNotes").value.trim(),
      updatedAt: new Date().toISOString()
    };
    const index = project.items.findIndex((candidate) => candidate.id === id);
    if (index >= 0) project.items[index] = { ...project.items[index], ...item };
    else project.items.push({ ...item, createdAt: new Date().toISOString() });
    touch();
    els.dialog.close();
    render();
    scheduleSave();
  }

  function makeBlankItem() {
    return {
      id: LuggageStorage.uid("item"),
      image: "",
      name: "新物品",
      quantity: 1,
      category: currentProject().categories[0] || "其他",
      importance: "中",
      scene: "待定",
      box: currentProject().boxes.find((box) => box.name === "待定")?.name || currentProject().boxes[0]?.name || "待定",
      sourceStatus: "已有",
      weight: 0,
      volume: "中",
      purchased: false,
      received: false,
      packed: false,
      notes: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  function addBlankItem() {
    const item = makeBlankItem();
    currentProject().items.unshift(item);
    selectedIds = new Set([item.id]);
    touch();
    render();
    scheduleSave();
    requestAnimationFrame(() => {
      const input = els.body.querySelector(`[data-inline="${item.id}"][data-field="name"]`);
      if (input) {
        input.focus();
        input.select();
      }
    });
  }

  function deleteItem(id) {
    if (!confirm("确认删除这个物品吗？")) return;
    const project = currentProject();
    project.items = project.items.filter((item) => item.id !== id);
    selectedIds.delete(id);
    touch();
    render();
    scheduleSave();
  }

  function bulkSet(field, value) {
    const ids = new Set(selectedIds);
    currentProject().items.forEach((item) => {
      if (ids.has(item.id)) {
        item[field] = value;
        item.updatedAt = new Date().toISOString();
      }
    });
    touch();
    render();
    scheduleSave();
  }

  function bulkSetFromSelect(field, select) {
    const value = select.value;
    if (!selectedIds.size || value.startsWith("批量改")) return;
    bulkSet(field, value);
  }

  function bulkDelete() {
    const count = selectedIds.size;
    if (!count || !confirm(`确认删除已选择的 ${count} 件物品吗？`)) return;
    const ids = new Set(selectedIds);
    const project = currentProject();
    project.items = project.items.filter((item) => !ids.has(item.id));
    selectedIds.clear();
    touch();
    render();
    scheduleSave();
  }

  function handleInlineImageUpload(event) {
    const file = event.target.files[0];
    const item = currentProject().items.find((candidate) => candidate.id === event.target.dataset.imageItem);
    if (!file || !item) return;
    const reader = new FileReader();
    reader.onload = () => resizeImage(reader.result).then((dataUrl) => {
      item.image = dataUrl;
      item.updatedAt = new Date().toISOString();
      touch();
      renderList();
      scheduleSave();
    });
    reader.readAsDataURL(file);
  }

  function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => resizeImage(reader.result).then((dataUrl) => {
      imageDraft = dataUrl;
      els.imagePreview.src = dataUrl;
    });
    reader.readAsDataURL(file);
  }

  function resizeImage(dataUrl) {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        const size = 520;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        const side = Math.min(image.width, image.height);
        const sx = (image.width - side) / 2;
        const sy = (image.height - side) / 2;
        ctx.drawImage(image, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      image.src = dataUrl;
    });
  }

  function renderBoxes() {
    const project = currentProject();
    $("#boxCards").innerHTML = project.boxes.map((box) => {
      const items = project.items.filter((item) => item.box === box.name);
      const weight = items.reduce((sum, item) => sum + Number(item.weight || 0) * Number(item.quantity || 1), 0);
      const limit = Number(box.weightLimit || 0);
      const over = limit > 0 && weight > limit;
      return `<article class="card">
        <h3>${escapeHtml(box.name)}</h3>
        <p class="metric ${over ? "overweight" : ""}">${weight.toFixed(2)} kg${limit ? ` / ${limit} kg` : ""}${over ? " · 超重" : ""}</p>
        <div class="inline-add">
          <input value="${escapeAttr(box.name)}" data-box-name="${box.id}" aria-label="箱子名称">
          <input type="number" min="0" step="0.1" value="${box.weightLimit || ""}" data-box-limit="${box.id}" placeholder="重量上限kg" aria-label="重量上限">
          <button type="button" class="danger" data-box-delete="${box.id}">删除</button>
        </div>
        <ul class="mini-list">${items.slice(0, 8).map((item) => `<li>${escapeHtml(item.name)} × ${escapeHtml(item.quantity)}</li>`).join("")}</ul>
      </article>`;
    }).join("");
    $("#boxCards").querySelectorAll("[data-box-name]").forEach((input) => input.addEventListener("change", renameBox));
    $("#boxCards").querySelectorAll("[data-box-limit]").forEach((input) => input.addEventListener("change", updateBoxLimit));
    $("#boxCards").querySelectorAll("[data-box-delete]").forEach((button) => button.addEventListener("click", () => deleteBox(button.dataset.boxDelete)));
  }

  function addBox() {
    const name = prompt("箱子/去向名称", "新的箱子");
    if (!name) return;
    currentProject().boxes.push({ id: LuggageStorage.uid("box"), name: name.trim(), weightLimit: 0 });
    touch();
    render();
    scheduleSave();
  }

  function renameBox(event) {
    const project = currentProject();
    const boxId = event.target.dataset.boxName || event.target.dataset.settingsBoxName;
    const box = project.boxes.find((candidate) => candidate.id === boxId);
    const oldName = box.name;
    box.name = event.target.value.trim() || oldName;
    project.items.forEach((item) => {
      if (item.box === oldName) item.box = box.name;
    });
    touch();
    render();
    scheduleSave();
  }

  function updateBoxLimit(event) {
    const boxId = event.target.dataset.boxLimit || event.target.dataset.settingsBoxLimit;
    const box = currentProject().boxes.find((candidate) => candidate.id === boxId);
    box.weightLimit = Number(event.target.value || 0);
    touch();
    renderBoxes();
    scheduleSave();
  }

  function deleteBox(id) {
    const project = currentProject();
    const box = project.boxes.find((candidate) => candidate.id === id);
    if (!box || !confirm(`确认删除「${box.name}」吗？相关物品会改为“待定”。`)) return;
    project.boxes = project.boxes.filter((candidate) => candidate.id !== id);
    project.items.forEach((item) => {
      if (item.box === box.name) item.box = "待定";
    });
    touch();
    render();
    scheduleSave();
  }

  function renderScenes() {
    const project = currentProject();
    $("#sceneCards").innerHTML = project.scenes.map((scene) => {
      const items = project.items.filter((item) => item.scene === scene);
      return groupCard(scene, `${items.length} 件物品`, items);
    }).join("");
  }

  function renderPurchase() {
    const project = currentProject();
    const groups = {
      "待购买": project.items.filter((item) => !item.purchased && ["待购买", "到达后购买"].includes(item.sourceStatus)),
      "已购买待收到": project.items.filter((item) => item.purchased && !item.received),
      "已收到待装箱": project.items.filter((item) => item.received && !item.packed)
    };
    $("#purchaseCards").innerHTML = Object.entries(groups).map(([name, items]) => groupCard(name, `${items.length} 件物品`, items)).join("");
  }

  function groupCard(title, metric, items) {
    return `<article class="card"><h3>${escapeHtml(title)}</h3><p class="metric">${escapeHtml(metric)}</p><ul class="mini-list">${items.map((item) => `<li>${escapeHtml(item.name)} × ${escapeHtml(item.quantity)}</li>`).join("")}</ul></article>`;
  }

  function renderTemplates() {
    $("#templateLibrary").innerHTML = Object.entries(LuggageDefaults.templateItems).map(([category, items]) => (
      `<section class="template-group"><h3>${escapeHtml(category)}</h3><div class="template-items">${items.map((name) => (
        `<div class="template-item"><span>${escapeHtml(name)}</span><button type="button" data-template="${escapeAttr(category)}|${escapeAttr(name)}">加入</button></div>`
      )).join("")}</div></section>`
    )).join("");
    $("#templateLibrary").querySelectorAll("[data-template]").forEach((button) => {
      button.addEventListener("click", () => {
        const [category, name] = button.dataset.template.split("|");
        addTemplateItem(category, name);
      });
    });
  }

  function addTemplateItem(category, name) {
    const project = currentProject();
    project.items.push({
      id: LuggageStorage.uid("item"),
      image: "",
      name,
      quantity: 1,
      category,
      importance: "中",
      scene: "待定",
      box: "待定",
      sourceStatus: "已有",
      weight: 0,
      volume: "中",
      purchased: false,
      received: false,
      packed: false,
      notes: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    touch();
    render();
    scheduleSave();
  }

  function addAllTemplates() {
    Object.entries(LuggageDefaults.templateItems).forEach(([category, items]) => {
      items.forEach((name) => addTemplateItem(category, name));
    });
  }

  function renderSettings() {
    $("#settingsProjectTitle").value = currentProject().title;
    renderOptionManager("categories", "#categoryManager");
    renderOptionManager("scenes", "#sceneManager");
    renderBoxManager();
    $("#fieldManager").innerHTML = currentProject().fields.map((field) => (
      `<label class="check-row"><input type="checkbox" data-field="${field.key}" ${field.visible ? "checked" : ""} ${field.locked ? "disabled" : ""}>${escapeHtml(field.label)}</label>`
    )).join("");
    $("#fieldManager").querySelectorAll("[data-field]").forEach((input) => {
      input.addEventListener("change", () => {
        const field = currentProject().fields.find((candidate) => candidate.key === input.dataset.field);
        field.visible = input.checked;
        touch();
        renderList();
        scheduleSave();
      });
    });
  }

  function renderOptionManager(key, selector) {
    const values = currentProject()[key];
    $(selector).innerHTML = values.map((value, index) => (
      `<div class="manager-row"><input value="${escapeAttr(value)}" data-option-key="${key}" data-option-index="${index}"><button type="button" class="danger" data-remove-key="${key}" data-remove-index="${index}">删除</button></div>`
    )).join("");
    $(selector).querySelectorAll("[data-option-key]").forEach((input) => input.addEventListener("change", updateOption));
    $(selector).querySelectorAll("[data-remove-key]").forEach((button) => button.addEventListener("click", removeOption));
  }

  function addOption(key, inputSelector) {
    const input = $(inputSelector);
    const value = input.value.trim();
    if (!value) return;
    currentProject()[key].push(value);
    input.value = "";
    touch();
    render();
    scheduleSave();
  }

  function updateOption(event) {
    const project = currentProject();
    const key = event.target.dataset.optionKey;
    const index = Number(event.target.dataset.optionIndex);
    const oldValue = project[key][index];
    const newValue = event.target.value.trim() || oldValue;
    project[key][index] = newValue;
    const itemField = key === "categories" ? "category" : "scene";
    project.items.forEach((item) => {
      if (item[itemField] === oldValue) item[itemField] = newValue;
    });
    touch();
    render();
    scheduleSave();
  }

  function removeOption(event) {
    const project = currentProject();
    const key = event.target.dataset.removeKey;
    const index = Number(event.target.dataset.removeIndex);
    const value = project[key][index];
    if (!confirm(`确认删除「${value}」吗？`)) return;
    project[key].splice(index, 1);
    const fallback = key === "categories" ? "其他" : "待定";
    const itemField = key === "categories" ? "category" : "scene";
    project.items.forEach((item) => {
      if (item[itemField] === value) item[itemField] = fallback;
    });
    touch();
    render();
    scheduleSave();
  }

  function renderBoxManager() {
    $("#boxManager").innerHTML = currentProject().boxes.map((box) => (
      `<div class="manager-row">
        <input value="${escapeAttr(box.name)}" data-settings-box-name="${box.id}" aria-label="箱子名称">
        <input type="number" min="0" step="0.1" value="${box.weightLimit || ""}" data-settings-box-limit="${box.id}" placeholder="上限kg" aria-label="重量上限">
        <button type="button" class="danger" data-settings-box-delete="${box.id}">删除</button>
      </div>`
    )).join("");
    $("#boxManager").querySelectorAll("[data-settings-box-name]").forEach((input) => input.addEventListener("change", renameBox));
    $("#boxManager").querySelectorAll("[data-settings-box-limit]").forEach((input) => input.addEventListener("change", updateBoxLimit));
    $("#boxManager").querySelectorAll("[data-settings-box-delete]").forEach((button) => button.addEventListener("click", () => deleteBox(button.dataset.settingsBoxDelete)));
  }

  function addSettingsBox() {
    const input = $("#newBoxInput");
    const name = input.value.trim();
    if (!name) return;
    currentProject().boxes.push({ id: LuggageStorage.uid("box"), name, weightLimit: 0 });
    input.value = "";
    touch();
    render();
    scheduleSave();
  }

  async function importJson(event) {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const imported = await LuggageExport.parseJsonFile(file);
      const normalized = LuggageStorage.normalizeState(imported);
      if (!confirm("导入会替换当前浏览器里的全部行李数据，确认继续吗？")) return;
      state = normalized;
      render();
      await persist();
      alert("导入完成。");
    } catch (error) {
      alert("导入失败，请确认 JSON 文件来自行李管理器备份。");
    } finally {
      event.target.value = "";
    }
  }

  function switchTab(tabId) {
    $$(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === tabId));
    $$(".view").forEach((view) => view.classList.toggle("active-view", view.id === tabId));
    render();
  }

  function fillSelect(select, values, selected) {
    select.innerHTML = values.map((value) => (
      `<option value="${escapeAttr(value)}"${value === selected ? " selected" : ""}>${escapeHtml(value)}</option>`
    )).join("");
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[char]));
  }

  function escapeAttr(value) {
    return escapeHtml(value);
  }
})();
