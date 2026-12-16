const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const telegramAuth = require("../middleware/telegramAuth");
const requireRole = require("../middleware/requireRole");
const { sendTelegramMessage } = require("../utils/telegramBot");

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

// Register a new seeker from the Mini App
router.post("/register-seeker", telegramAuth, async (req, res) => {
  let client;
  let transactionStarted = false;

  try {
    if (req.user) {
      return res.status(409).json({
        status: "error",
        message: "This Telegram account is already registered.",
      });
    }

    const telegramUser = req.telegramUser;

    if (!telegramUser) {
      return res.status(401).json({
        status: "error",
        message: "Telegram authentication required.",
      });
    }

    const {
      name,
      contact,
      age,
      gender,
      skills,
      location,
      portfolio_url,
    } = req.body || {};

    const cleanName = typeof name === "string" ? name.trim() : "";
    const cleanContact = typeof contact === "string" ? contact.trim() : "";
    const cleanSkills = typeof skills === "string" ? skills.trim() : "";
    const cleanLocation = typeof location === "string" ? location.trim() : "";
    const cleanPortfolio =
      typeof portfolio_url === "string" ? portfolio_url.trim() : "";

    const parsedAge = Number(age);

    if (cleanName.length < 2 || cleanName.length > 150) {
      return res.status(400).json({
        status: "error",
        message: "Enter a valid full name.",
      });
    }

    if (!/^\+?[0-9\s()-]{7,20}$/.test(cleanContact)) {
      return res.status(400).json({
        status: "error",
        message: "Enter a valid contact number.",
      });
    }

    if (!Number.isInteger(parsedAge) || parsedAge < 1 || parsedAge > 120) {
      return res.status(400).json({
        status: "error",
        message: "Enter a valid age.",
      });
    }

    if (!["Male", "Female", "Prefer not to say"].includes(gender)) {
      return res.status(400).json({
        status: "error",
        message: "Select a valid gender.",
      });
    }

    if (!cleanSkills || cleanSkills.length > 5000) {
      return res.status(400).json({
        status: "error",
        message: "Enter your skills.",
      });
    }

    if (!cleanLocation || cleanLocation.length > 150) {
      return res.status(400).json({
        status: "error",
        message: "Enter your location.",
      });
    }

    if (cleanPortfolio) {
      let portfolioUrl;

      try {
        portfolioUrl = new URL(cleanPortfolio);
      } catch {
        return res.status(400).json({
          status: "error",
          message: "Enter a valid portfolio URL.",
        });
      }

      if (!["http:", "https:"].includes(portfolioUrl.protocol)) {
        return res.status(400).json({
          status: "error",
          message: "Portfolio URL must use HTTP or HTTPS.",
        });
      }
    }

    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;

    const userResult = await client.query(
      `INSERT INTO users
        (telegram_id, telegram_username, role, name, contact, age, gender)
       VALUES ($1, $2, 'seeker', $3, $4, $5, $6)
       RETURNING id, telegram_id, telegram_username, role, name, contact, age, gender, status`,
      [
        telegramUser.id,
        telegramUser.username || null,
        cleanName,
        cleanContact,
        parsedAge,
        gender,
      ]
    );

    const user = userResult.rows[0];

    await client.query(
      `INSERT INTO seeker_profiles
        (user_id, skills, location, cv_url, portfolio_url)
       VALUES ($1, $2, $3, NULL, $4)`,
      [
        user.id,
        cleanSkills,
        cleanLocation,
        cleanPortfolio || null,
      ]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    try {
      await sendTelegramMessage(
        telegramUser.id,
        `Welcome to EINSRA, ${cleanName}! Your Job Seeker registration is complete. You can now explore job opportunities in the Mini App.`
      );
    } catch (telegramError) {
      console.error("Seeker welcome message error:", telegramError.message);
    }

    return res.status(201).json({
      status: "success",
      registered: true,
      user,
      message: "Seeker registration completed.",
    });
  } catch (error) {
    if (client && transactionStarted) {
      await client.query("ROLLBACK").catch(() => {});
    }

    if (error.code === "23505") {
      return res.status(409).json({
        status: "error",
        message: "This Telegram account is already registered.",
      });
    }

    console.error("Seeker registration error:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to complete seeker registration.",
    });
  } finally {
    if (client) client.release();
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