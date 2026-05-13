import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDR__VEFgeKJZ_VgCK05Rr3URgciaDbHtI",
  authDomain: "clima-care-af368.firebaseapp.com",
  projectId: "clima-care-af368",
  storageBucket: "clima-care-af368.firebasestorage.app",
  messagingSenderId: "854571675891",
  appId: "1:854571675891:web:3869fcb1004c8c330f4786",
  measurementId: "G-EE93XMSJQ8"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore and export it for use in App.jsx
export const db = getFirestore(app);
