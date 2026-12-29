const { defineConfig } = require("@playwright/test");

const PORT = 8123;
const python = process.platform === "win32" ? "python" : "python3";

module.exports = defineConfig({
  testDir: ".",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    channel: "chrome",
    // 正式站在子路徑下，所以從 repo 根目錄提供檔案、以 /site/ 開啟，才抓得到寫成絕對路徑的資源
    baseURL: `http://127.0.0.1:${PORT}/site/`,
    contextOptions: { reducedMotion: "reduce" },
  },
  webServer: {
    command: `${python} -m http.server ${PORT} --bind 127.0.0.1 --directory ..`,
    url: `http://127.0.0.1:${PORT}/site/`,
    reuseExistingServer: false,
    stderr: "ignore",
  },
});
