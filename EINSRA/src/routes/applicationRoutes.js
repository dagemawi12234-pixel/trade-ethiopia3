
const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const telegramAuth = require("../middleware/telegramAuth");
const requireRole = require("../middleware/requireRole");
const { sendTelegramMessage } = require("../utils/telegramBot");
const supabase = require("../config/supabase");
const multer = require("multer");
const crypto = require("crypto");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

console.log("Application routes loaded!");

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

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
          a.applicant_name,
          a.applicant_contact,
          a.experience,
          a.portfolio_url,
          a.additional_info,
          a.cover_letter,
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




// Get employer's own jobs and application counts
router.get(
  "/employer/jobs",
  telegramAuth,
  requireRole("employer"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
          j.id,
          j.title,
          j.status AS job_status,
          j.deadline,
          j.created_at,
          COUNT(a.id)::int AS application_count,
          COUNT(a.id) FILTER (WHERE a.seen_at IS NULL)::int
            AS unread_count
         FROM jobs j
         JOIN companies c ON c.id = j.company_id
         LEFT JOIN applications a ON a.job_id = j.id
         WHERE c.owner_id = $1
         GROUP BY j.id
         ORDER BY j.created_at DESC`,
        [req.user.id]
      );

      res.json({
        status: "success",
        count: result.rows.length,
        jobs: result.rows,
      });
    } catch (error) {
      console.error("Get employer jobs error:", error.message);
      res.status(500).json({
        status: "error",
        message: "Unable to fetch employer jobs",
      });
    }
  }
);

// Get applications for one of the employer's own jobs
router.get(
  "/employer/jobs/:jobId/applications",
  telegramAuth,
  requireRole("employer"),
  async (req, res) => {
    try {
      const jobId = Number(req.params.jobId);

      if (!Number.isSafeInteger(jobId) || jobId <= 0) {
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
          a.applicant_name,
          a.applicant_contact,
          u.telegram_id,
          u.telegram_username,
          u.age,
          u.gender,
          a.experience,
          sp.cv_url AS general_cv_url,
          a.additional_cv_url,
          sp.portfolio_url AS general_portfolio_url,
          a.additional_portfolio_url,
          a.cover_letter,
          a.additional_info,
          a.seen_at,
          a.created_at
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN companies c ON c.id = j.company_id
         JOIN users u ON u.id = a.seeker_id
         LEFT JOIN seeker_profiles sp ON sp.user_id = u.id
         WHERE j.id = $1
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
        message: "Unable to fetch job applications",
      });
    }
  }
);

// Get all applications belonging to the employer's companies
router.get(
  "/employer/inbox",
  telegramAuth,
  requireRole("employer"),
  async (req, res) => {
    try {
    const result = await pool.query(
  `SELECT
    a.id AS application_id,
    a.job_id,
    j.title AS job_title,
    a.status,
    a.applicant_name,
    a.applicant_contact,
    u.telegram_id,
    u.telegram_username,
    u.age,
    u.gender,
    a.experience,
    sp.cv_url AS general_cv_url,
    a.additional_cv_url,
    sp.portfolio_url AS general_portfolio_url,
    a.additional_portfolio_url,
    a.cover_letter,
    a.additional_info,
    sp.skills,
    sp.location,
    a.seen_at,
    a.created_at
   FROM applications a
   JOIN jobs j ON j.id = a.job_id
   JOIN companies c ON c.id = j.company_id
   JOIN users u ON u.id = a.seeker_id
   LEFT JOIN seeker_profiles sp ON sp.user_id = u.id
   WHERE c.owner_id = $1
   ORDER BY a.created_at DESC`,
  [req.user.id]
);

const applications = await Promise.all(
  result.rows.map(async (application) => {
    const cvPath =
      application.additional_cv_url || application.general_cv_url;

    const portfolioPath =
      application.additional_portfolio_url ||
      application.general_portfolio_url;

    let cvSignedUrl = null;
    let portfolioSignedUrl = null;

 if (cvPath) {
  const { data, error } = await supabase.storage
    .from("einsra-cvs")
    .createSignedUrl(cvPath, 3600);

  if (error) {
    console.error("Applicant CV signed URL error:", error.message);
  } else {
    cvSignedUrl = data?.signedUrl || null;
  }
}

   if (portfolioPath) {
  portfolioSignedUrl = portfolioPath;
}
    return {
      ...application,
      cv_signed_url: cvSignedUrl,
      portfolio_signed_url: portfolioSignedUrl,
    };
  })
);
      res.json({
  status: "success",
  count: applications.length,
  applications,
});
    } catch (error) {
      console.error("Get employer inbox error:", error.message);
      res.status(500).json({
        status: "error",
        message: "Unable to fetch employer inbox",
      });
    }
  }
);

// Mark an employer's application as seen
router.patch(
  "/employer/:applicationId/seen",
  telegramAuth,
  requireRole("employer"),
  async (req, res) => {
    try {
      const applicationId = Number(req.params.applicationId);

      if (!Number.isSafeInteger(applicationId) || applicationId <= 0) {
        return res.status(400).json({
          status: "error",
          message: "Invalid application ID",
        });
      }

      const result = await pool.query(
        `UPDATE applications a
         SET seen_at = COALESCE(a.seen_at, NOW())
         FROM jobs j
         JOIN companies c ON c.id = j.company_id
         WHERE a.id = $1
           AND a.job_id = j.id
           AND c.owner_id = $2
         RETURNING a.id, a.job_id, a.seen_at`,
        [applicationId, req.user.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Application not found or access denied",
        });
      }

      res.json({
        status: "success",
        application: result.rows[0],
      });
    } catch (error) {
      console.error("Mark application seen error:", error.message);
      res.status(500).json({
        status: "error",
        message: "Unable to mark application as seen",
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

      if (!Number.isSafeInteger(applicationId) || applicationId <= 0) {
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

      // Confirm ownership and get the applicant's Telegram ID
      const applicant = await pool.query(
        `SELECT
          a.id,
          a.job_id,
          a.seeker_id,
          j.title AS job_title,
          u.telegram_id
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN companies c ON c.id = j.company_id
         JOIN users u ON u.id = a.seeker_id
         WHERE a.id = $1
           AND c.owner_id = $2`,
        [applicationId, req.user.id]
      );

      if (applicant.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Application not found or access denied",
        });
      }

      const result = await pool.query(
        `UPDATE applications
         SET status = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING id, job_id, seeker_id, status`,
        [status, applicationId]
      );

      const statusLabels = {
        shortlisted: "Accepted",
        rejected: "Rejected",
        hired: "Hired",
      };

      // Save an in-app notification; failure must not undo the status update
      try {
        await pool.query(
          `INSERT INTO notifications
             (user_id, application_id, title, message, type)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            applicant.rows[0].seeker_id,
            applicationId,
            `Application ${statusLabels[status]}`,
            `Your application for ${applicant.rows[0].job_title} has been ${statusLabels[status].toLowerCase()}.`,
            "application_status",
          ]
        );
      } catch (notificationError) {
        console.error(
          "Save in-app notification error:",
          notificationError.message
        );
      }

      // Notify applicant; notification failure must not undo the update
      if (applicant.rows[0].telegram_id) {
        try {
          await sendTelegramMessage(
            applicant.rows[0].telegram_id,
            `Your application status has been updated.\n\nJob: ${applicant.rows[0].job_title}\nStatus: ${statusLabels[status]}`
          );
        } catch (notificationError) {
          console.error(
            "Applicant notification failed:",
            notificationError.message
          );
        }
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
  upload.single("cv"),
  async (req, res) => {
    try {
      const jobId = Number(req.params.jobId);

      if (!Number.isSafeInteger(jobId) || jobId <= 0) {
        return res.status(400).json({
          status: "error",
          message: "Invalid job ID",
        });
      }

      const coverLetter = cleanText(req.body.cover_letter);
      const experience = cleanText(req.body.experience);
      const additionalCvUrl = cleanText(req.body.additional_cv_url);
      const additionalPortfolioUrl = cleanText(
        req.body.additional_portfolio_url
      );
      const additionalInfo = cleanText(req.body.additional_info);

      if (!coverLetter) {
        return res.status(400).json({
          status: "error",
          message: "Cover letter is required",
        });
      }

      if (
        coverLetter.length > 5000 ||
        experience.length > 5000 ||
        additionalInfo.length > 5000 ||
        additionalCvUrl.length > 2000 ||
        additionalPortfolioUrl.length > 2000
      ) {
        return res.status(400).json({
          status: "error",
          message: "One or more application fields are too long",
        });
      }

      if (
        (additionalCvUrl &&
          !/^https?:\/\/\S+$/i.test(additionalCvUrl)) ||
        (additionalPortfolioUrl &&
          !/^https?:\/\/\S+$/i.test(additionalPortfolioUrl))
      ) {
        return res.status(400).json({
          status: "error",
          message: "Additional file and portfolio links must be valid URLs",
        });
      }

      // Get applicant's saved profile
      const profile = await pool.query(
        `SELECT
           u.name,
           u.contact,
           u.telegram_id,
           u.telegram_username,
           u.age,
           u.gender,
           sp.cv_url,
           sp.portfolio_url
         FROM users u
         LEFT JOIN seeker_profiles sp ON sp.user_id = u.id
         WHERE u.id = $1`,
        [req.user.id]
      );

      if (profile.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Applicant profile not found",
        });
      }

      const applicant = profile.rows[0];

      if (!applicant.name || !applicant.contact) {
        return res.status(400).json({
          status: "error",
          message: "Please complete your name and phone number in your profile",
        });
      }

      // Check job availability
      const job = await pool.query(
        `SELECT
           j.id,
           j.title,
           j.deadline,
           u.telegram_id AS employer_telegram_id
         FROM jobs j
         JOIN companies c ON c.id = j.company_id
         JOIN users u ON u.id = c.owner_id
         WHERE j.id = $1
           AND j.status = 'published'
           AND c.verification_status = 'verified'
           AND (j.deadline IS NULL OR j.deadline >= CURRENT_DATE)`,
        [jobId]
      );

      if (job.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Job not found, expired, or not available",
        });
      }

      let applicationCvPath = additionalCvUrl || null;

      if (req.file) {
        const isPdf =
          req.file.mimetype === "application/pdf" &&
          req.file.originalname.toLowerCase().endsWith(".pdf");

        if (!isPdf) {
          return res.status(400).json({
            status: "error",
            message: "Only PDF files are allowed",
          });
        }

        applicationCvPath = `applicants/${req.user.id}/${crypto.randomUUID()}.pdf`;

        const { error: uploadError } = await supabase.storage
          .from("einsra-cvs")
          .upload(applicationCvPath, req.file.buffer, {
            contentType: "application/pdf",
            upsert: false,
          });

        if (uploadError) {
          throw uploadError;
        }
      }
      // Save application with profile information
      const result = await pool.query(
        `INSERT INTO applications (
           job_id,
           seeker_id,
           cv_url,
           message,
           applicant_name,
           applicant_contact,
           telegram_username,
           experience,
           portfolio_url,
           additional_info,
           cover_letter,
           additional_cv_url,
           additional_portfolio_url
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING id, job_id, seeker_id, applicant_name,
                   applicant_contact, status, created_at`,
        [
          jobId,
          req.user.id,
          applicant.cv_url,
          coverLetter,
          applicant.name,
          applicant.contact,
          applicant.telegram_username,
          experience || null,
          applicant.portfolio_url,
          additionalInfo || null,
          coverLetter,
          applicationCvPath,
          additionalPortfolioUrl || null,
        ]
      );

      // Notify employer on Telegram
      const employerTelegramId = job.rows[0].employer_telegram_id;

      if (employerTelegramId) {
        try {
          await sendTelegramMessage(
            employerTelegramId,
            `New Job Application Received!\n\nJob: ${job.rows[0].title}\nApplicant: ${applicant.name}\nApplication ID: ${result.rows[0].id}\n\nPlease open your employer dashboard to review the application.`
          );
        } catch (notificationError) {
          console.error(
            "Employer notification failed:",
            notificationError.message
          );
        }
      }

      return res.status(201).json({
        status: "success",
        message: "Your application has been submitted successfully",
        application: result.rows[0],
      });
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


