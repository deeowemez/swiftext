const { initializeApp, getApps, cert, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

// Credentials come from FIREBASE_SERVICE_ACCOUNT (the JSON as a string) or, failing that,
// the default chain (GOOGLE_APPLICATION_CREDENTIALS pointing at a key file).
const getFirebaseAuth = () => {
  if (!getApps().length) {
    const json = process.env.FIREBASE_SERVICE_ACCOUNT;
    initializeApp({
      credential: json ? cert(JSON.parse(json)) : applicationDefault(),
    });
  }
  return getAuth();
};

const verifyIdToken = (token) => getFirebaseAuth().verifyIdToken(token);

module.exports = { verifyIdToken };
