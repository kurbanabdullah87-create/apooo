void (async () => {
        const status = document.getElementById("status");
        const metrics = document.getElementById("metrics");
        const records = document.getElementById("records");
        const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 });
        const text = (value) => String(value ?? "").replace(/[<>\u0000-\u001f]/g, " ").trim();
        const getUserId = () => {
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (!key || !/^sb-.+-auth-token$/.test(key)) continue;
            try {
              const saved = JSON.parse(localStorage.getItem(key) || "{}");
              const id = saved.user?.id || saved.currentSession?.user?.id;
              if (/^[0-9a-f]{8}-[0-9a-f-]{28}$/i.test(id || "")) return id;
            } catch { /* Ignore malformed auth state. */ }
          }
          return null;
        };
        const openOfflineDb = () => new Promise((resolve, reject) => {
          const request = indexedDB.open("keyval-store");
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        const readOfflineValue = async (key) => {
          const db = await openOfflineDb();
          if (!db.objectStoreNames.contains("keyval")) { db.close(); return undefined; }
          return new Promise((resolve, reject) => {
            const request = db.transaction("keyval", "readonly").objectStore("keyval").get(key);
            request.onsuccess = () => { resolve(request.result); db.close(); };
            request.onerror = () => { reject(request.error); db.close(); };
          });
        };
        const decodeCache = async (userId, saved) => {
          if (!saved || saved.__sahaVault !== 1) return saved;
          const key = await readOfflineValue(`saha-vault-key:${userId}`);
          if (!key) return undefined;
          const bytes = (value) => Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
          const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(saved.iv) }, key, bytes(saved.data));
          return JSON.parse(new TextDecoder().decode(plaintext));
        };
        const loadRows = async (userId, name) => {
          const prefixes = [`saha_cache_${userId}_read_${name}`, `saha.read.v1:${userId}:${name}`];
          const unique = new Map();
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (!key || !prefixes.some((prefix) => key.startsWith(prefix))) continue;
            try {
              const rows = await decodeCache(userId, JSON.parse(localStorage.getItem(key) || "null"));
              if (!Array.isArray(rows)) continue;
              for (const row of rows) if (row && typeof row === "object") unique.set(text(row.id) || `${key}:${unique.size}`, row);
            } catch { /* Ignore malformed cache entries. */ }
          }
          return [...unique.values()];
        };
        const metric = (label, value) => {
          const box = document.createElement("div"); box.className = "metric";
          const strong = document.createElement("strong"); strong.textContent = value;
          const caption = document.createElement("span"); caption.className = "muted"; caption.textContent = label;
          box.append(strong, caption); metrics.append(box);
        };
        const showPendingCount = async (user) => {
          try {
            const queue = await decodeCache(user, await readOfflineValue(`saha-queue:${user}`));
            metric("Eşitlenmeyi bekleyen", String(Array.isArray(queue) ? queue.length : 0));
          } catch { /* Offline status remains available if IndexedDB is unavailable. */ }
        };
        const userId = getUserId();
        if (!userId) {
          status.textContent = "Bu cihazda açık bir kullanıcı oturumu bulunamadı. Çevrimdışı kayıtları göstermek için önce çevrimiçiyken giriş yap.";
          return;
        }
        void showPendingCount(userId);
        const [customers, transactions, expenses] = await Promise.all([loadRows(userId, "customers"), loadRows(userId, "transactions"), loadRows(userId, "expenses")]);
        metric("Müşteri", String(customers.length));
        metric("Gelir kaydı", String(transactions.length));
        metric("Gider kaydı", String(expenses.length));
        const total = (rows) => rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
        metric("Önbellekteki gelir", money.format(total(transactions)));
        metric("Önbellekteki gider", money.format(total(expenses)));
        const recent = [...transactions.map((row) => ({ ...row, kind: "Gelir" })), ...expenses.map((row) => ({ ...row, kind: "Gider" }))]
          .sort((a, b) => String(b.occurred_on || b.created_at || "").localeCompare(String(a.occurred_on || a.created_at || "")))
          .slice(0, 12);
        records.replaceChildren();
        if (!recent.length) records.textContent = "Henüz çevrimdışı görüntülenebilen finans kaydı yok. Kayıtları internet varken bir kez aç.";
        for (const row of recent) {
          const line = document.createElement("div"); line.className = "row";
          const label = document.createElement("span"); label.textContent = `${text(row.kind)} · ${text(row.title || row.description || row.customer_name || row.category) || "Kayıt"}`;
          const value = document.createElement("span"); value.className = "amount"; value.textContent = money.format(Number(row.amount) || 0);
          line.append(label, value); records.append(line);
        }
        status.textContent = "Son eşitlenen kayıtlar cihazdan gösteriliyor. Çevrimdışı değişiklikler, uygulama çevrimiçiyken açıldığında eşitlenir.";
        document.getElementById("open-app").addEventListener("click", () => {
          if (navigator.onLine) location.href = "/auth";
          else status.textContent = "Uygulama oturumunu açmak için internet bağlantısı gerekir. Bu sayfadaki kayıtlar çevrimdışı görüntülenebilir.";
        });
      })();
