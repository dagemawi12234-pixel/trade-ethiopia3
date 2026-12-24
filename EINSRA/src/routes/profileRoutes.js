const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const telegramAuth = require("../middleware/telegramAuth");
const requireRole = require("../middleware/requireRole");
const multer = require("multer");
const crypto = require("crypto");
const supabase = require("../config/supabase");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Upload applicant CV to private Supabase Storage
router.post(
  "/cv",
  telegramAuth,
  requireRole("seeker"),
  upload.single("cv"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          status: "error",
          message: "Please select a PDF file",
        });
      }

      const isPdf =
        req.file.mimetype === "application/pdf" &&
        req.file.originalname.toLowerCase().endsWith(".pdf");

      if (!isPdf) {
        return res.status(400).json({
          status: "error",
          message: "Only PDF files are allowed",
        });
      }

      const filePath = `applicants/${req.user.id}/${crypto.randomUUID()}.pdf`;

      const { error: uploadError } = await supabase.storage
        .from("einsra-cvs")
        .upload(filePath, req.file.buffer, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        throw uploadError;
      }

      await pool.query(
        `INSERT INTO seeker_profiles (user_id, cv_url)
         VALUES ($1, $2)
         ON CONFLICT (user_id)
         DO UPDATE SET cv_url = EXCLUDED.cv_url, updated_at = NOW()`,
        [req.user.id, filePath]
      );

      res.json({
        status: "success",
        message: "CV uploaded successfully",
      });
    } catch (error) {
      console.error("CV upload error:", error.message);
      res.status(500).json({
        status: "error",
        message: "Unable to upload CV",
      });
    }
  }
);

// Get current user's profile
router.get("/", telegramAuth, requireRole("seeker", "employer", "admin"), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        u.id,
        u.telegram_id,
        u.telegram_username,
        u.role,
        u.name,
        u.contact,
        u.age,
        u.gender,
        u.status,
        sp.skills,
        sp.location,
        sp.cv_url,
        sp.portfolio_url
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
router.put("/", telegramAuth, requireRole("seeker", "admin"), async (req, res) => {
  const {
    name,
    contact,
    age,
    gender,
    skills,
    location,
    portfolio_url,
  } = req.body;
  if (req.user.role === "admin") {
    if (
      Object.keys(req.body).some((key) => !["name", "contact"].includes(key)) ||
      (name !== undefined &&
        (typeof name !== "string" || !name.trim() || name.trim().length > 150)) ||
      (contact !== undefined &&
        (typeof contact !== "string" || contact.length > 100))
    ) {
      return res.status(400).json({
        status: "error",
        message: "Admins can only update name and contact",
      });
    }
  }

  if (
    (name !== undefined &&
      (typeof name !== "string" || !name.trim() || name.trim().length > 150)) ||
    (contact !== undefined &&
      (typeof contact !== "string" || contact.length > 100)) ||
    (age !== undefined &&
      (!Number.isInteger(age) || age < 1 || age > 120)) ||
    (gender !== undefined &&
      (typeof gender !== "string" || gender.length > 30)) ||
    (skills !== undefined && typeof skills !== "string") ||
    (location !== undefined &&
      (typeof location !== "string" || location.length > 150)) ||
    (portfolio_url !== undefined &&
      (typeof portfolio_url !== "string" || portfolio_url.length > 2000))
  ) {
    return res.status(400).json({
      status: "error",
      message: "Invalid profile information",
    });
  }

  try {
    const client = await pool.connect();

    try {
      await client.query(
        req.user.role === "admin"
          ? `UPDATE users
             SET name = COALESCE($1, name),
                 contact = COALESCE($2, contact),
                 updated_at = NOW()
             WHERE id = $3`
          : `UPDATE users
             SET name = COALESCE($1, name),
                 contact = COALESCE($2, contact),
                 age = COALESCE($3, age),
                 gender = COALESCE($4, gender),
                 updated_at = NOW()
             WHERE id = $5`,
        req.user.role === "admin"
          ? [
              name === undefined ? null : name.trim(),
              contact === undefined ? null : contact.trim(),
              req.user.id,
            ]
          : [
              name === undefined ? null : name.trim(),
              contact === undefined ? null : contact.trim(),
              age ?? null,
              gender === undefined ? null : gender.trim(),
              req.user.id,
            ]
      );

      if (req.user.role === "seeker") {
      await client.query(
        `INSERT INTO seeker_profiles
          (user_id, skills, location, portfolio_url)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id)
         DO UPDATE SET
           skills = COALESCE(EXCLUDED.skills, seeker_profiles.skills),
           location = COALESCE(EXCLUDED.location, seeker_profiles.location),
           portfolio_url = COALESCE(EXCLUDED.portfolio_url, seeker_profiles.portfolio_url),
           updated_at = NOW()`,
        [
          req.user.id,
          skills ?? null,
          location ?? null,
          portfolio_url ?? null,
        ]
      );
      }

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