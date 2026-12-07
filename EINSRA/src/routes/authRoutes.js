const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const telegramAuth = require("../middleware/telegramAuth");
const requireRole = require("../middleware/requireRole");

// Telegram Login - existing users only
router.post("/telegram", telegramAuth, async (req, res) => {
  try {
    if (!req.user) {
      return res.json({
        status: "success",
        registered: false,
        message: "Please register through the EINSRA Telegram bot.",
      });
    }

    const telegramUser = req.telegramUser;

    const result = await pool.query(
      `UPDATE users
       SET telegram_username = $1,
           name = $2,
           updated_at = NOW()
       WHERE id = $3
       RETURNING id, telegram_id, telegram_username, role, name, age, gender, status`,
      [
        telegramUser.username || null,
        [telegramUser.first_name, telegramUser.last_name || ""].join(" ").trim(),
        req.user.id,
      ]
    );

    res.json({
      status: "success",
      registered: true,
      user: result.rows[0],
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