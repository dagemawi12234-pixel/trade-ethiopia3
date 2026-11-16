const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const telegramAuth = require("../middleware/telegramAuth");
const requireRole = require("../middleware/requireRole");
const { sendTelegramMessage } = require("../utils/telegramBot");
console.log("Application routes loaded!");

// Get current seeker's applications
router.get(
  "/mine",
  telegramAuth,
  requireRole("seeker"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
          a.id,
          a.job_id,
          a.status,
          a.message,
          a.created_at,
          j.title AS job_title,
          j.location,
          c.name AS company_name
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN companies c ON c.id = j.company_id
         WHERE a.seeker_id = $1
         ORDER BY a.created_at DESC`,
        [req.user.id]
      );

      res.json({
        status: "success",
        count: result.rows.length,
        applications: result.rows,
      });
    } catch (error) {
      console.error("Get applications error:", error.message);
      res.status(500).json({
        status: "error",
        message: "Unable to fetch applications",
      });
    }
  }
);

// Get applications for employer's own job
router.get(
  "/employer/jobs/:jobId/applications",
  telegramAuth,
  requireRole("employer"),
  async (req, res) => {
    try {
      const jobId = Number(req.params.jobId);

      if (!Number.isInteger(jobId) || jobId <= 0) {
        return res.status(400).json({
          status: "error",
          message: "Invalid job ID",
        });
      }

      const result = await pool.query(
        `SELECT
          a.id AS application_id,
          a.job_id,
          a.status,
          a.message,
          a.cv_url,
          a.created_at,
          u.id AS seeker_id,
          u.name AS applicant_name,
          u.contact
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN companies c ON c.id = j.company_id
         JOIN users u ON u.id = a.seeker_id
         WHERE a.job_id = $1
           AND c.owner_id = $2
         ORDER BY a.created_at DESC`,
        [jobId, req.user.id]
      );

      res.json({
        status: "success",
        count: result.rows.length,
        applications: result.rows,
      });
    } catch (error) {
      console.error("Get employer applications error:", error.message);
      res.status(500).json({
        status: "error",
        message: "Unable to fetch applications",
      });
    }
  }
);

// Update applicant status (employer only)
router.patch(
  "/employer/:applicationId/status",
  telegramAuth,
  requireRole("employer"),
  async (req, res) => {
    try {
      const applicationId = Number(req.params.applicationId);
      const { status } = req.body;

      const allowedStatuses = ["shortlisted", "rejected", "hired"];

      if (!Number.isInteger(applicationId) || applicationId <= 0) {
        return res.status(400).json({
          status: "error",
          message: "Invalid application ID",
        });
      }

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          status: "error",
          message: "Invalid application status",
        });
      }

      const result = await pool.query(
        `UPDATE applications a
         SET status = $1, updated_at = NOW()
         FROM jobs j, companies c
         WHERE a.id = $2
           AND a.job_id = j.id
           AND j.company_id = c.id
           AND c.owner_id = $3
         RETURNING a.id, a.job_id, a.seeker_id, a.status`,
        [status, applicationId, req.user.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Application not found or access denied",
        });
      }

      res.json({
        status: "success",
        message: "Application status updated successfully",
        application: result.rows[0],
      });
    } catch (error) {
      console.error("Update application status error:", error.message);
      res.status(500).json({
        status: "error",
        message: "Unable to update application status",
      });
    }
  }
);

// Apply for a job
router.post(
  "/:jobId",
  telegramAuth,
  requireRole("seeker"),
  async (req, res) => {
    try {
      const jobId = Number(req.params.jobId);
      const { message } = req.body;

      if (!Number.isInteger(jobId) || jobId <= 0) {
        return res.status(400).json({
          status: "error",
          message: "Invalid job ID",
        });
      }

      if (
        message !== undefined &&
        (typeof message !== "string" || message.length > 2000)
      ) {
        return res.status(400).json({
          status: "error",
          message: "Application message must be 2000 characters or fewer",
        });
      }

      const job = await pool.query(
  `SELECT
     j.id,
     j.title,
     u.telegram_id AS employer_telegram_id
   FROM jobs j
   JOIN companies c ON c.id = j.company_id
   JOIN users u ON u.id = c.owner_id
   WHERE j.id = $1
     AND j.status = 'published'`,
  [jobId]
);

      if (job.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Job not found or not available",
        });
      }

      const profile = await pool.query(
        `SELECT cv_url FROM seeker_profiles
         WHERE user_id = $1`,
        [req.user.id]
      );

      const result = await pool.query(
        `INSERT INTO applications (job_id, seeker_id, cv_url, message)
         VALUES ($1, $2, $3, $4)
         RETURNING id, job_id, seeker_id, cv_url, message, status, created_at`,
        [
          jobId,
          req.user.id,
          profile.rows[0]?.cv_url || null,
          message?.trim() || null,
        ]
      );

  // Notify the employer on Telegram
const employerTelegramId = job.rows[0].employer_telegram_id;

if (employerTelegramId) {
  try {
    await sendTelegramMessage(
      employerTelegramId,
      `New Job Application Received!\n\nJob: ${job.rows[0].title}\nApplicant: ${req.user.name}\nApplication ID: ${result.rows[0].id}\n\nPlease open your employer dashboard to review the application.`
    );
  } catch (notificationError) {
    console.error(
      "Employer notification failed:",
      notificationError.message
    );
  }
}


    } catch (error) {
      if (error.code === "23505") {
        return res.status(409).json({
          status: "error",
          message: "You have already applied for this job",
        });
      }

      console.error("Apply for job error:", error.message);
      res.status(500).json({
        status: "error",
        message: "Unable to submit application",
      });
    }
  }
);

module.exports = router;