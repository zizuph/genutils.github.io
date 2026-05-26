/**
 * Standalone exportWindow JS
 * Fully self-contained. Dynamically loads jQuery, Axios, jQWidgets, and styles.
 * Call: window.exportWindow(profileId, token)
 */
(function () {
  const THEME = "dark";

  // Resolve baseUrl synchronously at script execution time
  let baseUrl = '/';
  const scriptEl = document.currentScript || document.querySelector('script[src*="exportWindow.js"]');
  if (scriptEl && scriptEl.src) {
    baseUrl = scriptEl.src.substring(0, scriptEl.src.lastIndexOf('/') + 1);
  }


  // Dynamic dependency loaders
  function loadScript(url) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${url}"]`);
      if (existing) {
        if (existing.dataset.loaded === 'true') {
          resolve();
        } else {
          existing.addEventListener('load', resolve);
          existing.addEventListener('error', reject);
        }
        return;
      }
      const script = document.createElement('script');
      script.src = url;
      script.onload = () => {
        script.dataset.loaded = 'true';
        resolve();
      };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  function loadStyle(url) {
    if (document.querySelector(`link[href="${url}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    document.head.appendChild(link);
  }

  async function loadDependencies() {
    // 1. Load jQuery (if not present)
    if (!window.jQuery) {
      await loadScript('https://code.jquery.com/jquery-3.7.1.min.js');
    }
    const $ = window.jQuery;

    // 2. Load Axios (if not present)
    if (!window.axios) {
      await loadScript('https://cdn.jsdelivr.net/npm/axios@1.7.2/dist/axios.min.js');
    }

    // 3. Load CSS files
    loadStyle(baseUrl + 'exportWindow.css');

    // 4. Load jQWidgets bundle (if not present)
    if (!$.fn.jqxWindow) {
      await loadScript('https://cdn.jsdelivr.net/npm/jqwidgets-framework@24.0.1/jqwidgets/jqx-all.js');
    }
  }

  function buildTreeItems(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];
    return Object.keys(obj).sort((a, b) => {
      const aUnder = a.startsWith('__');
      const bUnder = b.startsWith('__');
      if (aUnder !== bUnder) return aUnder ? 1 : -1;
      return a.localeCompare(b);
    }).map(key => {
      const val = obj[key];
      if (Array.isArray(val)) {
        const arrStr = JSON.stringify(val);
        const display = arrStr.length > 40 ? arrStr.slice(0, 40) + '...' : arrStr;
        return { label : `${key}: ${display}`, value : key };
      }
      if (val !== null && typeof val === 'object') {
        return { label : key, value : key, items : buildTreeItems(val) };
      }
      const str = String(val);
      const display = str.length > 40 ? str.slice(0, 40) + '...' : str;
      return { label : `${key}: ${display}`, value : key };
    });
  }

  function generateDefaultFilename() {
    const pad = (num) => num.toString().padStart(2, '0');
    const date = new Date();
    const yyyy = date.getFullYear();
    const mm = pad(date.getMonth() + 1);
    const dd = pad(date.getDate());
    const hh = pad(date.getHours());
    const min = pad(date.getMinutes());
    const ss = pad(date.getSeconds());
    return `package-${yyyy}-${mm}-${dd}-${hh}-${min}-${ss}.json`;
  }

  window.exportWindow = async function (profileId, token) {
    if (!profileId || !token) {
      alert("Error: profileId and token are required.");
      return;
    }

    try {
      console.log("Loading standalone export dependencies...");
      await loadDependencies();
      const $ = window.jQuery;
      const axios = window.axios;

      console.log("Fetching profile aliases, triggers, and userdata...");
      const [aliasesRes, triggersRes, userdataRes] = await Promise.all([
        axios.get(`/player_file/${profileId}/aliases.json`, { headers: { 'Gmcp-Token': token } }).catch(() => ({ data: [] })),
        axios.get(`/player_file/${profileId}/triggers.json`, { headers: { 'Gmcp-Token': token } }).catch(() => ({ data: [] })),
        axios.get(`/player_file/${profileId}/userdata.json`, { headers: { 'Gmcp-Token': token } }).catch(() => ({ data: {} }))
      ]);

      const rawAliases = aliasesRes.data || [];
      const rawTriggers = triggersRes.data || [];
      const rawUserdata = userdataRes.data || {};

      // Map items for the display listboxes
      const sortedAliases = rawAliases.map((alias, i) => ({
        name: alias.value,
        index: i,
        enabled: alias.enabled,
        originalItem: alias
      })).sort((a, b) => a.name.localeCompare(b.name));

      const sortedTriggers = rawTriggers.map((trig, i) => ({
        name: trig.name ? trig.name : trig.value,
        index: i,
        enabled: trig.enabled,
        originalItem: trig
      })).sort((a, b) => a.name.localeCompare(b.name));

      const treeUserdata = buildTreeItems(rawUserdata);

      // Construct UI
      const winEl = document.createElement("div");
      winEl.style.display = "none";
      document.body.appendChild(winEl);

      winEl.innerHTML = `
          <!--header-->
          <div>EXPORT PACKAGE (STANDALONE)</div>
          <!--content-->
          <div>
              <div style="height: calc(100% - 45px)">
                <div class="exportwin-tabs" style="border: none;">
                  <ul>
                    <li>Aliases</li>
                    <li>Triggers</li>
                    <li>User Data</li>
                    <li>Details</li>
                  </ul>
                  <div style="height:100%; box-sizing: border-box;"><div class="exportwin-aliaslist" style="width:100%;height:100%"></div></div>
                  <div style="height:100%; box-sizing: border-box;"><div class="exportwin-triggerlist" style="width:100%;height:100%"></div></div>
                  <div style="height:100%; box-sizing: border-box; overflow: hidden"><div class="exportwin-userdatatree" style="width:100%;height:100%"></div></div>
                  <div style="height:100%; box-sizing: border-box;">
                    <div style="padding:10px; height:100%; box-sizing: border-box; display: flex; flex-direction: column;">
                      <label style="flex: 0 0 auto;">Filename</label>
                      <input type="text" class="exportwin-filename" style="flex: 0 0 auto; margin-bottom: 10px;">
                      <label style="flex: 0 0 auto;">Description
                      <span class="configwin-hint" title="This text will be displayed to the user when this package is installed" style="flex: 0 0 auto;">?</span><br>
                      </label>
                      <textarea class="exportwin-description" style="flex: 1; min-height: 0;"></textarea>
                    </div>
                  </div>
                </div>
              </div>
              <div style="height:45px; text-align:center">
                <button class="exportbtn" style="height:30px; margin: 5px">EXPORT</button>
              </div>
          </div>
      `;

      const $win = $(winEl);
      const $tabs = $win.find(".exportwin-tabs");
      const $aliasList = $win.find(".exportwin-aliaslist");
      const $triggerList = $win.find(".exportwin-triggerlist");
      const $userdataTree = $win.find(".exportwin-userdatatree");
      const $filenameInput = $win.find(".exportwin-filename");
      const $descriptionInput = $win.find(".exportwin-description");
      const $exportButton = $win.find(".exportbtn");

      // Initialize JQX Window
      $win.jqxWindow({
        width: 600,
        height: 500,
        theme: THEME,
        isModal: true,
        autoOpen: false
      });

      // Initialize Tabs with initTabContent to mimic original lazy loading
      $tabs.jqxTabs({
        theme: THEME,
        width: '100%',
        height: '100%',
        autoHeight: false,
        initTabContent: function (tab) {
          switch (tab) {
            case 0:
              $aliasList.jqxListBox({
                checkBoxes: true,
                multiple: false,
                theme: THEME,
                displayMember: 'name',
                valueMember: 'name',
                height: '100%',
                width: '100%',
                source: sortedAliases
              });
              break;
            case 1:
              $triggerList.jqxListBox({
                checkBoxes: true,
                multiple: false,
                theme: THEME,
                displayMember: 'name',
                valueMember: 'name',
                height: '100%',
                width: '100%',
                source: sortedTriggers
              });
              break;
            case 2:
              $userdataTree.jqxTree({
                checkboxes: true,
                hasThreeStates: true,
                theme: THEME,
                width: '100%',
                height: '100%',
                source: treeUserdata
              });
              break;
          }
        }
      });

      $filenameInput.jqxInput({
        theme: THEME,
        width: '100%',
        height: 25
      });

      $descriptionInput.jqxTextArea({
        theme: THEME,
        width: '100%',
        height: '100%'
      });

      $exportButton.jqxButton({
        theme: THEME,
        disabled: true
      });

      // Update button state helper
      function updateExportButtonState() {
        let hasAny = false;
        if ($aliasList.data('jqxListBox')) {
          const checked = $aliasList.jqxListBox("getCheckedItems");
          if (checked && checked.length) hasAny = true;
        }
        if ($triggerList.data('jqxListBox')) {
          const checked = $triggerList.jqxListBox("getCheckedItems");
          if (checked && checked.length) hasAny = true;
        }
        if ($userdataTree.data('jqxTree')) {
          const allItems = $userdataTree.jqxTree("getItems");
          if (allItems) {
            const hasCheckedUserdata = allItems.filter(item => 
              !item.parentElement && (item.checked === true || item.checked === 'indeterminate' || item.checked === null)
            ).length > 0;
            if (hasCheckedUserdata) hasAny = true;
          }
        }
        $exportButton.jqxButton({ disabled: !hasAny });
      }

      function updateAliasTabTitle() {
        const count = $aliasList.jqxListBox("getCheckedItems").length;
        const title = count > 0 ? `Aliases (${count} selected)` : "Aliases";
        $tabs.jqxTabs("setTitleAt", 0, title);
        updateExportButtonState();
      }

      function updateTriggerTabTitle() {
        const count = $triggerList.jqxListBox("getCheckedItems").length;
        const title = count > 0 ? `Triggers (${count} selected)` : "Triggers";
        $tabs.jqxTabs("setTitleAt", 1, title);
        updateExportButtonState();
      }

      function updateUserdataTabTitle() {
        const allItems = $userdataTree.jqxTree("getItems");
        if (!allItems) return;
        const childItems = allItems.filter(i => i.parentElement !== null);
        let count = 0;
        let title = "User Data";
        if (childItems.length > 0) {
          const parentEls = new Set(childItems.map(i => i.parentElement));
          count = allItems.filter(item => 
            (item.checked === true || item.checked === 'indeterminate' || item.checked === null) && !parentEls.has(item.element)
          ).length;
          title = count > 0 ? `User Data (${count} selected)` : "User Data";
        } else {
          count = allItems.filter(item => 
            (item.checked === true || item.checked === 'indeterminate' || item.checked === null)
          ).length;
          title = count > 0 ? `User Data (${count} selected)` : "User Data";
        }
        $tabs.jqxTabs("setTitleAt", 2, title);
        updateExportButtonState();
      }

      // Bind events
      $aliasList.on("checkChange", updateAliasTabTitle);
      $triggerList.on("checkChange", updateTriggerTabTitle);
      $userdataTree.on("checkChange", updateUserdataTabTitle);

      // Handle Export Button Click
      $exportButton.on("click", function () {
        const exportedAliases = [];
        const exportedTriggers = [];

        if ($aliasList.data('jqxListBox')) {
          $aliasList.jqxListBox("getCheckedItems").forEach(item => {
            exportedAliases.push(item.originalItem.originalItem);
          });
        }

        if ($triggerList.data('jqxListBox')) {
          $triggerList.jqxListBox("getCheckedItems").forEach(item => {
            exportedTriggers.push(item.originalItem.originalItem);
          });
        }

        const userdata = {};
        if ($userdataTree.data('jqxTree')) {
          const allItems = $userdataTree.jqxTree("getItems");
          if (allItems) {
            allItems.forEach(item => {
              if (!item.parentElement && (item.checked === true || item.checked === 'indeterminate' || item.checked === null)) {
                userdata[item.value] = rawUserdata[item.value];
              }
            });
          }
        }

        const filename = $filenameInput.val() || generateDefaultFilename();
        const description = ($descriptionInput.val() || "").trim();

        const packageData = {
          aliases: exportedAliases,
          triggers: exportedTriggers
        };
        if (description) packageData.description = description;
        if (Object.keys(userdata).length > 0) packageData.userdata = userdata;

        const blob = new Blob([JSON.stringify(packageData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement("a");
        a.download = filename;
        a.href = url;
        document.body.appendChild(a);
        a.click();
        a.remove();

        console.log("Package downloaded successfully.");
        $win.jqxWindow("close");
      });

      // Cleanup window DOM element on close
      $win.on("close", function () {
        $win.jqxWindow("destroy");
      });

      // Set initial filename and open the window
      $filenameInput.val(generateDefaultFilename());
      $win.jqxWindow("open");

    } catch (err) {
      console.error("Failed to load and open export window:", err);
      alert("Failed to load export window data: " + err.message);
    }
  };
})();
