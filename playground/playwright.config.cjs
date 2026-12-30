module.exports = {
  testDir: "./browser",
  reporter: "list",
  outputDir: "../artifacts/playground/test-results",
  use: {
    baseURL: process.env.DEMO_URL || "http://127.0.0.1:4382",
    viewport: { width: 1440, height: 900 },
    launchOptions: { executablePath: process.env.BROWSER_PATH },
  },
};
