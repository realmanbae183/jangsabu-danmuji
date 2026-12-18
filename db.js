/**
 * JangsabuDB - 3중 영구 기록 보호 엔진
 * 1) IndexedDB (기기 대용량 영구 저장소)
 * 2) LocalStorage (즉시 동기화 백업 + 자동 상호 복구)
 * 3) Firebase Realtime Database REST API (전 기기 실시간 공유 클라우드)
 *    - PUT /records/{id}.json (고유 ID 방식: 동시 접속자 충돌/덮어쓰기 0%)
 *    - 오프라인/통신 장애 시 pendingSync 큐에 보관 후 자동 재전송
 */
(function () {
  const LS_RECORDS_KEY = "jangsabu_danmuji_records_v2";
  const LS_CUSTOM_DB_KEY = "jangsabu_custom_firebase_url";
  const LS_NICKNAME_KEY = "jangsabu_last_nickname";
  const IDB_NAME = "JangsabuDanmujiVault";
  const IDB_VERSION = 1;
  const STORE_RECORDS = "records";

  let idbPromise = null;

  function openIDB() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise((resolve) => {
      if (!("indexedDB" in window)) {
        resolve(null);
        return;
      }
      try {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_RECORDS)) {
            db.createObjectStore(STORE_RECORDS, { keyPath: "id" });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (err) {
        resolve(null);
      }
    });
    return idbPromise;
  }

  function getDbUrl() {
    const custom = (localStorage.getItem(LS_CUSTOM_DB_KEY) || "").trim();
    const configured = ((window.APP_CONFIG && window.APP_CONFIG.FIREBASE_DB_URL) || "").trim();
    const raw = custom || configured;
    return raw.replace(/\/+$/, "");
  }

  function setCustomDbUrl(url) {
    const cleaned = (url || "").trim().replace(/\/+$/, "");
    if (!cleaned) {
      localStorage.removeItem(LS_CUSTOM_DB_KEY);
    } else {
      localStorage.setItem(LS_CUSTOM_DB_KEY, cleaned);
    }
    return getDbUrl();
  }

  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return "rec_" + window.crypto.randomUUID().replace(/-/g, "");
    }
    return "rec_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
  }

  function getDeviceId() {
    let did = localStorage.getItem("jangsabu_device_id");
    if (!did) {
      did = "dev_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      localStorage.setItem("jangsabu_device_id", did);
    }
    return did;
  }

  function readLS() {
    try {
      const raw = localStorage.getItem(LS_RECORDS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeLS(records) {
    try {
      localStorage.setItem(LS_RECORDS_KEY, JSON.stringify(records));
    } catch (e) {
      console.warn("LocalStorage write warning:", e);
    }
  }

  async function readIDB() {
    const db = await openIDB();
    if (!db) return [];
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_RECORDS, "readonly");
        const store = tx.objectStore(STORE_RECORDS);
        const req = store.getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      } catch (e) {
        resolve([]);
      }
    });
  }

  async function putIDB(record) {
    const db = await openIDB();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_RECORDS, "readwrite");
        tx.objectStore(STORE_RECORDS).put(record);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  async function putManyIDB(records) {
    const db = await openIDB();
    if (!db || !records.length) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_RECORDS, "readwrite");
        const store = tx.objectStore(STORE_RECORDS);
        records.forEach((r) => store.put(r));
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  function mergeRecords(listA, listB) {
    const map = new Map();
    const add = (r) => {
      if (!r || !r.id || typeof r.timeMs !== "number" || r.timeMs <= 0) return;
      const existing = map.get(r.id);
      if (!existing) {
        map.set(r.id, { ...r });
      } else {
        // Keep newer updatedAt or synced=true or finalized nickname
        const newer = (r.updatedAt || r.createdAt || 0) >= (existing.updatedAt || existing.createdAt || 0);
        map.set(r.id, {
          ...existing,
          ...(newer ? r : {}),
          synced: Boolean(existing.synced || r.synced),
          isMine: Boolean(existing.isMine || r.isMine)
        });
      }
    };
    listA.forEach(add);
    listB.forEach(add);
    return Array.from(map.values()).sort((a, b) => a.timeMs - b.timeMs || (a.createdAt || 0) - (b.createdAt || 0));
  }

  async function getLocalRecords() {
    const ls = readLS();
    const idb = await readIDB();
    const merged = mergeRecords(ls, idb);
    // Auto-heal both storages if either was missing records
    if (merged.length !== ls.length) writeLS(merged);
    if (merged.length !== idb.length) await putManyIDB(merged);
    return merged;
  }

  async function pushOneToCloud(record) {
    const baseUrl = getDbUrl();
    if (!baseUrl) return false;
    try {
      const payload = {
        id: record.id,
        nickname: record.nickname,
        timeMs: record.timeMs,
        cps: record.cps,
        title: record.title,
        deviceId: record.deviceId || getDeviceId(),
        createdAt: record.createdAt,
        updatedAt: record.updatedAt || record.createdAt
      };
      const res = await fetch(`${baseUrl}/records/${encodeURIComponent(record.id)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      return res.ok;
    } catch (e) {
      return false;
    }
  }

  async function fetchCloudRecords() {
    const baseUrl = getDbUrl();
    if (!baseUrl) return { ok: false, records: [], reason: "NO_URL" };
    try {
      const res = await fetch(`${baseUrl}/records.json`, { cache: "no-store" });
      if (!res.ok) return { ok: false, records: [], reason: `HTTP_${res.status}` };
      const data = await res.json();
      if (!data || typeof data !== "object") return { ok: true, records: [] };
      const myDevId = getDeviceId();
      const list = Object.keys(data)
        .map((k) => {
          const item = data[k];
          if (!item || typeof item.timeMs !== "number") return null;
          return {
            ...item,
            id: item.id || k,
            synced: true,
            isMine: item.deviceId === myDevId
          };
        })
        .filter(Boolean);
      return { ok: true, records: list };
    } catch (e) {
      return { ok: false, records: [], reason: "NETWORK_ERROR" };
    }
  }

  async function saveRecord(recordInput) {
    const now = Date.now();
    const rec = {
      id: recordInput.id || generateId(),
      nickname: (recordInput.nickname || "익명의 우석이").trim().slice(0, 14) || "익명의 우석이",
      timeMs: Math.round(recordInput.timeMs),
      cps: Number(recordInput.cps || 0),
      title: recordInput.title || "통단무지 도전자",
      deviceId: getDeviceId(),
      isMine: true,
      synced: false,
      createdAt: recordInput.createdAt || now,
      updatedAt: now
    };

    // 1. Save immediately to LocalStorage + IndexedDB (never lost!)
    const current = await getLocalRecords();
    const merged = mergeRecords(current, [rec]);
    writeLS(merged);
    await putIDB(rec);

    // 2. Try pushing to cloud immediately
    if (getDbUrl()) {
      const ok = await pushOneToCloud(rec);
      if (ok) {
        rec.synced = true;
        const refreshed = mergeRecords(await getLocalRecords(), [rec]);
        writeLS(refreshed);
        await putIDB(rec);
      }
    }
    return rec;
  }

  async function syncAll() {
    const local = await getLocalRecords();
    const baseUrl = getDbUrl();
    if (!baseUrl) {
      return { cloudConnected: false, records: local, syncedCount: 0, pendingCount: local.filter((r) => !r.synced).length };
    }

    // 1. Push any unsynced local records (never drop!)
    let syncedCount = 0;
    const unsynced = local.filter((r) => !r.synced && r.isMine);
    for (const rec of unsynced) {
      const ok = await pushOneToCloud(rec);
      if (ok) {
        rec.synced = true;
        syncedCount++;
        await putIDB(rec);
      }
    }

    // 2. Pull cloud records and merge cleanly
    const cloud = await fetchCloudRecords();
    if (!cloud.ok) {
      writeLS(local);
      return {
        cloudConnected: false,
        error: cloud.reason,
        records: local,
        syncedCount,
        pendingCount: local.filter((r) => !r.synced && r.isMine).length
      };
    }

    const merged = mergeRecords(local, cloud.records);
    writeLS(merged);
    await putManyIDB(merged);

    return {
      cloudConnected: true,
      records: merged,
      syncedCount,
      pendingCount: merged.filter((r) => !r.synced && r.isMine).length
    };
  }

  async function testConnection(url) {
    const cleaned = (url || "").trim().replace(/\/+$/, "");
    if (!cleaned || !/^https:\/\/.+/.test(cleaned)) {
      return { ok: false, message: "https:// 로 시작하는 Firebase 주소를 입력해 주세요." };
    }
    try {
      const res = await fetch(`${cleaned}/records.json?shallow=true`, { cache: "no-store" });
      if (res.ok) {
        return { ok: true, message: "연결 성공! 이제 모든 친구들의 기록이 영구 저장됩니다." };
      }
      if (res.status === 401 || res.status === 403) {
        return { ok: false, message: "Firebase 규칙에서 .read / .write 권한을 true로 허용해 주세요." };
      }
      return { ok: false, message: `서버 응답 오류 (HTTP ${res.status})` };
    } catch (e) {
      return { ok: false, message: "네트워크 오류: 주소를 다시 확인해 주세요." };
    }
  }

  async function exportBackupJson() {
    const records = await getLocalRecords();
    const payload = {
      app: "jangsabu-danmuji",
      exportedAt: new Date().toISOString(),
      count: records.length,
      records
    };
    return JSON.stringify(payload, null, 2);
  }

  async function importBackupJson(jsonText) {
    const parsed = JSON.parse(jsonText);
    const list = Array.isArray(parsed) ? parsed : parsed.records;
    if (!Array.isArray(list)) throw new Error("올바른 백업 파일 형식이 아닙니다.");
    const current = await getLocalRecords();
    const merged = mergeRecords(current, list);
    writeLS(merged);
    await putManyIDB(merged);
    return merged.length;
  }

  function getLastNickname() {
    return localStorage.getItem(LS_NICKNAME_KEY) || "";
  }

  function setLastNickname(name) {
    if (name && name.trim()) {
      localStorage.setItem(LS_NICKNAME_KEY, name.trim().slice(0, 14));
    }
  }

  // Auto-sync whenever internet reconnects
  window.addEventListener("online", () => {
    syncAll().catch(() => {});
  });

  window.JangsabuDB = {
    getDbUrl,
    setCustomDbUrl,
    getDeviceId,
    getLocalRecords,
    saveRecord,
    syncAll,
    testConnection,
    exportBackupJson,
    importBackupJson,
    getLastNickname,
    setLastNickname
  };
})();
