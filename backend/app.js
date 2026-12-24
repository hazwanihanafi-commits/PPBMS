// backend/index.js

import app from "./app.js";
import cron from "node-cron";
import { generateExpectedTimeline } from "./cron/expectedTimeline.js";

const PORT = process.env.PORT || 10000;
const APP_ENV = process.env.APP_ENV || "staging";

const ENABLE_EXPECTED_TIMELINE_CRON =
  process.env.ENABLE_EXPECTED_TIMELINE_CRON === "true";

let cronStarted = false;

app.listen(PORT, () => {

  console.log(`🚀 Backend running on port ${PORT}`);
  console.log(`🌐 Environment: ${APP_ENV}`);

  if (!ENABLE_EXPECTED_TIMELINE_CRON) {
    console.log("🛑 Expected Timeline Cron DISABLED");
    return;
  }

  if (!cronStarted) {

    cronStarted = true;

    console.log("🕒 Setting up cron tasks...");

    cron.schedule(
      "0 2 * * *",
      async () => {
        try {

          console.log(
            "🔄 CRON START: Generating expected timeline..."
          );

          await generateExpectedTimeline();

          console.log(
            "✅ CRON DONE: Expected timeline updated."
          );

        } catch (err) {

          console.error(
            "❌ CRON ERROR:",
            err.message
          );

        }
      },
      {
        timezone: "Asia/Kuala_Lumpur"
      }
    );

    console.log("📌 Cron initialized successfully.");

  }

});
