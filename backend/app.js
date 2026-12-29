import express from "express";
import cors from "cors";

import cron from "node-cron";
import { runAutoDelayDetection } from "./jobs/runAutoDelayDetection.js";

import authRoutes from "./routes/auth.js";
import adminAuthRoutes from "./routes/adminAuth.js";
import studentRoutes from "./routes/student.js";
import supervisorRoutes from "./routes/supervisor.js";
import adminRoutes from "./routes/admin.js";
import alertsRoutes from "./routes/alerts.js";
import systemRoutes from "./routes/system.js";
import supervisorRemarkRoutes from "./routes/supervisorRemark.js";
import orientationRoutes from "./routes/orientation.js";

// NEW: Assessment Hub
import assessmentHubRoutes from "./routes/assessmentHub.js";

import studentRegistryRoutes from "./routes/studentRegistry.js";

const app = express();

/* ================= CORE MIDDLEWARE ================= */

// CORS MUST BE FIRST

app.use(
  cors({
    origin: [
      "https://ppbms.my",
      "https://www.ppbms.my",
      "https://ppbms-frontend.onrender.com",
      "https://ppbms-frontend-staging.onrender.com",
      "http://localhost:3000"
    ],
    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS"
    ],
    allowedHeaders: [
      "Content-Type",
      "Authorization"
    ],
    credentials: true
  })
);

// Body parser
app.use(express.json());

/* ================= NO CACHE ================= */

app.use((req, res, next) => {

  res.setHeader(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, proxy-revalidate"
  );

  res.setHeader(
    "Pragma",
    "no-cache"
  );

  res.setHeader(
    "Expires",
    "0"
  );

  next();
});

/* ================= HEALTH CHECK ================= */

app.get("/", (_, res) => {

  res.json({
    status: "PPBMS backend running",
    environment: process.env.APP_ENV || "staging",
    assessmentHub: "enabled",
    automaticDelayDetection:
      process.env.ENABLE_AUTO_DELAY_DETECTION === "true"
        ? "enabled"
        : "disabled"
  });

});

/* ================= ROUTES ================= */

// Authentication

app.use("/auth", authRoutes);

app.use("/admin-auth", adminAuthRoutes);

// Existing APIs

app.use("/api/student", studentRoutes);

app.use("/api/supervisor", supervisorRoutes);

app.use("/api/admin/student-registry", studentRegistryRoutes);
app.use("/api/admin", adminRoutes);

app.use("/api/orientation", orientationRoutes);

// NEW: Assessment Hub API

app.use("/api/assessment-hub", assessmentHubRoutes);

// Alerts and system

app.use("/alerts", alertsRoutes);

app.use("/system", systemRoutes);

/* ================= AUTOMATIC DELAY DETECTION ================= */

// Disabled by default.
// Enable only in an approved environment.

if (process.env.ENABLE_AUTO_DELAY_DETECTION === "true") {

  cron.schedule("0 2 * * *", async () => {

    console.log(
      "Running automatic delay detection job..."
    );

    try {

      await runAutoDelayDetection();

      console.log(
        "Delay detection completed"
      );

    } catch (err) {

      console.error(
        "Delay detection failed:",
        err
      );

    }

  });

  console.log(
    "Automatic delay detection ENABLED"
  );

} else {

  console.log(
    "Automatic delay detection DISABLED"
  );

}

/* ================= ERROR HANDLER ================= */

app.use((err, req, res, next) => {

  console.error(
    "Unhandled error:",
    err
  );

  res.status(500).json({
    error: "Internal server error"
  });

});

export default app;
