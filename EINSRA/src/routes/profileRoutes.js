
const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const telegramAuth = require("../middleware/telegramAuth");
const requireRole = require("../middleware/requireRole");

// Get current user's profile
router.get("/", telegramAuth, requireRole("seeker"), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        u.id,
        u.telegram_id,
        u.role,
        u.name,
        u.contact,
        u.status,
        sp.skills,
        sp.location,
        sp.cv_url
       FROM users u
       LEFT JOIN seeker_profiles sp ON sp.user_id = u.id
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "User profile not found",
      });
    }

    res.json({
      status: "success",
      profile: result.rows[0],
    });
  } catch (error) {
    console.error("Get profile error:", error.message);
    res.status(500).json({
      status: "error",
      message: "Unable to fetch profile",
    });
  }
});

// Update current user's profile
router.put("/", telegramAuth, requireRole("seeker"), async (req, res) => {
  const { name, contact, skills, location } = req.body;

  if (
    (name !== undefined &&
      (typeof name !== "string" || !name.trim() || name.trim().length > 150)) ||
    (contact !== undefined &&
      (typeof contact !== "string" || contact.length > 100)) ||
    (skills !== undefined && typeof skills !== "string") ||
    (location !== undefined &&
      (typeof location !== "string" || location.length > 150))
  ) {
    return res.status(400).json({
      status: "error",
      message: "Invalid profile information",
    });
  }

  try {
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      await client.query(
        `UPDATE users
         SET name = COALESCE($1, name),
             contact = COALESCE($2, contact),
             updated_at = NOW()
         WHERE id = $3`,
        [
          name === undefined ? null : name.trim(),
          contact === undefined ? null : contact.trim(),
          req.user.id,
        ]
      );

      await client.query(
        `INSERT INTO seeker_profiles (user_id, skills, location)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id)
         DO UPDATE SET
           skills = COALESCE(EXCLUDED.skills, seeker_profiles.skills),
           location = COALESCE(EXCLUDED.location, seeker_profiles.location),
           updated_at = NOW()`,
        [req.user.id, skills ?? null, location ?? null]
      );

      await client.query("COMMIT");

      res.json({
        status: "success",
        message: "Profile updated successfully",
      });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("Update profile error:", error.message);
    res.status(500).json({
      status: "error",
      message: "Unable to update profile",
    });
  }
});

module.exports = router;
