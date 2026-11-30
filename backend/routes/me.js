const express = require("express");
const { z } = require("zod");
const { asyncHandler, parse } = require("../lib/httpError");
const { USERNAME_RE, provisionUser, setUsername } = require("../lib/users");
const { ensureProfiles } = require("../db/dynamo");

const router = express.Router();

const updateSchema = z.object({
  username: z
    .string()
    .trim()
    .regex(USERNAME_RE, "must be 3-30 characters: letters, digits, _ . -"),
});

const identity = (req) => ({
  userID: req.userID,
  email: req.userEmail,
  name: req.userDisplayName,
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(await provisionUser(identity(req), ensureProfiles));
  }),
);

router.put(
  "/",
  asyncHandler(async (req, res) => {
    const { username } = parse(updateSchema, req.body);
    const user = await provisionUser(identity(req), ensureProfiles);
    if (user.username === username) return res.json(user);
    res.json(await setUsername(req.userID, username));
  }),
);

module.exports = router;
