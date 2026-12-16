const express = require("express");
const pool = require("../config/db");
const telegramAuth = require("../middleware/telegramAuth");
const requireRole = require("../middleware/requireRole");
const { publishJobToChannel, editJobChannelMessage } = require("../utils/telegramBot");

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
        salary_type, skills, work_address, status
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9,
        $10, $11, $12, $13, $14, $15, $16, 'draft'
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
  const client = await pool.connect();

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

    await client.query("BEGIN");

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
      return res.status(404).json({
        status: "error",
        message: "Job not found",
      });
    }

    const currentJob = currentResult.rows[0];

    if (!["draft", "published"].includes(currentJob.status)) {
      await client.query("ROLLBACK");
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
        updated_at = NOW()
       WHERE id = $17 AND status IN ('draft', 'published')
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
        id,
      ]
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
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

    const updatedJob = updatedJobResult.rows[0];

    if (currentJob.status === "published") {
      await editJobChannelMessage(
        currentJob.telegram_message_id,
        updatedJob
      );
    }

    await client.query("COMMIT");

    return res.json({
      status: "success",
      message: currentJob.status === "published"
        ? "Published job and Telegram channel post updated successfully"
        : "Draft job updated successfully",
      job: updatedJob,
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Admin update job error:", error.message);
    return res.status(500).json({
      status: "error",
      message: "Unable to update job",
    });
  } finally {
    client.release();
  }
});
// POST /jobs/:id/publish - Publish a job to the Telegram channel
router.post("/jobs/:id/publish", async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    if (!/^[1-9]\d*$/.test(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid job ID",
      });
    }

    await client.query("BEGIN");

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
      return res.status(404).json({
        status: "error",
        message: "Job not found",
      });
    }

    const job = result.rows[0];

    if (job.status !== "draft") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        status: "error",
        message: "Only draft jobs can be published",
      });
    }

    if (job.verification_status !== "verified") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        status: "error",
        message: "Company must be verified before publishing",
      });
    }

    const detailsUrl = `https://t.me/einsra_bot?startapp=job_${job.id}`;

    await client.query("COMMIT");

    const telegramMessage = await publishJobToChannel(
      job,
      detailsUrl
    );

    const update = await pool.query(
      `UPDATE jobs
       SET status = 'published',
           telegram_message_id = $1,
           published_at = NOW(),
           updated_at = NOW()
       WHERE id = $2 AND status = 'draft'
       RETURNING *`,
      [telegramMessage.message_id, id]
    );

    if (update.rows.length === 0) {
      return res.status(409).json({
        status: "error",
        message: "Job was published but database status could not be updated",
      });
    }

    return res.json({
      status: "success",
      message: "Job published to Telegram channel successfully",
      job: update.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Publish job error:", error.message);

    return res.status(500).json({
      status: "error",
      message: "Unable to publish job to Telegram channel",
    });
  } finally {
    client.release();
  }
});



module.exports = router;


