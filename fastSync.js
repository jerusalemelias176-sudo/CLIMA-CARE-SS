import { initializeApp } from "firebase/app";
import { getFirestore, collection, addDoc, serverTimestamp } from "firebase/firestore";
import https from 'https';

// PASTE YOUR FIREBASE CONFIG HERE (from your src/firebase.js file)
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function fastSync() {
  console.log("🛰️ Fetching 8-Week Lag Data...");
  const url = `https://api.open-meteo.com/v1/forecast?latitude=6.03&longitude=37.55&past_days=60&forecast_days=1&daily=temperature_2m_mean,relative_humidity_2m_mean,precipitation_sum&timezone=Africa%2FNairobi`;

  https.get(url, (res) => {
    let body = "";
    res.on("data", (chunk) => body += chunk);
    res.on("end", async () => {
      const data = JSON.parse(body);
      const weeks = {};
      const labels = ['W-8', 'W-7', 'W-6', 'W-5', 'W-4', 'W-3', 'W-2', 'W-1', 'Current'];
      
      for (let i = 0; i < 9; i++) {
        const start = i * 7;
        const end = (i + 1) * 7;
        weeks[labels[i]] = {
          dateRange: "Synced History",
          rainfall: parseFloat(data.daily.precipitation_sum.slice(start, end).reduce((a, b) => a + b, 0).toFixed(1)),
          temperature: parseFloat((data.daily.temperature_2m_mean.slice(start, end).reduce((a, b) => a + b, 0) / 7).toFixed(1)),
          humidity: parseFloat((data.daily.relative_humidity_2m_mean.slice(start, end).reduce((a, b) => a + b, 0) / 7).toFixed(1))
        };
      }

      try {
        console.log("🔥 Pushing to Firestore (Web Mode)...");
        await addDoc(collection(db, "climate_data"), {
          ...weeks,
          timestamp: serverTimestamp()
        });
        console.log("🏁 SUCCESS! 8-Week History Uploaded.");
        process.exit(0);
      } catch (e) {
        console.error("❌ FAILED:", e.message);
        process.exit(1);
      }
    });
  });
}

fastSync();
