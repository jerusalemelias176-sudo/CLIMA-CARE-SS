import admin from 'firebase-admin';
import { readFileSync } from 'fs';
import https from 'https';

// 1. AUTHENTICATION WITH LOGGING
let serviceAccount;
try {
  const keyPath = new URL('./serviceAccountKey.json', import.meta.url);
  serviceAccount = JSON.parse(readFileSync(keyPath));
  console.log("🔑 Service Account loaded for project:", serviceAccount.project_id);
} catch (error) {
  console.error("❌ Auth Error: Could not read serviceAccountKey.json");
  process.exit(1);
}

if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
}
const db = admin.firestore();

// 2. DATA FETCHING
function getWeatherData() {
  return new Promise((resolve, reject) => {
    console.log("🛰️ Requesting 60-day history for Arba Minch...");
    const url = `https://api.open-meteo.com/v1/forecast?latitude=6.03&longitude=37.55&past_days=60&forecast_days=1&daily=temperature_2m_mean,relative_humidity_2m_mean,precipitation_sum&timezone=Africa%2FNairobi`;
    https.get(url, (res) => {
      let body = "";
      res.on("data", (chunk) => body += chunk);
      res.on("end", () => resolve(JSON.parse(body)));
    }).on("error", (e) => reject(e));
  });
}

// 3. SECURE WRITE WITH TIMEOUT
async function syncSystem() {
  try {
    const data = await getWeatherData();
    console.log("✅ Data received. Constructing 8-week lag profile...");

    const weeks = {};
    const labels = ['W-8', 'W-7', 'W-6', 'W-5', 'W-4', 'W-3', 'W-2', 'W-1', 'Current'];
    
    for (let i = 0; i < 9; i++) {
      const start = i * 7;
      const end = (i + 1) * 7;
      const startDate = new Date(data.daily.time[start]).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });
      const endDate = new Date(data.daily.time[end - 1]).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });

      weeks[labels[i]] = {
        dateRange: `${startDate} - ${endDate}`,
        rainfall: parseFloat(data.daily.precipitation_sum.slice(start, end).reduce((a, b) => a + b, 0).toFixed(1)),
        temperature: parseFloat((data.daily.temperature_2m_mean.slice(start, end).reduce((a, b) => a + b, 0) / 7).toFixed(1)),
        humidity: parseFloat((data.daily.relative_humidity_2m_mean.slice(start, end).reduce((a, b) => a + b, 0) / 7).toFixed(1))
      };
    }

    console.log("🔥 Attempting Firestore write...");

    // Create a promise that rejects after 15 seconds if Firestore doesn't respond
    const timeout = new Promise((_, reject) => 
      setTimeout(() => reject(new Error("Firestore connection timed out. Check your database rules.")), 15000)
    );

    const writeTask = db.collection('climate_data').add({ 
      ...weeks, 
      timestamp: admin.firestore.FieldValue.serverTimestamp() 
    });

    await Promise.race([writeTask, timeout]);

    console.log("🏁 SUCCESS: 8-Week Lag History Synced.");
    process.exit(0);

  } catch (err) {
    console.error("\n❌ DATABASE ERROR:", err.message);
    console.log("💡 Tip: Ensure your Firestore Rules allow 'write' and your project ID matches the service account.");
    process.exit(1);
  }
}

syncSystem();
