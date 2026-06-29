import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

// These configurations are loaded from the provisioned firebase-applet-config.json
const firebaseConfig = {
  apiKey: "AIzaSyAYxmvbbHRAMs3GMm3Azid4Z3tmu4_XDdw",
  authDomain: "steel-edge-hqvh5.firebaseapp.com",
  projectId: "steel-edge-hqvh5",
  storageBucket: "steel-edge-hqvh5.firebasestorage.app",
  messagingSenderId: "757698357025",
  appId: "1:757698357025:web:e74785df6cb12fe7fdc060"
};

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Initialize Firestore with the specific custom database ID
const db = getFirestore(app, "ai-studio-gbnews-d93d724e-b0e9-4892-a002-12e29c0cd008");
const auth = getAuth(app);

export { app, db, auth };
