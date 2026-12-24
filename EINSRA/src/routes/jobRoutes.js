const express = require("express");
const pool = require("../config/db");

const router = express.Router();

// GET all published and non-expired jobs
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        jobs.id,
        jobs.title,
        jobs.description,
        jobs.category,
        jobs.location,
        jobs.work_type,
        jobs.salary_optional,
        jobs.deadline,
        jobs.required_experience,
        jobs.education,
        jobs.qualifications,
        jobs.gender_needed,
        jobs.vacancies,
        jobs.salary_type,
        jobs.skills,
        jobs.work_address,
        jobs.content_sections,
        jobs.created_at,
        companies.name AS company_name
      FROM jobs
      JOIN companies ON jobs.company_id = companies.id
      WHERE jobs.status = 'published'
        AND companies.verification_status = 'verified'
        AND (jobs.deadline IS NULL OR jobs.deadline >= CURRENT_DATE)
      ORDER BY jobs.created_at DESC
    `);

    res.json({
      status: "success",
      count: result.rows.length,
      jobs: result.rows,
    });
  } catch (error) {
    console.error("Get jobs error:", error.message);

    res.status(500).json({
      status: "error",
      message: "Failed to retrieve jobs",
    });
  }
});

// GET one published and non-expired job by ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[1-9]\d*$/.test(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid job ID",
      });
    }

    const result = await pool.query(
      `SELECT
        jobs.*,
        companies.name AS company_name
       FROM jobs
       JOIN companies ON jobs.company_id = companies.id
       WHERE jobs.id = $1
         AND jobs.status = 'published'
         AND companies.verification_status = 'verified'
         AND (jobs.deadline IS NULL OR jobs.deadline >= CURRENT_DATE)`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "Job not found or expired",
      });
    }

    res.json({
      status: "success",
      job: result.rows[0],
    });
  } catch (error) {
    console.error("Get job error:", error.message);

    res.status(500).json({
      status: "error",
      message: "Failed to retrieve job",
    });
  }
});

module.exports = router;