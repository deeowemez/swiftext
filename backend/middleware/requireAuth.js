// Verifies "Authorization: Bearer <Firebase ID token>". Handlers must use req.userID,
// never a user ID sent by the client.
const makeRequireAuth = (verifyIdToken) => async (req, res, next) => {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  let decoded;
  try {
    decoded = await verifyIdToken(token);
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
  req.userID = decoded.uid;
  req.userEmail = decoded.email || null;
  req.userDisplayName = decoded.name || null;
  next();
};

module.exports = makeRequireAuth;
