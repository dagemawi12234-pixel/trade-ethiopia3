const express = require("express");
const pool = require("../config/db");
const telegramAuth = require("../middleware/telegramAuth");
const requireRole = require("../middleware/requireRole");
const { publishJobToChannel, editJobChannelMessage, deleteTelegramChannelMessage } = require("../utils/telegramBot");

function isValidContentSections(value) {
  if (value === undefined || value === null) return true;
  if (typeof value !== "object" || Array.isArray(value)) return false;

  const textFields = ["responsibilities", "requirements", "benefits"];

  if (textFields.some((key) => typeof value[key] !== "string")) {
    return false;
  }

  if (!Array.isArray(value.other)) return false;

  return value.other.every((section) =>
    section &&
    typeof section === "object" &&
    !Array.isArray(section) &&
    typeof section.id === "string" &&
    typeof section.title === "string" &&
    section.title.trim().length > 0 &&
    typeof section.content === "string"
  );
}
const router = express.Router();

// All admin routes require an authenticated admin account.
router.use(telegramAuth, requireRole("admin"));

// GET all companies
router.get("/companies", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        companies.id,
        companies.name,
        companies.details,
        companies.verification_status,
        companies.created_at,
        users.id AS owner_id,
        users.name AS owner_name,
        users.telegram_id AS owner_telegram_id,
        users.contact AS owner_contact
      FROM companies
      JOIN users ON companies.owner_id = users.id
      ORDER BY
        CASE companies.verification_status
          WHEN 'pending' THEN 1
          WHEN 'verified' THEN 2
          WHEN 'rejected' THEN 3
        END,
        companies.created_at DESC
    `);

    return res.json({
      status: "success",
      count: result.rows.length,
      companies: result.rows,
    });
  } catch (error) {
    console.error("Admin get companies error:", error.message);

    return res.status(500).json({
      status: "error",
      message: "Unable to retrieve companies",
    });
  }
});

// UPDATE company verification status
router.patch("/companies/:id/verification", async (req, res) => {
  try {
    const { id } = req.params;
    const { verification_status } = req.body;

    if (!/^[1-9]\d*$/.test(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid company ID",
      });
    }

    if (!["verified", "rejected"].includes(verification_status)) {
      return res.status(400).json({
        status: "error",
        message: "Verification status must be verified or rejected",
      });
    }

    const result = await pool.query(
      `UPDATE companies
       SET verification_status = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING id, name, verification_status, updated_at`,
      [verification_status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "Company not found",
      });
    }

    return res.json({
      status: "success",
      message: verification_status === "verified"
        ? "Company verified successfully"
        : "Company rejected successfully",
      company: result.rows[0],
    });
  } catch (error) {
    console.error("Admin company verification error:", error.message);

    return res.status(500).json({
      status: "error",
      message: "Unable to update company verification",
    });
  }
});

// ===============================
// ADMIN USER MANAGEMENT
// ===============================

// GET all users
router.get("/users", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        u.id,
        u.telegram_id,
        u.telegram_username,
        u.name,
        u.contact,
        u.role,
        u.status,
        u.created_at,
        c.name AS company_name,
        c.verification_status AS company_verification_status
      FROM users u
      LEFT JOIN companies c ON c.owner_id = u.id
      ORDER BY u.created_at DESC
    `);

    return res.json({
      status: "success",
      count: result.rows.length,
      users: result.rows,
    });
  } catch (error) {
    console.error("Admin get users error:", error.message);
    return res.status(500).json({
      status: "error",
      message: "Unable to retrieve users",
    });
  }
});