// Get notifications for the authenticated seeker
router.get(
  "/notifications",
  telegramAuth,
  requireRole("seeker"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT id, application_id, title, message, type, is_read, created_at
         FROM notifications
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 100`,
        [req.user.id]
      );

      res.json({
        status: "success",
        notifications: result.rows,
        unreadCount: result.rows.filter((item) => !item.is_read).length,
      });
    } catch (error) {
      console.error("Get seeker notifications error:", error.message);
      res.status(500).json({
        status: "error",
        message: "Unable to fetch notifications",
      });
    }
  }
);

// Mark one of the seeker's notifications as read
router.patch(
  "/notifications/:id/read",
  telegramAuth,
  requireRole("seeker"),
  async (req, res) => {
    try {
      const notificationId = Number(req.params.id);

      if (!Number.isSafeInteger(notificationId) || notificationId <= 0) {
        return res.status(400).json({
          status: "error",
          message: "Invalid notification ID",
        });
      }

      const result = await pool.query(
        `UPDATE notifications
         SET is_read = TRUE
         WHERE id = $1 AND user_id = $2
         RETURNING id, is_read`,
        [notificationId, req.user.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Notification not found",
        });
      }

      res.json({
        status: "success",
        notification: result.rows[0],
      });
    } catch (error) {
      console.error("Mark notification read error:", error.message);
      res.status(500).json({
        status: "error",
        message: "Unable to update notification",
      });
    }
  }
);
module.exports = router;