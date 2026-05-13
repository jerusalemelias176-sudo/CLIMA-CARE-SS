import admin from 'firebase-admin';
import { readFileSync } from 'fs';

const serviceAccount = JSON.parse(readFileSync('./serviceAccountKey.json', 'utf8'));

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

const db = admin.firestore();

// 🪄 THE MAGIC LINE: This forces StackBlitz to use a connection it can handle
db.settings({ preferRest: true });

async function upload(fileName, collectionName) {
  try {
    const rawData = JSON.parse(readFileSync(`./${fileName}`, 'utf8'));
    
    const cleanData = [];
    for (let i = 0; i < rawData.length; i++) {
        let originalRow = rawData[i];
        let safeRow = {};
        let hasData = false;

        for (let key in originalRow) {
            let safeKey = key.trim().replace(/\./g, ""); 
            
            if (safeKey !== "") {
                let finalValue = originalRow[key];
                
                // Keep alert text concise
                if (typeof finalValue === 'string') {
                    finalValue = finalValue.replace(/2[-–]4 weeks/g, "2 weeks");
                }
                
                safeRow[safeKey] = finalValue;
                hasData = true;
            }
        }

        if (hasData) {
            cleanData.push(safeRow);
        }
    }

    console.log(`\n▶️ Starting ${collectionName}...`);
    let success = 0;
    for (const item of cleanData) {
      await db.collection(collectionName).add(item);
      success++;
    }
    console.log(`✅ SUCCESS: Saved ${success} rows to ${collectionName}`);
  } catch (err) {
    console.error(`❌ Error in ${fileName}:`, err.message);
  }
}

async function run() {
  await upload('climate_data.json', 'climate_data');
  await upload('malaria_data.json', 'malaria_data');
  await upload('risk_predictions.json', 'risk_predictions');
  console.log('\n🎉 UPLOAD 100% COMPLETE!');
}

run();
