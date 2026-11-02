const admin = require("../firebaseAdmin");

// Verifies the Firebase ID token in "Authorization: Bearer <token>" and sets
// req.userID from it. Handlers must use req.userID, never a userID sent by the client.
const requireAuth = async (req, res, next) => {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  try {
    const decoded = await admin.auth().verifyIdToken(token);
    req.userID = decoded.uid;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

module.exports = requireAuth;
