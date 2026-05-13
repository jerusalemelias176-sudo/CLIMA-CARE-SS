import admin from 'firebase-admin';
import { readFileSync } from 'fs';

const serviceAccount = JSON.parse(readFileSync('./serviceAccountKey.json', 'utf8'));
if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
}
const db = admin.firestore();
db.settings({ preferRest: true }); // Crucial for StackBlitz

async function computeMalariaRisk() {
  console.log("📥 Fetching 8-week climate lags...");

  // 1. Get the last 8 weeks of climate data
  const snapshot = await db.collection('climate_data')
    .orderBy('week_date', 'desc')
    .limit(8)
    .get();

  const lags = snapshot.docs.map(doc => doc.data());
  
  if (lags.length < 8) {
    console.error("❌ Not enough history! Need 8 weeks of data.");
    return;
  }

  // 2. Average the lags (t-1 to t-8)
  const rainComb = lags.reduce((s, w) => s + parseFloat(w.rainfall), 0) / 8;
  const tempComb = lags.reduce((s, w) => s + parseFloat(w.temperature), 0) / 8;
  const humComb = lags.reduce((s, w) => s + parseFloat(w.humidity), 0) / 8;

  // 3. Non-Linear Transformations (Your Formulas)
  // Reffect = Raincomb × e^(-Raincomb / 200)
  const Reffect = rainComb * Math.exp(-(rainComb / 200));

  // Teffect = -((Tempcomb - 25)^2) + 100
  const Teffect = -(Math.pow(tempComb - 25, 2)) + 100;

  // Heffect = IF Humcomb > 60 THEN Humcomb ELSE 0
  const Heffect = humComb > 60 ? humComb : 0;

  // 4. Final Risk Score including Interaction Terms
  // Score = 0.4*Re + 0.35*Te + 0.25*He + 0.1*(Re*Te) + 0.05*(Te*He)
  const score = (0.4 * Reffect) + 
                (0.35 * Teffect) + 
                (0.25 * Heffect) + 
                (0.1 * (Reffect * Teffect)) + 
                (0.05 * (Teffect * Heffect));

  // 5. Classification
  let level = "LOW";
  let alert = "Standard monitoring.";
  
  if (score > 75) {
    level = "HIGH";
    alert = "High risk detected. Outbreak likely in 2 weeks. Scale up RDT testing.";
  } else if (score >= 35) {
    level = "MEDIUM";
    alert = "Moderate risk. Ensure LLIN coverage is verified.";
  }

  const prediction = {
    week_date: new Date().toLocaleDateString(),
    risk_score: Math.round(score),
    risk_level: level,
    alert_status: alert,
    rainfall: Math.round(rainComb),
    temperature: Math.round(tempComb),
    humidity: Math.round(humComb),
    created_at: admin.firestore.FieldValue.serverTimestamp()
  };

  await db.collection('risk_predictions').add(prediction);
  console.log(`✅ SUCCESS: Risk is ${level} (Score: ${Math.round(score)})`);
}

computeMalariaRisk();
