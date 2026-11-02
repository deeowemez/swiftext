const admin = require("firebase-admin");
const serviceAccount = require("./firebase-service-account.json");

// Initialised once and shared by the auth controller and the auth middleware.
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

module.exports = admin;
