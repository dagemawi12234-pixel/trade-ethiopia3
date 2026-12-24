const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const telegramAuth = require("../middleware/telegramAuth");
const requireRole = require("../middleware/requireRole");

// Get the authenticated employer's own company
router.get(
  "/mine",
  telegramAuth,
  requireRole("employer"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT id, name, details, verification_status, created_at
         FROM companies
         WHERE owner_id = $1
         ORDER BY created_at DESC
         LIMIT 1`,
        [req.user.id]
      );

      res.json({
        status: "success",
        company: result.rows[0] || null,
      });
    } catch (error) {
      console.error("Get employer company error:", error.message);
      res.status(500).json({
        status: "error",
        message: "Unable to fetch your company",
      });
    }
  }
);
// Get all verified companies (public)
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, name, details, verification_status, created_at
      FROM companies
      WHERE verification_status = 'verified'
      ORDER BY created_at DESC
    `);

    res.json({
      status: "success",
      count: result.rows.length,
      companies: result.rows,
    });
  } catch (error) {
    console.error("Get companies error:", error.message);
    res.status(500).json({
      status: "error",
      message: "Unable to fetch companies",
    });
  }
});

// Register company (verified Telegram employer only)
router.post(
  "/",
  telegramAuth,
  requireRole("employer"),
  async (req, res) => {
    try {
      const { name, details } = req.body;

      if (!name || typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          status: "error",
          message: "Company name is required",
        });
      }

      if (name.trim().length > 200) {
        return res.status(400).json({
          status: "error",
          message: "Company name must be 200 characters or fewer",
        });
      }

      if (details !== undefined && typeof details !== "string") {
        return res.status(400).json({
          status: "error",
          message: "Company details must be text",
        });
      }

      const result = await pool.query(
        `INSERT INTO companies (owner_id, name, details)
         VALUES ($1, $2, $3)
         RETURNING id, owner_id, name, details,
                   verification_status, created_at`,
        [req.user.id, name.trim(), details?.trim() || null]
      );

      res.status(201).json({
        status: "success",
        message: "Company submitted for admin verification",
        company: result.rows[0],
      });
    } catch (error) {
      console.error("Company registration error:", error.message);
      res.status(500).json({
        status: "error",
        message: "Unable to register company",
      });
    }
  }
);

module.exports = router;