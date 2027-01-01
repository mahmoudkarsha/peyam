// What /config.js sets in a browser. It is imported before the app, which reads it at once.
Object.assign(window, {
  __CONFIG__: {
    platformName: "Acme Chat",
    apiUrl: "http://api.test",
    environment: "test",
  },
});
