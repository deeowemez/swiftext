const express = require("express");
const { register, login } = require("../controllers/authController");
const requireAuth = require("../middleware/requireAuth");
const router = express.Router();
const passport = require("passport");

// /verifyToken and /insertProfile/:useruid were removed: the first never worked as a
// route, and the second let anyone reset any user's colour profiles without signing in.
router.post("/register", requireAuth, register);
router.post("/login", login);
// router.get('/profile', authenticate, (req, res) => {
//     res.status(200).send(`Welcome ${req.user.username}`);
// });

// Google authentication route
// router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

// Google callback route
// router.get(
//     '/google/callback',
//     passport.authenticate('google', { failureRedirect: '/login' }),
//     (req, res) => {
//         // Generate a JWT and send to the client
//         const token = jwt.sign(
//             { userID: req.user.userID, email: req.user.email },
//             process.env.JWT_SECRET,
//             { expiresIn: '1h' }
//         );
//         res.redirect(`/profile?token=${token}`);
//     }
// );

module.exports = router;
