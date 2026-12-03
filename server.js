const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
const { connection } = require("./src/Backend/Config/db");

const { router } = require("./src/Backend/Routes/user.routes");
const { filerouter } = require("./src/Backend/Routes/file.routes");
const { fileresultrouter } = require("./src/Backend/Routes/file.result.routes");

const PORT = process.env.PORT || 8005;

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
  "http://127.0.0.1:5500",
  "http://localhost:8005",
  "http://localhost:3000",
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
  process.env.CLIENT_ORIGIN,
].filter(Boolean);

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "25mb" }));

// Mount API routes under /api (recommended for React SPA) and / (legacy compatibility)
app.use("/api", router);
app.use("/api", filerouter);
app.use("/api", fileresultrouter);
app.use("/", router);
app.use("/", filerouter);
app.use("/", fileresultrouter);

const frontendDistPath = path.join(__dirname, "src", "Frontend", "dist");
if (fs.existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));
  app.get("/{*splat}", (req, res) => {
    res.sendFile(path.join(frontendDistPath, "index.html"));
  });
}

app.listen(PORT, async () => {
  try {
    await connection;
    console.log("done");
  } catch (err) {
    console.log("error", err?.message || "");
  }
});


