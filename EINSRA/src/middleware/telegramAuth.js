const crypto = require("crypto");
const pool = require("../config/db");

async function telegramAuth(req, res, next) {
  try {
    const initData = req.headers["x-telegram-init-data"];
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
console.log("[TelegramAuth] Request received:", {
  path: req.originalUrl,
  hasInitData: Boolean(initData),
  initDataLength: typeof initData === "string" ? initData.length : 0,
  hasBotToken: Boolean(botToken),
});

    if (!initData || !botToken) {
      return res.status(401).json({
        status: "error",
        message: "Telegram authentication required",
      });
    }

    const params = new URLSearchParams(initData);
    const receivedHash = params.get("hash");

    if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) {
      return res.status(401).json({
        status: "error",
        message: "Invalid Telegram authentication data",
      });
    }

    params.delete("hash");

    const dataCheckString = [...params.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join("\n");

    const secretKey = crypto
      .createHmac("sha256", "WebAppData")
      .update(botToken)
      .digest();

    const calculatedHash = crypto
      .createHmac("sha256", secretKey)
      .update(dataCheckString)
      .digest("hex");

    const receivedBuffer = Buffer.from(receivedHash, "hex");
    const calculatedBuffer = Buffer.from(calculatedHash, "hex");

    if (!crypto.timingSafeEqual(receivedBuffer, calculatedBuffer)) {
      return res.status(401).json({
        status: "error",
        message: "Telegram authentication failed",
      });
    }

    const authDate = Number(params.get("auth_date"));
    const currentTime = Math.floor(Date.now() / 1000);

    if (
      !Number.isFinite(authDate) ||
      authDate > currentTime + 30 ||
      currentTime - authDate > 3600
    ) {
      return res.status(401).json({
        status: "error",
        message: "Telegram authentication data expired",
      });
    }

    const userData = params.get("user");

    if (!userData) {
      return res.status(401).json({
        status: "error",
        message: "Telegram user information missing",
      });
    }

    const telegramUser = JSON.parse(userData);

    if (!Number.isSafeInteger(telegramUser.id) || !telegramUser.first_name) {
      return res.status(401).json({
        status: "error",
        message: "Invalid Telegram user information",
      });
    }

    const result = await pool.query(
      `SELECT id, telegram_id, role, name, status
       FROM users
       WHERE telegram_id = $1`,
      [telegramUser.id]
    );

 req.telegramUser = telegramUser;

if (result.rows.length === 0) {
  req.user = null;
  return next();
}

    const user = result.rows[0];

    if (user.status !== "active") {
      return res.status(403).json({
        status: "error",
        message: "Your account is not active",
      });
    }

    req.user = user;

    next();
  } catch (error) {
    console.error("Telegram authentication error:", error.message);

    return res.status(401).json({
      status: "error",
      message: "Invalid Telegram authentication data",
    });
  }
}

module.exports = telegramAuth;