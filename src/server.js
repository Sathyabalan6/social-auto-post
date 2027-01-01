const express = require("express");
const helmet = require("helmet");
const path = require("node:path");
function createApp(root, calendar) {
  const app = express();
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          imgSrc: ["'self'", "data:", "blob:"],
          mediaSrc: ["'self'", "blob:"],
        },
      },
    }),
    (req, res, next) => {
      if (
        !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host) ||
        (req.headers.origin &&
          req.headers.origin !== "http://" + req.headers.host)
      )
        return res.sendStatus(403);
      res.set("Cache-Control", "no-store");
      next();
    },
  );
  app.use((req, res, next) => {
    res.set("X-SocialPulse-API", "2");
    next();
  });
  app.get("/healthz", (_, res) => res.json({ ok: true }));
  require("./api")(app, root, calendar);
  app.get("/calendar-return", (_, res) =>
    res.sendFile(path.resolve(__dirname, "../dist/index.html")),
  );
  app.use(
    express.static(path.resolve(__dirname, "../dist"), { index: "index.html" }),
  );
  return app;
}
if (require.main === module) {
  const app = createApp();
  app.locals.tick();
  setInterval(() => {
    try {
      app.locals.tick();
      void app.locals.calendarSync();
    } catch {
      console.error("Local reminder check failed");
    }
  }, 30000).unref();
  app.listen(3210, "127.0.0.1", () => console.log("http://127.0.0.1:3210"));
}
module.exports = { createApp };