// UPDATE user role
router.patch("/users/:id/role", async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!/^[1-9]\d*$/.test(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid user ID",
      });
    }

    if (!["seeker", "employer", "admin"].includes(role)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid user role",
      });
    }

    if (String(req.user.id) === id && role !== "admin") {
      return res.status(403).json({
        status: "error",
        message: "You cannot remove your own admin role",
      });
    }

    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(814205)");

    const target = await client.query(
      `SELECT id, role, status
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (target.rows.length === 0 || target.rows[0].status !== "active") {
      await client.query("ROLLBACK");
      return res.status(404).json({
        status: "error",
        message: "Active user not found",
      });
    }

    if (
      target.rows[0].role === "admin" &&
      role !== "admin"
    ) {
      const admins = await client.query(
        `SELECT COUNT(*)::int AS total
         FROM users
         WHERE role = 'admin' AND status = 'active'`
      );

      if (admins.rows[0].total <= 1) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          status: "error",
          message: "At least one active admin must remain",
        });
      }
    }

    const result = await client.query(
      `UPDATE users
       SET role = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, name, role, status`,
      [role, id]
    );

    await client.query("COMMIT");

    return res.json({
      status: "success",
      message: "User role updated successfully",
      user: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Admin update user role error:", error.message);
    return res.status(500).json({
      status: "error",
      message: "Unable to update user role",
    });
  } finally {
    client.release();
  }
});

// UPDATE user status
router.patch("/users/:id/status", async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!/^[1-9]\d*$/.test(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid user ID",
      });
    }

    if (!["active", "suspended", "deleted"].includes(status)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid user status",
      });
    }

    if (String(req.user.id) === id && status !== "active") {
      return res.status(403).json({
        status: "error",
        message: "You cannot suspend or delete your own account",
      });
    }

    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(814205)");

    const target = await client.query(
      `SELECT id, role, status
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (target.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        status: "error",
        message: "User not found",
      });
    }

    if (
      target.rows[0].role === "admin" &&
      target.rows[0].status === "active" &&
      status !== "active"
    ) {
      const admins = await client.query(
        `SELECT COUNT(*)::int AS total
         FROM users
         WHERE role = 'admin' AND status = 'active'`
      );

      if (admins.rows[0].total <= 1) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          status: "error",
          message: "At least one active admin must remain",
        });
      }
    }

    const result = await client.query(
      `UPDATE users
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, name, role, status`,
      [status, id]
    );

    await client.query("COMMIT");

    return res.json({
      status: "success",
      message: "User status updated successfully",
      user: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Admin update user status error:", error.message);
    return res.status(500).json({
      status: "error",
      message: "Unable to update user status",
    });
  } finally {
    client.release();
  }
});

