(function () {
  const DB_NAME = "luggage-manager-db";
  const DB_VERSION = 1;
  const STORE = "state";
  const STATE_KEY = "app-state";

  function openDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function getState() {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).get(STATE_KEY);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
      tx.oncomplete = () => db.close();
    });
  }

  async function saveState(state) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(state, STATE_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    });
  }

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function makeDefaultProject(title) {
    const defaults = window.LuggageDefaults;
    return {
      id: uid("project"),
      title: title || "新加坡行李管理",
      categories: clone(defaults.categories),
      scenes: clone(defaults.scenes),
      boxes: clone(defaults.boxes),
      fields: clone(defaults.fields),
      items: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  function makeDefaultState() {
    const project = makeDefaultProject();
    return {
      version: 1,
      currentProjectId: project.id,
      projects: [project]
    };
  }

  function normalizeState(state) {
    if (!state || !Array.isArray(state.projects) || state.projects.length === 0) {
      return makeDefaultState();
    }
    const defaults = window.LuggageDefaults;
    state.version = state.version || 1;
    state.projects = state.projects.map((project) => ({
      id: project.id || uid("project"),
      title: project.title || "行李管理",
      categories: Array.isArray(project.categories) ? project.categories : clone(defaults.categories),
      scenes: Array.isArray(project.scenes) ? project.scenes : clone(defaults.scenes),
      boxes: Array.isArray(project.boxes) ? project.boxes : clone(defaults.boxes),
      fields: mergeFields(project.fields),
      items: Array.isArray(project.items) ? project.items : [],
      createdAt: project.createdAt || new Date().toISOString(),
      updatedAt: project.updatedAt || new Date().toISOString()
    }));
    if (!state.projects.some((project) => project.id === state.currentProjectId)) {
      state.currentProjectId = state.projects[0].id;
    }
    return state;
  }

  function mergeFields(fields) {
    const defaults = clone(window.LuggageDefaults.fields);
    if (!Array.isArray(fields)) return defaults;
    return defaults.map((field) => {
      const saved = fields.find((candidate) => candidate.key === field.key);
      return saved ? { ...field, ...saved, locked: field.locked || saved.locked } : field;
    });
  }

  window.LuggageStorage = {
    getState,
    saveState,
    makeDefaultState,
    makeDefaultProject,
    normalizeState,
    uid,
    clone
  };
})();
