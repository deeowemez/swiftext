const express = require("express");
const { asyncHandler, parse } = require("../lib/httpError");
const { ensureProfiles, saveProfiles, saveProfilesSchema } = require("../db/dynamo");

const router = express.Router();

// Profiles are always the caller's own: the owner is req.userID, never the body.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json({ profiles: await ensureProfiles(req.userID) });
  }),
);

router.put(
  "/",
  asyncHandler(async (req, res) => {
    const { profiles } = parse(saveProfilesSchema, req.body);
    res.json({ profiles: await saveProfiles(req.userID, profiles) });
  }),
);

module.exports = router;
