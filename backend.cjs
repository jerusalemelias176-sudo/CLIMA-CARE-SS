const admin = require('firebase-admin');
const serviceAccount = require('./serviceAccountKey.json');

// Initialize Firebase
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function runIntegratedPipeline() {
  console.log("🛰️ Fetching 35-Day Climate History for Arba Minch Zuria...");

  try {
    // FIX 1: Changed past_days to 35 so we have enough data for exactly 5 weeks
    const url = `https://api.open-meteo.com/v1/forecast?latitude=6.03&longitude=37.55&daily=precipitation_sum,temperature_2m_mean,relative_humidity_2m_mean&past_days=35&timezone=auto`;
    
    const response = await fetch(url);
    const data = await response.json();

    const daily = data.daily;
    const history = [];
    
    // Total days returned by the API (should be 36: 35 past days + today)
    const totalDays = daily.time.length; 

    // FIX 2: Bulletproof array math so we never hit "undefined"
    for (let i = 0; i < 5; i++) {
        const endIndex = totalDays - (i * 7);
        const startIndex = endIndex - 7;
        
        const weekRain = daily.precipitation_sum.slice(startIndex, endIndex).reduce((a, b) => a + b, 0);
        const weekTemp = (daily.temperature_2m_mean.slice(startIndex, endIndex).reduce((a, b) => a + b, 0) / 7).toFixed(1);
        const weekHumid = (daily.relative_humidity_2m_mean.slice(startIndex, endIndex).reduce((a, b) => a + b, 0) / 7).toFixed(0);

        const weekDateString = daily.time[startIndex]; // This will now always be a real date

        history.push({
            week_date: weekDateString,
            rainfall: weekRain.toFixed(1),
            temperature: weekTemp,
            humidity: weekHumid,
            timestamp: admin.firestore.Timestamp.fromDate(new Date(weekDateString))
        });
    }

    // Save History to Firestore
    for (const week of history) {
        await db.collection('climate_data').doc(week.week_date).set(week);
    }
    console.log("✅ Real Historical Data Saved.");

    // CLIMA-CARE Risk Math (Normalized to 100%)
    const current = history[0];
    let rawScore = (current.rainfall * 0.4) + (current.temperature * 1.5) + (current.humidity * 0.5);
    let riskPercent = Math.min(Math.round((rawScore / 180) * 100), 98); 
    
    const riskLevel = riskPercent > 75 ? "HIGH" : riskPercent > 40 ? "MEDIUM" : "LOW";

    const prediction = {
      risk_level: riskLevel,
      risk_score: riskPercent,
      alert_status: riskLevel === "HIGH" ? "High malaria outbreak probability in 2 weeks" : "Surveillance: Conditions stable.",
      created_at: admin.firestore.FieldValue.serverTimestamp()
    };

    await db.collection('risk_predictions').add(prediction);
    console.log(`🚀 SUCCESS: Risk Level is ${riskLevel} (${riskPercent}%)`);

  } catch (error) {
    console.error("❌ Pipeline Failed:", error);
  }
}

runIntegratedPipeline();
