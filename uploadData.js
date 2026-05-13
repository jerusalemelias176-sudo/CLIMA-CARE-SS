import admin from 'firebase-admin';
import { readFileSync } from 'fs';

const serviceAccount = JSON.parse(readFileSync('./serviceAccountKey.json', 'utf8'));

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

const db = admin.firestore();

async function upload(fileName, collectionName) {
  try {
    const rawData = JSON.parse(readFileSync(`./${fileName}`, 'utf8'));
    
    // --- THE SUPER SCRUBBER ---
    // This loops through every row and removes empty ghost columns
    const cleanData = rawData.reduce((acc, item) => {
      if (item && typeof item === 'object') {
        const cleanItem = {};
        for (const key in item) {
          // If the column name is NOT empty, keep it
          if (key.trim() !== "") { 
            cleanItem[key] = item[key];
          }
        }
        // Only keep the row if it actually has valid data
        if (Object.keys(cleanItem).length > 0) {
          acc.push(cleanItem);
        }
      }
      return acc;
    }, []);

    const colRef = db.collection(collectionName);
    console.log(`🚀 Uploading ${cleanData.length} valid rows to ${collectionName}...`);
    
    let successCount = 0;
    for (const item of cleanData) {
      await colRef.add(item);
      successCount++;
    }
    console.log(`✅ SUCCESS: ${collectionName} upload complete! (${successCount} saved)`);
  } catch (err) {
    console.error(`❌ Error uploading ${fileName}:`, err.message);
  }
}

async function run() {
  console.log("Starting data migration...");
  await upload('climate_data.json', 'climate_data');
  await upload('malaria_data.json', 'malaria_data');
  await upload('risk_predictions.json', 'risk_predictions');
  console.log('🏁 UPLOAD SCRIPT FINISHED!');
}

run();