// GET all jobs for admin
router.get("/jobs", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT jobs.*, companies.name AS company_name,
             companies.verification_status
      FROM jobs
      JOIN companies ON jobs.company_id = companies.id
      ORDER BY jobs.created_at DESC
    `);

    return res.json({
      status: "success",
      count: result.rows.length,
      jobs: result.rows,
    });
  } catch (error) {
    console.error("Admin get jobs error:", error.message);
    return res.status(500).json({
      status: "error",
      message: "Unable to retrieve jobs",
    });
  }
});

// CREATE a job for a verified company
router.post("/jobs", async (req, res) => {
  try {
    const {

      company_id,
      title,
      description,
      category,
      location,
      work_type,
      salary_optional,
      deadline,
      required_experience,
      education,
      qualifications,
             gender_needed,
vacancies,
salary_type,
skills,
work_address,
      content_sections,
    } = req.body;

    if (!company_id || !/^[1-9]\d*$/.test(String(company_id))) {
      return res.status(400).json({
        status: "error",
        message: "A valid company ID is required",
      });
    }

    if (
      typeof title !== "string" || !title.trim() ||
      typeof description !== "string" || !description.trim()
    ) {
      return res.status(400).json({
        status: "error",
        message: "Job title and description are required",
      });
    }

    if (title.trim().length > 200) {
      return res.status(400).json({
        status: "error",
        message: "Job title must be 200 characters or fewer",
      });
    }

    const optionalFields = {
      category,
      location,
      work_type,
      salary_optional,
      required_experience,
      education,
      qualifications,
    };

    for (const [field, value] of Object.entries(optionalFields)) {
      if (value !== undefined && value !== null && typeof value !== "string") {
        return res.status(400).json({
          status: "error",
          message: `${field} must be text`,
        });
      }
    }

    if (deadline !== undefined && deadline !== null && deadline !== "") {
      if (
        typeof deadline !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(deadline) ||
        new Date(`${deadline}T00:00:00.000Z`).toISOString().slice(0, 10) !== deadline
      ) {
        return res.status(400).json({
          status: "error",
          message: "Deadline must be a valid YYYY-MM-DD date",
        });
      }
    }

    if (!isValidContentSections(content_sections)) {

      return res.status(400).json({

        status: "error",

        message: "Invalid job content sections",

      });

    }

    const company = await pool.query(
      `SELECT id FROM companies
       WHERE id = $1 AND verification_status = 'verified'`,
      [company_id]
    );

    if (company.rows.length === 0) {
      return res.status(400).json({
        status: "error",
        message: "Only verified companies can receive new jobs",
      });
    }

    const result = await pool.query(
      `INSERT INTO jobs (
        company_id, title, description, category, location,
        work_type, salary_optional, deadline, required_experience,
        education, qualifications, gender_needed, vacancies,
        salary_type, skills, work_address, content_sections, status
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9,
        $10, $11, $12, $13, $14, $15, $16, $17, 'draft'
      )
      RETURNING *`,
      [
        company_id,
        title.trim(),
        description.trim(),
        category?.trim() || null,
        location?.trim() || null,
        work_type?.trim() || null,
        salary_optional?.trim() || null,
        deadline || null,
        required_experience?.trim() || null,
        education?.trim() || null,
        qualifications?.trim() || null,
        gender_needed?.trim() || null,
        vacancies === undefined || vacancies === null || vacancies === ""
          ? null
          : Number(vacancies),
        salary_type?.trim() || null,
        skills?.trim() || null,
        work_address?.trim() || null,
        JSON.stringify(content_sections || { responsibilities: "", requirements: "", benefits: "", other: [] }),
      ]
    );

    return res.status(201).json({
      status: "success",
      message: "Job created as draft",
      job: result.rows[0],
    });
  } catch (error) {
    console.error("Admin create job error:", error.message);
    return res.status(500).json({
      status: "error",
      message: "Unable to create job",
    });
  }
});

// UPDATE an existing draft or published job
router.patch("/jobs/:id", async (req, res) => {
  let client;
  let transactionStarted = false;
  let currentJob = null;
  let updatedJob = null;
  let telegramUpdateAttempted = false;

  try {
    const { id } = req.params;
    const {
      company_id,
      title,
      description,
      category,
      location,
      work_type,
      salary_optional,
      deadline,
      required_experience,
      education,
      qualifications,
      gender_needed,
      vacancies,
      salary_type,
      skills,
      work_address,
      content_sections,
    } = req.body;

    if (!/^[1-9]\d*$/.test(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid job ID",
      });
    }

    if (
      !company_id ||
      !/^[1-9]\d*$/.test(String(company_id)) ||
      typeof title !== "string" ||
      !title.trim() ||
      typeof description !== "string" ||
      !description.trim()
    ) {
      return res.status(400).json({
        status: "error",
        message: "Valid company ID, job title and description are required",
      });
    }

    if (!isValidContentSections(content_sections)) {

      return res.status(400).json({

        status: "error",

        message: "Invalid job content sections",

      });

    }

    client = await pool.connect();
    await client.query("BEGIN");
    transactionStarted = true;

    const currentResult = await client.query(
      `SELECT jobs.*, companies.name AS company_name,
              companies.verification_status
       FROM jobs
       JOIN companies ON companies.id = jobs.company_id
       WHERE jobs.id = $1
       FOR UPDATE OF jobs`,
      [id]
    );

    if (currentResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(404).json({
        status: "error",
        message: "Job not found",
      });
    }

    currentJob = currentResult.rows[0];

    if (!["draft", "published"].includes(currentJob.status)) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(400).json({
        status: "error",
        message: "Only draft or published jobs can be edited",
      });
    }

    const company = await client.query(
      `SELECT id FROM companies
       WHERE id = $1 AND verification_status = 'verified'`,
      [company_id]
    );

    if (company.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(400).json({
        status: "error",
        message: "Only verified companies can receive jobs",
      });
    }

    if (
      currentJob.status === "published" &&
      !currentJob.telegram_message_id
    ) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(409).json({
        status: "error",
        message: "Published job has no Telegram message ID",
      });
    }

    const result = await client.query(
      `UPDATE jobs SET
        company_id = $1,
        title = $2,
        description = $3,
        category = $4,
        location = $5,
        work_type = $6,
        salary_optional = $7,
        deadline = $8,
        required_experience = $9,
        education = $10,
        qualifications = $11,
        gender_needed = $12,
        vacancies = $13,
        salary_type = $14,
        skills = $15,
        work_address = $16,
        content_sections = $17,
        updated_at = NOW()
       WHERE id = $18 AND status IN ('draft', 'published')
       RETURNING *`,
      [
        company_id,
        title.trim(),
        description.trim(),
        category?.trim() || null,
        location?.trim() || null,
        work_type?.trim() || null,
        salary_optional?.trim() || null,
        deadline || null,
        required_experience?.trim() || null,
        education?.trim() || null,
        qualifications?.trim() || null,
        gender_needed?.trim() || null,
        vacancies === undefined || vacancies === null || vacancies === ""
          ? null
          : Number(vacancies),
        salary_type?.trim() || null,
        skills?.trim() || null,
        work_address?.trim() || null,
        JSON.stringify(content_sections ?? currentJob.content_sections ?? { responsibilities: "", requirements: "", benefits: "", other: [] }),
        id,
      ]
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(404).json({
        status: "error",
        message: "Job not found",
      });
    }

    const updatedJobResult = await client.query(
      `SELECT jobs.*, companies.name AS company_name
       FROM jobs
       JOIN companies ON companies.id = jobs.company_id
       WHERE jobs.id = $1`,
      [id]
    );

    updatedJob = updatedJobResult.rows[0];

    if (currentJob.status === "published") {
      telegramUpdateAttempted = true;
      await editJobChannelMessage(
        currentJob.telegram_message_id,
        updatedJob
      );
    }

    await client.query("COMMIT");
    transactionStarted = false;

    return res.json({
      status: "success",
      message: currentJob.status === "published"
        ? "Published job and Telegram channel post updated successfully"
        : "Draft job updated successfully",
      job: updatedJob,
    });
  } catch (error) {
    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
        transactionStarted = false;
      } catch (rollbackError) {
        console.error("Admin update job rollback error:", rollbackError.message);
      }
    }

    if (telegramUpdateAttempted && currentJob && updatedJob) {
      try {
        const stateResult = await pool.query(
          `SELECT jobs.*, companies.name AS company_name
           FROM jobs
           JOIN companies ON companies.id = jobs.company_id
           WHERE jobs.id = $1`,
          [currentJob.id]
        );

        const storedJob = stateResult.rows[0];

        const telegramFields = [
          "id",
          "title",
          "company_name",
          "location",
          "work_type",
          "deadline",
        ];

        const matchesOriginal = storedJob &&
          telegramFields.every((field) =>
            (storedJob[field] ?? null) === (currentJob[field] ?? null)
          );

        const matchesUpdated = storedJob &&
          telegramFields.every((field) =>
            (storedJob[field] ?? null) === (updatedJob[field] ?? null)
          );

        if (matchesUpdated) {
          console.error(
            "Telegram compensation skipped: database contains the updated job data."
          );
        } else if (matchesOriginal) {
          await editJobChannelMessage(
            currentJob.telegram_message_id,
            currentJob
          );
          console.error("Telegram post restored to the original job data.");
        } else {
          console.error(
            "Telegram compensation skipped: database state matches neither the original nor updated Telegram fields."
          );
        }
      } catch (compensationError) {
        console.error(
          "Telegram compensation/reconciliation error:",
          compensationError.message
        );
      }
    }

    console.error("Admin update job error:", error.message);
    return res.status(500).json({
      status: "error",
      message: "Unable to update job",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
});
// POST /jobs/:id/publish - Publish a job to the Telegram channel
router.post("/jobs/:id/publish", async (req, res) => {
  let client;
  let transactionStarted = false;
  let telegramMessageId = null;
  let jobId;

  try {
    const { id } = req.params;
    jobId = id;

    if (!/^[1-9]\d*$/.test(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid job ID",
      });
    }

client = await pool.connect();
    await client.query("BEGIN");
    transactionStarted = true;

    const result = await client.query(
      `SELECT
         jobs.*,
         companies.name AS company_name,
         companies.verification_status
       FROM jobs
       JOIN companies ON companies.id = jobs.company_id
       WHERE jobs.id = $1
       FOR UPDATE OF jobs`,
      [id]
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(404).json({
        status: "error",
        message: "Job not found",
      });
    }

    const job = result.rows[0];

    if (job.status !== "draft") {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(400).json({
        status: "error",
        message: "Only draft jobs can be published",
      });
    }

    if (job.verification_status !== "verified") {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(400).json({
        status: "error",
        message: "Company must be verified before publishing",
      });
    }

    const detailsUrl =
      `https://t.me/einsra_bot?startapp=job_${job.id}`;

    const telegramMessage = await publishJobToChannel(job, detailsUrl);
    telegramMessageId = telegramMessage.message_id;

    if (!telegramMessageId) {
      throw new Error("Telegram did not return a message ID");
    }

    const update = await client.query(
      `UPDATE jobs
       SET status = 'published',
           telegram_message_id = $1,
           published_at = NOW(),
           updated_at = NOW()
       WHERE id = $2 AND status = 'draft'
       RETURNING *`,
      [telegramMessageId, id]
    );

    if (update.rows.length === 0) {
      throw new Error("Published job could not be updated in the database");
    }

    await client.query("COMMIT");
    transactionStarted = false;

    return res.json({
      status: "success",
      message: "Job published to Telegram channel successfully",
      job: update.rows[0],
    });
  } catch (error) {
    let rollbackConfirmed = !transactionStarted;

    if (transactionStarted && client) {
      try {
        await client.query("ROLLBACK");
        rollbackConfirmed = true;
      } catch (rollbackError) {
        console.error("Publish rollback failed:", rollbackError.message);
      }
      transactionStarted = false;
    }

    if (telegramMessageId && rollbackConfirmed) {
      try {
        const currentJob = await pool.query(
          "SELECT status, telegram_message_id FROM jobs WHERE id = $1",
          [jobId]
        );

        const jobIsStillDraft =
          currentJob.rows.length > 0 &&
          currentJob.rows[0].status === "draft" &&
          !currentJob.rows[0].telegram_message_id;

        if (jobIsStillDraft) {
          await deleteTelegramChannelMessage(telegramMessageId);
        } else {
          console.error(
            "Telegram cleanup skipped because database publish state is not confirmed as draft."
          );
        }
      } catch (cleanupError) {
        console.error(
          "Telegram publish compensation failed:",
          cleanupError.message
        );
      }
    }

    console.error("Publish job error:", error.message);

    return res.status(500).json({
      status: "error",
      message: "Publish could not be confirmed. Check the job status and Telegram channel before retrying.",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
});


router.delete("/jobs/:id", async (req, res) => {
  let client;
  let transactionStarted = false;
  let telegramDeleted = false;
  let jobId;

  try {
    const { id } = req.params;
    jobId = id;

    if (!/^[1-9]\d*$/.test(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid job ID",
      });
    }

    client = await pool.connect();
    await client.query("BEGIN");
    transactionStarted = true;

    const result = await client.query(
      `SELECT id, status, telegram_message_id
       FROM jobs
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        status: "error",
        message: "Job not found",
      });
    }

    const job = result.rows[0];

    const applications = await client.query(
      `SELECT COUNT(*)::int AS total
       FROM applications
       WHERE job_id = $1`,
      [id]
    );

    if (applications.rows[0].total > 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(409).json({
        status: "error",
        message: "This job has applications and cannot be deleted",
      });
    }

    if (job.status === "published" && !job.telegram_message_id) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(409).json({
        status: "error",
        message: "Published job has no Telegram message ID; deletion was blocked",
      });
    }

    if (job.telegram_message_id) {
      await deleteTelegramChannelMessage(job.telegram_message_id);
      telegramDeleted = true;
    }

    await client.query("DELETE FROM jobs WHERE id = $1", [id]);

    await client.query("COMMIT");
    transactionStarted = false;

    return res.json({
      status: "success",
      message: "Job deleted successfully",
      deleted_job_id: id,
    });
  } catch (error) {
    let rollbackConfirmed = !transactionStarted;

    if (transactionStarted && client) {
      try {
        await client.query("ROLLBACK");
        rollbackConfirmed = true;
      } catch (rollbackError) {
        console.error("Delete rollback failed:", rollbackError.message);
      }
      transactionStarted = false;
    }

    if (telegramDeleted && rollbackConfirmed && client && jobId) {
      try {
        const currentJob = await pool.query(
          "SELECT id, status, telegram_message_id FROM jobs WHERE id = $1",
          [jobId]
        );

        if (currentJob.rows.length === 0) {
          console.error(
            "Telegram post was deleted, and the database job is also absent."
          );
        } else {
          console.error(
            "Telegram post was deleted but the database job remains:",
            error.message
          );
        }
      } catch (checkError) {
        console.error(
          "Unable to verify database state after Telegram deletion:",
          checkError.message
        );
      }
    }

    console.error("Delete job error:", error.message);

    return res.status(telegramDeleted ? 500 : 502).json({
      status: "error",
      message: telegramDeleted
        ? "Delete could not be confirmed. Check the job status and Telegram channel before retrying."
        : "Unable to delete job from Telegram. The database job was not deleted.",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
});
module.exports = router;


