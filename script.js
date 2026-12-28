  (async () => {
    const firebaseAppSdk = await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js");
    const firebaseAuthSdk = await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js");
    const firebaseFirestoreSdk = await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js");
    const { initializeApp } = firebaseAppSdk;
    const {
      getAuth,
      GoogleAuthProvider,
      onAuthStateChanged,
      signInWithPopup,
      signOut
    } = firebaseAuthSdk;
    const {
      getFirestore,
      doc,
      getDoc,
      setDoc,
      serverTimestamp
    } = firebaseFirestoreSdk;
const firebaseConfig = {
      apiKey: "AIzaSyDNzxThSYXwECwwvPxJCtdnzirUaLLSuSE",
      authDomain: "wordpulse-app.firebaseapp.com",
      projectId: "wordpulse-app",
      storageBucket: "wordpulse-app.firebasestorage.app",
      messagingSenderId: "946378413332",
      appId: "1:946378413332:web:2133021b9fe0f795498881"
    };

    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const firestore = getFirestore(app);
    const provider = new GoogleAuthProvider();
    let currentUser = null;
    let uploadTimer = null;

    function setCloudUi(user) {
      document.getElementById("headerSignInButton").hidden = Boolean(user);
      document.getElementById("accountMenu").hidden = !user;
      document.getElementById("cloudUploadButton").disabled = !user;
      document.getElementById("cloudDownloadButton").disabled = !user;
      if (!user) {
        closeAccountMenu();
        return;
      }

      const displayName = user.displayName || user.email || "Google 帳戶";
      const avatarImage = document.getElementById("accountAvatarImage");
      document.getElementById("accountDisplayName").textContent = displayName;
      avatarImage.hidden = !user.photoURL;
      avatarImage.src = user.photoURL || "";
      document.getElementById("accountAvatarFallback").hidden = Boolean(user.photoURL);
    }

    function setCloudStatus(message) {
      document.getElementById("cloudSyncStatus").textContent = message;
    }

    function getWordsDocument(user) {
      return doc(firestore, "users", user.uid, "wordpulse", "vocabulary");
    }

    async function uploadWords(wordsToUpload) {
      if (!currentUser) return false;
      try {
        await setDoc(getWordsDocument(currentUser), {
          words: wordsToUpload,
          updatedAt: serverTimestamp()
        });
        setCloudStatus("雲端詞庫已上傳至最新版本。");
        return true;
      } catch (error) {
        console.error("雲端上傳失敗", error);
        setCloudStatus("雲端上傳失敗，請稍後再試。");
        return false;
      }
    }

    async function downloadWords() {
      if (!currentUser) return false;
      try {
        const snapshot = await getDoc(getWordsDocument(currentUser));
        if (!snapshot.exists()) {
          setCloudStatus("雲端目前沒有詞庫資料。");
          return false;
        }
        const downloadedWords = snapshot.data().words;
        if (!Array.isArray(downloadedWords)) {
          setCloudStatus("雲端詞庫格式不正確。");
          return false;
        }
        if (typeof window.setWordPulseWords === "function") {
          window.setWordPulseWords(downloadedWords);
        }
        setCloudStatus("已載入雲端詞庫。");
        return true;
      } catch (error) {
        console.error("雲端下載失敗", error);
        setCloudStatus("雲端下載失敗，請稍後再試。");
        return false;
      }
    }

    window.signInWithGoogle = async function () {
      try {
        setCloudStatus("正在開啟 Google 登入...");
        await signInWithPopup(auth, provider);
      } catch (error) {
        console.error("Google 登入失敗", error);
        setCloudStatus(error.code === "auth/popup-blocked"
          ? "瀏覽器封鎖了登入視窗，請允許彈出視窗後再試。"
          : "Google 登入失敗，請稍後再試。");
      }
    };

    window.signOutFromGoogle = async function () {
      try {
        await signOut(auth);
        setCloudStatus("已登出，雲端同步已停止。");
      } catch (error) {
        console.error("登出失敗", error);
        setCloudStatus("登出失敗，請稍後再試。");
      }
    };

    function closeAccountMenu() {
      const menu = document.getElementById("accountMenuPanel");
      const trigger = document.getElementById("accountMenuTrigger");
      menu.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      const accountMenu = document.getElementById("accountMenu");
      if (menu.parentElement !== accountMenu) {
        accountMenu.appendChild(menu);
      }
    }

    window.toggleAccountMenu = function () {
      const menu = document.getElementById("accountMenuPanel");
      const trigger = document.getElementById("accountMenuTrigger");
      const isOpening = menu.hidden;

      if (isOpening) {
        document.body.appendChild(menu);
        const triggerRect = trigger.getBoundingClientRect();
        const menuWidth = Math.min(192, window.innerWidth - 32);
        const left = Math.max(16, Math.min(triggerRect.right - menuWidth, window.innerWidth - menuWidth - 16));
        const belowTop = triggerRect.bottom + 10;
        const menuHeight = 106;
        const top = belowTop + menuHeight <= window.innerHeight - 16
          ? belowTop
          : Math.max(16, triggerRect.top - menuHeight - 10);

        menu.style.left = `${left}px`;
        menu.style.top = `${top}px`;
      }

      menu.hidden = !isOpening;
      trigger.setAttribute("aria-expanded", String(isOpening));
    };

    window.openCloudSettingsFromMenu = function () {
      closeAccountMenu();
      window.openSettings();
      window.showSettingsSection("dataManagementSettings");
    };

    document.addEventListener("click", (event) => {
      const accountMenu = document.getElementById("accountMenu");
      const menu = document.getElementById("accountMenuPanel");
      if (!accountMenu.contains(event.target) && !menu.contains(event.target)) {
        closeAccountMenu();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeAccountMenu();
    });

    window.uploadWordsToCloud = async function () {
      if (!currentUser) return;
      setCloudStatus("正在上傳詞庫...");
      await uploadWords(typeof window.getWordPulseWords === "function"
        ? window.getWordPulseWords()
        : []);
    };

    window.downloadWordsFromCloud = async function () {
      if (!currentUser) return;
      setCloudStatus("正在下載雲端詞庫...");
      await downloadWords();
    };

    window.syncWordsToCloud = function (wordsToUpload) {
      if (!currentUser) return;
      clearTimeout(uploadTimer);
      uploadTimer = setTimeout(() => uploadWords(wordsToUpload), 700);
    };

    onAuthStateChanged(auth, async (user) => {
      currentUser = user;
      setCloudUi(user);
      if (!user) return;

      setCloudStatus("正在讀取雲端詞庫...");
      const snapshot = await getDoc(getWordsDocument(user)).catch((error) => {
        console.error("讀取雲端詞庫失敗", error);
        setCloudStatus("雲端同步暫時無法使用。");
        return null;
      });
      if (!snapshot) return;

      if (snapshot.exists()) {
        const cloudWords = snapshot.data().words;
        if (Array.isArray(cloudWords)) {
          if (typeof window.setWordPulseWords === "function") {
            window.setWordPulseWords(cloudWords);
          }
          setCloudStatus("雲端詞庫已載入並與此裝置同步。");
          return;
        }
      }

      await uploadWords(typeof window.getWordPulseWords === "function"
        ? window.getWordPulseWords()
        : []);
    });
  })();

/* --------------------------------------------------------------------------
       1. State Management & LocalStorage (No Default Mock Data)
       -------------------------------------------------------------------------- */
    const STORAGE_KEY = "wordpulse_user_words_v1";
    const THEME_STORAGE_KEY = "wordpulse_theme_v1";
    const GENERAL_SETTINGS_STORAGE_KEY = "wordpulse_general_settings_v1";
    const defaultGeneralSettings = {
      autoPronounce: false,
      pronunciationRate: 1
    };
    let generalSettings = { ...defaultGeneralSettings };
    const systemThemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
    let words = [];
    let currentFilter = "全部";
    let searchQuery = "";
    const appDialogBackdrop = document.getElementById("appDialogBackdrop");
    const appDialogQueue = [];
    let activeAppDialog = null;

    function showAppDialog(message, options = {}) {
      return new Promise(resolve => {
        appDialogQueue.push({ message, options, resolve });
        showNextAppDialog();
      });
    }

    function showNextAppDialog() {
      if (activeAppDialog || appDialogQueue.length === 0) return;

      activeAppDialog = appDialogQueue.shift();
      const { message, options } = activeAppDialog;
      const isConfirm = options.confirm === true;
      const variant = options.variant || (isConfirm ? "confirm" : "info");
      const icons = {
        info: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" fill="none" stroke="currentColor" stroke-width="3"/><path d="M24 21v11m0-18h.02" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg>',
        confirm: '<svg viewBox="0 0 48 48"><path d="M24 7 43 40H5L24 7Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M24 18v10m0 6h.02" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg>',
        success: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" fill="none" stroke="currentColor" stroke-width="3"/><path d="m15 24 6 6 12-13" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        error: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" fill="none" stroke="currentColor" stroke-width="3"/><path d="m18 18 12 12m0-12L18 30" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg>'
      };

      document.getElementById("appDialogWindow").dataset.variant = variant;
      document.getElementById("appDialogWindow").setAttribute("role", isConfirm ? "alertdialog" : "dialog");
      document.getElementById("appDialogIcon").innerHTML = icons[variant] || icons.info;
      document.getElementById("appDialogTitle").textContent = options.title || (isConfirm ? "請確認操作" : "WordPulse 提示");
      document.getElementById("appDialogMessage").textContent = message;

      const cancelButton = document.getElementById("appDialogCancel");
      cancelButton.hidden = !isConfirm;
      cancelButton.textContent = options.cancelText || "取消";
      document.getElementById("appDialogAccept").textContent =
        options.confirmText || (isConfirm ? "確認" : "知道了");

      document.body.classList.add("dialog-open");
      appDialogBackdrop.classList.add("show");
      requestAnimationFrame(() => (isConfirm ? cancelButton : document.getElementById("appDialogAccept")).focus());
    }

    function closeAppDialog(confirmed) {
      if (!activeAppDialog) return;

      const { options, resolve } = activeAppDialog;
      activeAppDialog = null;
      appDialogBackdrop.classList.remove("show");
      document.body.classList.remove("dialog-open");
      resolve(options.confirm === true ? confirmed : true);
      setTimeout(showNextAppDialog, 180);
    }

    appDialogBackdrop.addEventListener("click", event => {
      if (event.target === appDialogBackdrop) closeAppDialog(false);
    });

    window.addEventListener("keydown", event => {
      if (!activeAppDialog) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeAppDialog(false);
      }
    });

    function loadWords() {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        try {
          words = JSON.parse(stored);
          if (!Array.isArray(words)) words = [];
        } catch (e) {
          console.error("無法解析單字資料", e);
          words = [];
        }
      } else {
        // 沒有預設資料，以空白詞庫開始
        words = [];
      }
      updateStats();
    }

    function saveWordsToStorage() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(words));
      updateStats();
      if (typeof window.syncWordsToCloud === "function") {
        window.syncWordsToCloud(words);
      }
    }

    window.getWordPulseWords = function () {
      return [...words];
    };

    window.setWordPulseWords = function (newWords) {
      if (!Array.isArray(newWords)) return false;
      words = newWords;
      saveWordsToStorage();
      renderWordList();
      return true;
    };

    /* --------------------------------------------------------------------------
       2. PWA Service Worker Registration
       -------------------------------------------------------------------------- */
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
          .then((reg) => console.log('WordPulse PWA Service Worker 已就緒:', reg.scope))
          .catch((err) => console.warn('PWA Service Worker 註冊失敗 (若以 file:// 協議開啟屬正常):', err));
      });
    }

    /* --------------------------------------------------------------------------
       3. Google Pronunciation Audio
       -------------------------------------------------------------------------- */
    const pronunciationAudio = new Audio();
    let pronunciationErrorShown = false;
    let activePronunciationRequestId = 0;
    let activeGooglePronunciationEndpointIndex = -1;
    let pronunciationAudioErrorHandler = null;

    function reportPronunciationError(message) {
      if (pronunciationErrorShown) return;
      pronunciationErrorShown = true;
      showAppDialog(message, { variant: "error", title: "語音播放失敗" });
    }

    function playGooglePronunciationEndpoint(urls, endpointIndex, requestId) {
      if (requestId !== activePronunciationRequestId ||
          endpointIndex <= activeGooglePronunciationEndpointIndex) return;

      activeGooglePronunciationEndpointIndex = endpointIndex;
      pronunciationAudio.src = urls[endpointIndex];
      pronunciationAudio.play().catch(() => {
        if (requestId !== activePronunciationRequestId ||
            endpointIndex !== activeGooglePronunciationEndpointIndex) return;

        if (endpointIndex + 1 < urls.length) {
          playGooglePronunciationEndpoint(urls, endpointIndex + 1, requestId);
          return;
        }
        reportPronunciationError("Google 語音無法播放，請確認網路連線、裝置音量及瀏覽器播放權限。");
      });
    }

    function speakText(text) {
      if (!text) {
        return;
      }
      pronunciationErrorShown = false;
      const requestId = ++activePronunciationRequestId;
      activeGooglePronunciationEndpointIndex = -1;
      if (pronunciationAudioErrorHandler) {
        pronunciationAudio.removeEventListener("error", pronunciationAudioErrorHandler);
      }
      pronunciationAudioErrorHandler = () => {
        if (requestId !== activePronunciationRequestId) return;
        if (activeGooglePronunciationEndpointIndex + 1 < googlePronunciationUrls.length) {
          playGooglePronunciationEndpoint(
            googlePronunciationUrls,
            activeGooglePronunciationEndpointIndex + 1,
            requestId
          );
          return;
        }
        reportPronunciationError("Google 語音服務目前無法提供這個發音，請確認網路連線後再試。");
      };
      pronunciationAudio.addEventListener("error", pronunciationAudioErrorHandler);
      pronunciationAudio.pause();
      pronunciationAudio.currentTime = 0;
      const googleSpeed = Math.min(1.5, Math.max(0.5, generalSettings.pronunciationRate));
      const query = `ie=UTF-8&tl=en&ttsspeed=${encodeURIComponent(googleSpeed)}&q=${encodeURIComponent(text)}`;
      const googlePronunciationUrls = [
        `https://translate.googleapis.com/translate_tts?client=gtx&${query}`,
        `https://translate.google.com/translate_tts?client=tw-ob&${query}`
      ];
      playGooglePronunciationEndpoint(googlePronunciationUrls, 0, requestId);
    }

    /* --------------------------------------------------------------------------
       4. Render UI & Filtering
       -------------------------------------------------------------------------- */
    function iconMarkup(name, className = "icon") {
      return `<svg class="${className}" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
    }

    function renderWordList() {
      updateStats();
      const listEl = document.getElementById("wordList");

      if (words.length === 0) {
        listEl.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon"><svg class="icon" aria-hidden="true"><use href="#icon-sparkles"></use></svg></div>
            <h3>目前尚未新增任何單字</h3>
            <p>點擊上方「新增單字」建立英文單字卡，或前往「設定 → 資料管理」匯入單字清單。</p>
            <button class="btn btn-primary" onclick="openAddModal()"><svg class="icon" aria-hidden="true"><use href="#icon-plus"></use></svg> 立即新增第一個單字</button>
          </div>
        `;
        return;
      }

      const filtered = words.filter(item => {
        const matchesFilter = (currentFilter === "全部" || item.status === currentFilter);
        if (!matchesFilter) return false;
        if (!searchQuery) return true;

        const q = searchQuery.toLowerCase();
        return (
          item.word.toLowerCase().includes(q) ||
          item.meaning.toLowerCase().includes(q) ||
          (item.exampleEn && item.exampleEn.toLowerCase().includes(q)) ||
          (item.note && item.note.toLowerCase().includes(q))
        );
      });

      if (filtered.length === 0) {
        listEl.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon"><svg class="icon" aria-hidden="true"><use href="#icon-search"></use></svg></div>
            <h3>查無符合條件的單字</h3>
            <p>試著調整搜尋關鍵字或切換狀態篩選標籤。</p>
            <button class="btn btn-secondary" onclick="clearSearchAndFilter()">重設篩選條件</button>
          </div>
        `;
        return;
      }

      listEl.innerHTML = "";
      filtered.forEach(item => {
        const card = document.createElement("div");
        card.className = `word-card ${item.status}`;
        card.innerHTML = `
          <div>
            <div class="card-header">
              <div class="word-title-area">
                <span class="word-text">${escapeHtml(item.word)}</span>
                ${item.phonetic ? `<span class="word-phonetic">${escapeHtml(item.phonetic)}</span>` : ""}
              </div>
              <button class="speech-btn" onclick="speakText('${escapeQuotes(item.word)}')" title="發音"><svg class="icon" aria-hidden="true"><use href="#icon-volume"></use></svg></button>
            </div>

            <div class="card-meta">
              <span class="badge-type">${escapeHtml(item.type || "n.")}</span>
              <span class="badge-status ${item.status}" onclick="cycleWordStatus('${item.id}')" title="點擊切換狀態">
                ${getStatusIcon(item.status)} ${item.status}
              </span>
            </div>

            <div class="card-meaning">${escapeHtml(item.meaning)}</div>

            ${item.exampleEn ? `
              <div class="card-example">
                <div class="example-en">${escapeHtml(item.exampleEn)}</div>
                ${item.exampleZh ? `<div class="example-zh">${escapeHtml(item.exampleZh)}</div>` : ""}
              </div>
            ` : ""}

            ${item.note ? `
              <div class="card-note"><svg class="icon" aria-hidden="true"><use href="#icon-lightbulb"></use></svg> ${escapeHtml(item.note)}</div>
            ` : ""}
          </div>

          <div class="card-footer">
            <div class="card-status-actions">
              <button class="status-quick-btn is-new" onclick="setWordStatus('${item.id}', '陌生')">陌生</button>
              <button class="status-quick-btn is-learning" onclick="setWordStatus('${item.id}', '學習中')">學習中</button>
              <button class="status-quick-btn is-mastered" onclick="setWordStatus('${item.id}', '熟記')">熟記</button>
            </div>

            <div class="card-ops">
              <button onclick="openEditModal('${item.id}')" title="編輯" aria-label="編輯"><svg class="icon" aria-hidden="true"><use href="#icon-edit"></use></svg></button>
              <button class="del-btn" onclick="deleteWord('${item.id}')" title="刪除" aria-label="刪除"><svg class="icon" aria-hidden="true"><use href="#icon-trash"></use></svg></button>
            </div>
          </div>
        `;
        listEl.appendChild(card);
      });
    }

    function clearSearchAndFilter() {
      searchQuery = "";
      document.getElementById("searchInput").value = "";
      setFilter("全部");
    }

    function getStatusIcon(status) {
      if (status === "熟記") return '<svg class="icon status-icon" aria-hidden="true"><use href="#icon-check-circle"></use></svg>';
      if (status === "學習中") return '<svg class="icon status-icon" aria-hidden="true"><use href="#icon-circle"></use></svg>';
      return '<svg class="icon status-icon" aria-hidden="true"><use href="#icon-triangle"></use></svg>';
    }

    function updateStats() {
      const total = words.length;
      const mastered = words.filter(w => w.status === "熟記").length;
      const learning = words.filter(w => w.status === "學習中").length;
      const newCount = words.filter(w => w.status === "陌生").length;

      document.getElementById("statTotal").textContent = total;
      document.getElementById("statMastered").textContent = mastered;
      document.getElementById("statLearning").textContent = learning;
      document.getElementById("statNew").textContent = newCount;

      document.getElementById("countAll").textContent = total;
      document.getElementById("countLearning").textContent = learning;
      document.getElementById("countNew").textContent = newCount;
      document.getElementById("countMastered").textContent = mastered;

      const rate = total === 0 ? 0 : Math.round((mastered / total) * 100);
      document.getElementById("masteryRateText").textContent = `${rate}%`;
      document.getElementById("masteryBar").style.width = `${rate}%`;
    }

    function setFilter(filter) {
      currentFilter = filter;
      document.querySelectorAll("#filterTabs .filter-btn").forEach(btn => {
        btn.classList.toggle("active", btn.textContent.includes(filter));
      });
      renderWordList();
    }

    function handleSearch() {
      searchQuery = document.getElementById("searchInput").value.trim();
      renderWordList();
    }

    /* --------------------------------------------------------------------------
       5. Word CRUD Actions
       -------------------------------------------------------------------------- */
    function setWordStatus(id, newStatus) {
      const target = words.find(w => w.id === id);
      if (target) {
        target.status = newStatus;
        saveWordsToStorage();
        renderWordList();
      }
    }

    function cycleWordStatus(id) {
      const target = words.find(w => w.id === id);
      if (!target) return;
      if (target.status === "陌生") target.status = "學習中";
      else if (target.status === "學習中") target.status = "熟記";
      else target.status = "陌生";
      saveWordsToStorage();
      renderWordList();
    }

    function openAddModal() {
      document.getElementById("modalTitle").textContent = "新增英文單字";
      document.getElementById("editWordId").value = "";
      document.getElementById("wordInput").value = "";
      document.getElementById("typeInput").value = "n.";
      document.getElementById("statusInput").value = "學習中";
      document.getElementById("meaningInput").value = "";
      document.getElementById("exampleEnInput").value = "";
      document.getElementById("exampleZhInput").value = "";
      document.getElementById("phoneticInput").value = "";
      document.getElementById("noteInput").value = "";
      document.getElementById("wordModal").classList.add("show");
      document.getElementById("wordInput").focus();
    }

    function openEditModal(id) {
      const word = words.find(w => w.id === id);
      if (!word) return;

      document.getElementById("modalTitle").textContent = "編輯單字內容";
      document.getElementById("editWordId").value = word.id;
      document.getElementById("wordInput").value = word.word;
      document.getElementById("typeInput").value = word.type || "n.";
      document.getElementById("statusInput").value = word.status || "學習中";
      document.getElementById("meaningInput").value = word.meaning || "";
      document.getElementById("exampleEnInput").value = word.exampleEn || "";
      document.getElementById("exampleZhInput").value = word.exampleZh || "";
      document.getElementById("phoneticInput").value = word.phonetic || "";
      document.getElementById("noteInput").value = word.note || "";
      document.getElementById("wordModal").classList.add("show");
    }

    function closeWordModal() {
      document.getElementById("wordModal").classList.remove("show");
    }

    function saveWord() {
      const id = document.getElementById("editWordId").value;
      const word = document.getElementById("wordInput").value.trim();
      const type = document.getElementById("typeInput").value;
      const status = document.getElementById("statusInput").value;
      const meaning = document.getElementById("meaningInput").value.trim();
      const exampleEn = document.getElementById("exampleEnInput").value.trim();
      const exampleZh = document.getElementById("exampleZhInput").value.trim();
      const phonetic = document.getElementById("phoneticInput").value.trim();
      const note = document.getElementById("noteInput").value.trim();

      if (!word || !meaning) {
        showAppDialog("請至少填寫「英文單字」與「中文釋義」！", { variant: "error", title: "資料尚未填寫完整" });
        return;
      }

      if (id) {
        // Edit existing
        const idx = words.findIndex(w => w.id === id);
        if (idx !== -1) {
          words[idx] = { ...words[idx], word, type, status, meaning, exampleEn, exampleZh, phonetic, note };
        }
      } else {
        // Create new
        const newWord = {
          id: "w_" + Date.now(),
          word,
          type,
          status,
          meaning,
          exampleEn,
          exampleZh,
          phonetic,
          note
        };
        words.unshift(newWord);
      }

      saveWordsToStorage();
      renderWordList();
      closeWordModal();
    }

    async function deleteWord(id) {
      const target = words.find(w => w.id === id);
      if (!target) return;
      if (await showAppDialog(`確定要刪除「${target.word}」嗎？`, {
        confirm: true,
        variant: "confirm",
        title: "刪除單字",
        confirmText: "刪除"
      })) {
        words = words.filter(w => w.id !== id);
        saveWordsToStorage();
        renderWordList();
      }
    }

    /* --------------------------------------------------------------------------
       6. Review Mode - Choice & Setup
       -------------------------------------------------------------------------- */
    let reviewDeck = [];
    let reviewIndex = 0;
    let reviewMode = ""; // '卡牌'、'拼字' or '學習'
    let reviewResults = { correct: 0, wrong: 0, total: 0 };
    let reviewStatusUpdates = new Map();

    function openReviewChoiceModal() {
      if (words.length === 0) {
        showAppDialog("目前詞庫中尚無任何單字，請先點擊「新增單字」建立您的學習卡！");
        return;
      }
      document.getElementById("reviewChoiceModal").classList.add("show");
    }

    function closeReviewChoiceModal() {
      document.getElementById("reviewChoiceModal").classList.remove("show");
    }

    async function startReview(mode) {
      closeReviewChoiceModal();
      reviewMode = mode;
      document.body.classList.add("review-open");

      const unmasteredOnly = document.getElementById("reviewFilterUnmastered").checked;
      if (unmasteredOnly) {
        reviewDeck = words.filter(w => w.status !== "熟記");
        if (reviewDeck.length === 0) {
          await showAppDialog("太棒了！目前所有單字皆已熟記！系統將自動抽取全部單字進行溫故知新。", {
            variant: "success",
            title: "複習提醒"
          });
          reviewDeck = [...words];
        }
      } else {
        reviewDeck = [...words];
      }

      if (reviewDeck.length === 0) {
        await showAppDialog("詞庫中尚無任何單字，請先新增單字後再開始複習！");
        return;
      }

      reviewDeck = shuffleArray(reviewDeck);
      reviewIndex = 0;
      reviewResults = { correct: 0, wrong: 0, total: reviewDeck.length };
      reviewStatusUpdates = new Map();

      if (mode === "卡牌") {
        initFlashcardMode();
      } else if (mode === "學習") {
        initLearningMode();
      } else {
        await initSpellingMode();
      }
    }

    function exitReview() {
      document.body.classList.remove("review-open");
      document.getElementById("flashcardOverlay").classList.remove("show");
      document.getElementById("spellingOverlay").classList.remove("show");
      document.getElementById("learningOverlay").classList.remove("show");
      window.removeEventListener("keydown", handleReviewKeydown);
      window.removeEventListener("keydown", handleLearningKeydown);
      renderWordList();
    }

    /* --------------------------------------------------------------------------
       7. Learning Mode: Phonics Syllable Division
       -------------------------------------------------------------------------- */
    let currentLearningWord = null;
    let learningLookupRequestId = 0;
    const phoneticLookupCache = new Map();

    function divideSyllables(word) {
      const cleanWord = String(word || "").replace(/[^a-z]/gi, "").toLowerCase();
      const vowelIndices = [];
      const vowelPositions = [];

      for (let index = 0; index < cleanWord.length; index++) {
        if ("aeiou".includes(cleanWord[index])) {
          vowelIndices.push(index);
          vowelPositions.push({ index: index + 1, letter: cleanWord[index] });
        }
      }

      const boundaries = new Set();
      const ruleDetails = [];

      for (let index = 0; index < vowelIndices.length - 1; index++) {
        const firstVowelIndex = vowelIndices[index];
        const secondVowelIndex = vowelIndices[index + 1];
        const consonantsBetween = secondVowelIndex - firstVowelIndex - 1;

        if (consonantsBetween === 1) {
          const boundary = firstVowelIndex + 1;
          boundaries.add(boundary);
          ruleDetails.push(`V/C（單輔音）：第 ${boundary} / ${boundary + 1} 個字母間切分（母音 ${cleanWord[firstVowelIndex]}）`);
        } else if (consonantsBetween >= 2) {
          const boundary = firstVowelIndex + 2;
          boundaries.add(boundary);
          ruleDetails.push(`VC/CV（雙輔音）：第 ${boundary} / ${boundary + 1} 個字母間切分（母音 ${cleanWord[firstVowelIndex]} / ${cleanWord[secondVowelIndex]}）`);
        }
      }

      const syllables = [];
      let cursor = 0;
      [...boundaries].sort((a, b) => a - b).forEach(boundary => {
        syllables.push(cleanWord.slice(cursor, boundary));
        cursor = boundary;
      });
      syllables.push(cleanWord.slice(cursor));

      return {
        cleanWord,
        syllables: syllables.filter(Boolean),
        vowelPositions,
        ruleDetails
      };
    }

    function renderLearningVowels(word, vowelPositions) {
      const chars = Array.from(String(word || "").replace(/[^a-z]/gi, ""));
      let position = 0;
      return chars.map(char => {
        position++;
        const vowelPosition = vowelPositions.find(item => item.index === position);
        if (!vowelPosition) return escapeHtml(char);
        return `<span class="learning-vowel" title="母音位置 ${position}">${escapeHtml(char)}</span>`;
      }).join("");
    }

    async function lookupWordPhonetic(word) {
      const lookupWord = String(word || "").trim().toLowerCase();
      if (phoneticLookupCache.has(lookupWord)) {
        return phoneticLookupCache.get(lookupWord);
      }

      const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(lookupWord)}`);
      if (!response.ok) {
        throw new Error(`音標查詢失敗（HTTP ${response.status}）`);
      }

      const entries = await response.json();
      const entry = Array.isArray(entries) ? entries[0] : null;
      const phonetic = entry?.phonetic ||
        entry?.phonetics?.find(item => item && item.text)?.text;
      if (!phonetic) {
        throw new Error("查無音標");
      }

      phoneticLookupCache.set(lookupWord, phonetic);
      return phonetic;
    }

    async function loadLearningPhonetic(word) {
      const requestId = ++learningLookupRequestId;
      const phoneticEl = document.getElementById("learningPhonetic");
      phoneticEl.title = "";
      if (word.phonetic) {
        phoneticEl.textContent = word.phonetic;
        return;
      }

      phoneticEl.textContent = "音標查詢中...";
      try {
        const phonetic = await lookupWordPhonetic(word.word);
        if (requestId !== learningLookupRequestId) return;
        phoneticEl.textContent = phonetic;
      } catch (error) {
        if (requestId !== learningLookupRequestId) return;
        phoneticEl.textContent = "查無音標";
        phoneticEl.title = error.message;
      }
    }

    function initLearningMode() {
      document.getElementById("learningOverlay").classList.add("show");
      window.addEventListener("keydown", handleLearningKeydown);
      showLearningWord(reviewIndex);
    }

    function showLearningWord(index) {
      if (index >= reviewDeck.length) {
        finishLearning();
        return;
      }

      currentLearningWord = reviewDeck[index];
      const analysis = divideSyllables(currentLearningWord.word);
      document.getElementById("learningProgress").textContent = `學習 ${index + 1} / ${reviewDeck.length}`;
      document.getElementById("learningWord").textContent = currentLearningWord.word;
      document.getElementById("learningVowelMarks").innerHTML =
        `母音位置：${analysis.vowelPositions.map(item => `${item.index}（${item.letter}）`).join("、") || "無"}<br>` +
        `<span class="learning-marked-word">${renderLearningVowels(currentLearningWord.word, analysis.vowelPositions)}</span>`;
      document.getElementById("learningSyllables").textContent = analysis.syllables.join(" · ");
      document.getElementById("learningMeaning").textContent = currentLearningWord.meaning;
      document.getElementById("learningType").textContent = currentLearningWord.type || "n.";
      document.getElementById("learningRuleDetails").innerHTML =
        analysis.ruleDetails.length > 0
          ? analysis.ruleDetails.map(rule => `<div>${escapeHtml(rule)}</div>`).join("")
          : "<div>此單字沒有可套用 V/C 或 VC/CV 的相鄰母音切分。</div>";
      document.getElementById("learningPreviousButton").disabled = index === 0;
      document.getElementById("learningNextButton").textContent =
        index === reviewDeck.length - 1 ? "完成學習" : "下一個";
      loadLearningPhonetic(currentLearningWord);
    }

    function previousLearningWord() {
      if (reviewIndex <= 0) return;
      reviewIndex--;
      showLearningWord(reviewIndex);
    }

    function nextLearningWord() {
      reviewIndex++;
      showLearningWord(reviewIndex);
    }

    async function finishLearning() {
      exitReview();
      await showAppDialog("本次 Phonics 音節學習已完成！", {
        variant: "success",
        title: "學習完成"
      });
    }

    function handleLearningKeydown(e) {
      if (!document.getElementById("learningOverlay").classList.contains("show")) return;
      if (e.key === "ArrowRight" || e.key === "Enter") {
        e.preventDefault();
        nextLearningWord();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        previousLearningWord();
      } else if (e.key === "Escape") {
        exitReview();
      }
    }

    /* --------------------------------------------------------------------------
       8. Review Mode A: 3D Flashcard
       -------------------------------------------------------------------------- */
    let currentReviewWord = null;
    let isCardFlipped = false;

    function initFlashcardMode() {
      document.getElementById("flashcardOverlay").classList.add("show");
      window.addEventListener("keydown", handleReviewKeydown);
      showFlashcard(reviewIndex);
    }

    function showFlashcard(index) {
      if (index >= reviewDeck.length) {
        finishReview();
        return;
      }

      currentReviewWord = reviewDeck[index];
      document.getElementById("flashcardInner").classList.remove("is-flipped");
      isCardFlipped = false;

      document.getElementById("flashcardProgress").textContent = `卡片 ${index + 1} / ${reviewDeck.length}`;
      document.getElementById("fcFrontType").textContent = currentReviewWord.type || "n.";
      document.getElementById("fcFrontWord").textContent = currentReviewWord.word;

      document.getElementById("fcBackType").textContent = currentReviewWord.type || "n.";
      document.getElementById("fcBackMeaning").textContent = currentReviewWord.meaning;

      const exEl = document.getElementById("fcBackExample");
      if (currentReviewWord.exampleEn) {
        exEl.style.display = "block";
        document.getElementById("fcBackExEn").textContent = currentReviewWord.exampleEn;
        document.getElementById("fcBackExZh").textContent = currentReviewWord.exampleZh || "";
      } else {
        exEl.style.display = "none";
      }

      if (generalSettings.autoPronounce) {
        speakText(currentReviewWord.word);
      }
    }

    function flipCurrentCard() {
      isCardFlipped = !isCardFlipped;
      document.getElementById("flashcardInner").classList.toggle("is-flipped", isCardFlipped);
    }

    function rateFlashcard(status) {
      if (!currentReviewWord) return;
      reviewStatusUpdates.set(currentReviewWord.id, status);

      if (status === "熟記") {
        reviewResults.correct++;
      } else {
        reviewResults.wrong++;
      }

      reviewIndex++;
      showFlashcard(reviewIndex);
    }

    function handleReviewKeydown(e) {
      if (document.getElementById("flashcardOverlay").classList.contains("show")) {
        if (e.code === "Space") {
          e.preventDefault();
          flipCurrentCard();
        } else if (e.key === "1" || e.key === "ArrowLeft") {
          e.preventDefault();
          rateFlashcard("陌生");
        } else if (e.key === "2" || e.key === "ArrowRight") {
          e.preventDefault();
          rateFlashcard("熟記");
        } else if (e.key === "Escape") {
          exitReview();
        }
      }
    }

    /* --------------------------------------------------------------------------
       9. Review Mode B: Spelling Challenge
       -------------------------------------------------------------------------- */
    let currentSpellingWord = null;
    let revealedHintsCount = 0;

    async function initSpellingMode() {
      await showAppDialog("請勿使用「華碩智慧輸入法」來進行測驗，避免自動帶出文字", {
        title: "拼字測驗提醒"
      });
      document.getElementById("spellingOverlay").classList.add("show");
      showSpellingQuestion(reviewIndex);
    }

    function showSpellingQuestion(index) {
      if (index >= reviewDeck.length) {
        finishReview();
        return;
      }

      currentSpellingWord = reviewDeck[index];
      revealedHintsCount = 0;

      document.getElementById("spellingProgress").textContent = `題目 ${index + 1} / ${reviewDeck.length} · 答對: ${reviewResults.correct}`;
      document.getElementById("spellingType").textContent = currentSpellingWord.type || "n.";
      document.getElementById("spellingMeaning").textContent = currentSpellingWord.meaning;
      document.getElementById("spellingHint").textContent = "";

      const input = document.getElementById("spellingInput");
      input.value = "";
      input.className = "spelling-input";
      setTimeout(() => input.focus(), 100);
    }

    function handleSpellingKey(e) {
      if (e.key === "Enter") {
        e.preventDefault();
        submitSpellingAnswer();
      }
    }

    function submitSpellingAnswer() {
      const input = document.getElementById("spellingInput");
      const answer = input.value.trim().toLowerCase();
      const target = currentSpellingWord.word.trim().toLowerCase();

      if (!answer) return;

      if (answer === target) {
        input.classList.remove("wrong");
        input.classList.add("correct");
        reviewStatusUpdates.set(currentSpellingWord.id, "熟記");

        reviewResults.correct++;

        setTimeout(() => {
          reviewIndex++;
          showSpellingQuestion(reviewIndex);
        }, 800);
      } else {
        input.classList.remove("correct");
        input.classList.add("wrong");
        reviewStatusUpdates.set(currentSpellingWord.id, "陌生");

        reviewResults.wrong++;
        showSpellingHint();
      }
    }

    function showSpellingHint() {
      const target = currentSpellingWord.word;
      revealedHintsCount = Math.min(revealedHintsCount + 1, target.length);
      let hintStr = "";
      for (let i = 0; i < target.length; i++) {
        if (i < revealedHintsCount) {
          hintStr += target[i] + " ";
        } else {
          hintStr += "_ ";
        }
      }
      document.getElementById("spellingHint").textContent = `線索: ${hintStr.trim()}`;
    }

    function revealSpellingAnswer() {
      const input = document.getElementById("spellingInput");
      input.value = currentSpellingWord.word;
      document.getElementById("spellingHint").textContent = `正確答案: ${currentSpellingWord.word}`;
      speakText(currentSpellingWord.word);
    }

    /* --------------------------------------------------------------------------
       10. Review Finish & Summary
       -------------------------------------------------------------------------- */
    async function finishReview() {
      exitReview();
      if (reviewStatusUpdates.size > 0 && await showAppDialog("是否將本次複習的熟記／需加強結果更新到單字庫？", {
        confirm: true,
        variant: "confirm",
        title: "更新單字熟練度",
        confirmText: "更新詞庫"
      })) {
        reviewStatusUpdates.forEach((status, id) => {
          const original = words.find(w => w.id === id);
          if (original) original.status = status;
        });
        saveWordsToStorage();
      }

      const total = reviewResults.total;
      const rate = total === 0 ? 0 : Math.round((reviewResults.correct / total) * 100);

      document.getElementById("summaryScore").textContent = `${rate}%`;
      document.getElementById("sumCorrectCount").textContent = reviewResults.correct;
      document.getElementById("sumWrongCount").textContent = reviewResults.wrong;
      document.getElementById("sumTotalCount").textContent = total;

      const subTitle = document.getElementById("summarySubTitle");
      if (rate >= 90) subTitle.innerHTML = `太神了！幾乎完全掌握所有複習單字！${iconMarkup("star", "icon summary-icon")}`;
      else if (rate >= 60) subTitle.innerHTML = `表現不錯！已熟記大部分單字，繼續保持！${iconMarkup("bolt", "icon summary-icon")}`;
      else subTitle.innerHTML = `多複習幾次，很快就能完全掌握囉！${iconMarkup("sprout", "icon summary-icon")}`;

      document.getElementById("summaryModal").classList.add("show");
    }

    function closeSummaryModal() {
      document.getElementById("summaryModal").classList.remove("show");
      renderWordList();
    }

    /* --------------------------------------------------------------------------
       11. Backup, Restore & Clear
       -------------------------------------------------------------------------- */
    function openSettings() {
      document.getElementById("settingsModal").classList.add("show");
      showSettingsSection("generalSettings");
    }

    function closeSettings() {
      document.getElementById("settingsModal").classList.remove("show");
    }

    function showSettingsSection(sectionId) {
      document.querySelectorAll(".settings-content").forEach(section => {
        section.hidden = section.id !== sectionId;
      });
      document.querySelectorAll(".settings-nav-item").forEach(button => {
        const isActive = button.dataset.settingsTarget === sectionId;
        button.classList.toggle("active", isActive);
        if (isActive) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
      });
    }

    function applyThemeMode(mode) {
      const isDark = mode === "dark" || (mode === "system" && systemThemeQuery.matches);
      document.documentElement.dataset.theme = isDark ? "dark" : "light";
      document.getElementById("themeColorMeta").content = isDark ? "#070b14" : "#4f46e5";
    }

    function loadAppearance() {
      const savedMode = localStorage.getItem(THEME_STORAGE_KEY);
      const mode = ["system", "light", "dark"].includes(savedMode) ? savedMode : "system";
      if (savedMode !== mode) localStorage.setItem(THEME_STORAGE_KEY, mode);
      document.querySelector(`input[name="themeMode"][value="${mode}"]`).checked = true;
      applyThemeMode(mode);

      const handleSystemThemeChange = () => {
        if (localStorage.getItem(THEME_STORAGE_KEY) === "system") applyThemeMode("system");
      };
      if (typeof systemThemeQuery.addEventListener === "function") {
        systemThemeQuery.addEventListener("change", handleSystemThemeChange);
      } else {
        systemThemeQuery.addListener(handleSystemThemeChange);
      }
    }

    function setThemeMode(mode) {
      if (!["system", "light", "dark"].includes(mode)) {
        throw new Error(`Unsupported theme mode: ${mode}`);
      }
      localStorage.setItem(THEME_STORAGE_KEY, mode);
      applyThemeMode(mode);
    }

    function loadGeneralSettings() {
      try {
        const saved = JSON.parse(localStorage.getItem(GENERAL_SETTINGS_STORAGE_KEY) || "{}");
        generalSettings = {
          autoPronounce: typeof saved.autoPronounce === "boolean"
            ? saved.autoPronounce : defaultGeneralSettings.autoPronounce,
          pronunciationRate: Number.isFinite(Number(saved.pronunciationRate))
            ? Math.min(1.5, Math.max(0.5, Number(saved.pronunciationRate)))
            : defaultGeneralSettings.pronunciationRate
        };
      } catch {
        generalSettings = { ...defaultGeneralSettings };
      }

      document.getElementById("autoPronounceToggle").checked = generalSettings.autoPronounce;
      document.getElementById("pronunciationRate").value = String(generalSettings.pronunciationRate);
      updatePronunciationRateLabel(generalSettings.pronunciationRate);
    }

    function setGeneralPreference(key, value) {
      if (key === "pronunciationRate") value = Math.min(1.5, Math.max(0.5, Number(value)));
      if (key === "autoPronounce") value = Boolean(value);
      generalSettings[key] = value;
      localStorage.setItem(GENERAL_SETTINGS_STORAGE_KEY, JSON.stringify(generalSettings));
    }

    function updatePronunciationRateLabel(value) {
      const rate = Number(value);
      const label = rate < 0.8 ? "較慢" : rate > 1.2 ? "較快" : "一般";
      document.getElementById("pronunciationRateLabel").textContent = `${label}（${rate.toFixed(1)}x）`;
    }

    async function resetGeneralPreferences() {
      if (!await showAppDialog("確定要重置一般設定嗎？", {
        variant: "warning",
        title: "重置一般設定",
        confirmText: "重置",
        cancelText: "取消"
      })) return;

      generalSettings = { ...defaultGeneralSettings };
      localStorage.setItem(GENERAL_SETTINGS_STORAGE_KEY, JSON.stringify(generalSettings));
      document.getElementById("autoPronounceToggle").checked = generalSettings.autoPronounce;
      document.getElementById("pronunciationRate").value = String(generalSettings.pronunciationRate);
      updatePronunciationRateLabel(generalSettings.pronunciationRate);
      await showAppDialog("一般設定已恢復預設值。", {
        variant: "success",
        title: "重置完成"
      });
    }

    function exportData() {
      if (words.length === 0) {
        showAppDialog("目前詞庫尚無單字可供匯出。");
        return;
      }
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(words, null, 2));
      const downloadAnchor = document.createElement("a");
      const dateStr = new Date().toISOString().slice(0, 10);
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `WordPulse_Vocabulary_${dateStr}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    }

    function importData(event) {
      const file = event.target.files[0];
      if (!file) return;
      event.target.value = "";

      const reader = new FileReader();
      reader.onload = async function (e) {
        try {
          const parsed = JSON.parse(e.target.result);
          if (Array.isArray(parsed)) {
            words = parsed;
            saveWordsToStorage();
            renderWordList();
            await showAppDialog(`成功匯入 ${words.length} 個單字！`, { variant: "success", title: "匯入完成" });
            closeSettings();
          } else {
            await showAppDialog("匯入失敗：檔案格式不正確，需為單字陣列 JSON。", {
              variant: "error",
              title: "匯入失敗"
            });
          }
        } catch (err) {
          await showAppDialog("讀取檔案出錯：" + err.message, { variant: "error", title: "讀取檔案失敗" });
        }
      };
      reader.readAsText(file);
    }

    async function clearAllWords() {
      if (words.length === 0) {
        showAppDialog("詞庫目前已是清空狀態。");
        return;
      }
      if (await showAppDialog("確定要清空所有單字資料嗎？此操作將清除全部單字與學習記錄。", {
        confirm: true,
        variant: "error",
        title: "清空詞庫",
        confirmText: "清空全部"
      })) {
        words = [];
        saveWordsToStorage();
        renderWordList();
        closeSettings();
        showAppDialog("詞庫已成功清空！", { variant: "success", title: "詞庫已清空" });
      }
    }

    /* --------------------------------------------------------------------------
       12. Utilities
       -------------------------------------------------------------------------- */
    function shuffleArray(arr) {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }

    function escapeHtml(text) {
      if (!text) return "";
      return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
    }

    function escapeQuotes(text) {
      if (!text) return "";
      return text.replace(/'/g, "\\'");
    }

    // Modal click outside to close
    window.onclick = function (event) {
      if (event.target.classList.contains("modal-backdrop")) {
        event.target.classList.remove("show");
      }
    };

    /* --------------------------------------------------------------------------
       Initialization
       -------------------------------------------------------------------------- */
    loadWords();
    loadAppearance();
    loadGeneralSettings();
    renderWordList();