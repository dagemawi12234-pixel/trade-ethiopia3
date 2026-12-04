const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const telegramAuth = require("../middleware/telegramAuth");
const requireRole = require("../middleware/requireRole");

// Telegram Login / Register
router.post("/telegram", telegramAuth, async (req, res) => {
  try {
    const telegramUser = req.telegramUser;

    const fullName = [
      telegramUser.first_name,
      telegramUser.last_name || "",
    ].join(" ").trim();

    const telegramUsername = telegramUser.username || null;

    const result = await pool.query(
      `INSERT INTO users (telegram_id, telegram_username, role, name)
       VALUES ($1, $2, 'seeker', $3)
       ON CONFLICT (telegram_id)
       DO UPDATE SET
         telegram_username = EXCLUDED.telegram_username,
         name = EXCLUDED.name,
         updated_at = NOW()
       RETURNING id, telegram_id, telegram_username, role, name, age, gender, status`,
      [telegramUser.id, telegramUsername, fullName]
    );

    const user = result.rows[0];

    if (user.status !== "active") {
      return res.status(403).json({
        status: "error",
        message: "Your account is not active",
      });
    }

    res.json({
      status: "success",
      message: "Login successful",
      user,
    });
  } catch (error) {
    console.error("Telegram login error:", error.message);
    res.status(500).json({
      status: "error",
      message: "Unable to authenticate user",
    });
  }
});

// Select employer role
router.post(
  "/select-employer",
  telegramAuth,
  requireRole("seeker"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `UPDATE users
         SET role = 'employer', updated_at = NOW()
         WHERE id = $1 AND role = 'seeker'
         RETURNING id, telegram_id, telegram_username, role, name, status`,
        [req.user.id]
      );

      if (result.rows.length === 0) {
        return res.status(409).json({
          status: "error",
          message: "Employer role cannot be selected for this account",
        });
      }

      res.json({
        status: "success",
        message: "Employer role selected",
        user: result.rows[0],
      });
    } catch (error) {
      console.error("Role selection error:", error.message);
      res.status(500).json({
        status: "error",
        message: "Unable to select employer role",
      });
    }
  }
);

module.exports = router;