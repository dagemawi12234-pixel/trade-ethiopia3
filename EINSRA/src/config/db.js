
const { Pool } = require("pg");
require("dotenv").config({ override: true });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

function showDatabaseError(label, err) {
  console.error(label, {
    message: err.message,
    code: err.code,
    errors: err.errors?.map((item) => ({
      message: item.message,
      code: item.code,
      address: item.address,
      port: item.port,
    })),
  });
}

pool.on("error", (err) => {
  showDatabaseError("PostgreSQL error:", err);
});

pool.connect()
  .then((client) => {
    console.log("PostgreSQL connected successfully!");
    client.release();
  })
  .catch((err) => {
    showDatabaseError("Database connection failed:", err);
  });

module.exports = pool;
