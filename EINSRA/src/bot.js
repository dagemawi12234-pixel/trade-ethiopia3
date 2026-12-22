
require("dotenv").config({ override: true });

const TelegramBot = require("node-telegram-bot-api");
const pool = require("./config/db");

const token = process.env.TELEGRAM_BOT_TOKEN;
const superAdminId = process.env.TELEGRAM_SUPER_ADMIN_ID;

if (!token) {
  throw new Error("TELEGRAM_BOT_TOKEN is missing from .env");
}

if (!superAdminId) {
  throw new Error("TELEGRAM_SUPER_ADMIN_ID is missing from .env");
}

const bot = new TelegramBot(token, { polling: true });
bot.on("polling_error", (error) => {
  console.error("TELEGRAM POLLING ERROR:", error.message);
});
const pendingEmployerRegistration = new Map();

console.log("EINSRA Telegram Bot is running...");
bot.getMe()
  .then((me) => {
    console.log("CONNECTED TELEGRAM BOT:", `@${me.username}`);
  })
  .catch((error) => {
    console.error("TELEGRAM BOT IDENTITY ERROR:", error.message);
  });

async function setUserCommands(chatId, role) {
  const commands = {
    seeker: [
      { command: "start", description: "Restart Bot" },
    ],
    employer: [
      { command: "start", description: "Start EINSRA" },
      { command: "app", description: "Open EINSRA" },
      { command: "profile", description: "My Profile" },
      { command: "myjobs", description: "My Assigned Jobs" },
      { command: "applicants", description: "View Applicants" },
      { command: "notifications", description: "My Notifications" },
      { command: "settings", description: "Account Settings" },
    ],
    admin: [
      { command: "start", description: "Start EINSRA" },
      { command: "app", description: "Open EINSRA" },
      { command: "dashboard", description: "Admin Dashboard" },
      { command: "jobs", description: "Manage Jobs" },
      { command: "companies", description: "Manage Companies" },
    ],
  };

  await bot.setMyCommands(commands[role] || commands.seeker, {
    scope: {
      type: "chat",
      chat_id: chatId,
    },
  });
}


function getSeekerKeyboard() {
  const miniAppUrl = process.env.MINI_APP_URL;

  return {
    inline_keyboard: [
      [{ text: "Job Notifications", web_app: { url: `${miniAppUrl}?tab=notifications` } }],
      [{ text: "My Profile", web_app: { url: `${miniAppUrl}?tab=profile` } }],
      [{ text: "My Applications", web_app: { url: `${miniAppUrl}?tab=applications` } }]
    ]
  };
}
bot.onText(/\/start/, async (msg) => {
  console.log("Received /start from:", msg.from.id);

  const chatId = msg.chat.id;
  const telegramId = String(msg.from.id);

  if (telegramId === superAdminId) {
    try {
      await pool.query(
        `INSERT INTO users (telegram_id, role, name)
         VALUES ($1, 'admin', $2)
         ON CONFLICT (telegram_id)
         DO UPDATE SET name = EXCLUDED.name, updated_at = NOW()`,
        [telegramId, `${msg.from.first_name || "EINSRA"} ${msg.from.last_name || ""}`.trim()]
      );

      await setUserCommands(chatId, "admin");

      return bot.sendMessage(chatId, "Welcome to EINSRA Developer Admin.\n\nYour admin account is ready.", {
        reply_markup: {
          inline_keyboard: [
            [{ text: "Open EINSRA", web_app: { url: process.env.MINI_APP_URL } }]
          ]
        }
      });
    } catch (error) {
      console.error("Admin registration error:", error.message);
      return bot.sendMessage(chatId, "Admin account setup failed. Please try again.");
    }
  }

  if (!process.env.MINI_APP_URL) {
    return bot.sendMessage(chatId, "EINSRA Mini App URL is not configured.");
  }

  try {
    const existing = await pool.query(
      "SELECT id, role, status FROM users WHERE telegram_id = $1 LIMIT 1",
      [telegramId]
    );

    const existingUser = existing.rows[0];

    if (existingUser && existingUser.role === "seeker") {
      if (existingUser.status !== "active") {
        return bot.sendMessage(chatId, "Your account is not active. Please contact EINSRA support.");
      }

      await setUserCommands(chatId, "seeker");

      await bot.sendMessage(chatId, "Your menu has been updated.", {
        reply_markup: { remove_keyboard: true }
      });

      return bot.sendMessage(
        chatId,
        "Welcome back to EINSRA! Choose a page below:",
        { reply_markup: getSeekerKeyboard() }
      );
    }
  } catch (error) {
    console.error("Seeker account lookup error:", error.message);
    return bot.sendMessage(chatId, "Unable to load your account. Please try again.");
  }
  return bot.sendMessage(chatId, "Welcome to EINSRA! 👋\n\nPlease select your role:", {
    reply_markup: {
      inline_keyboard: [
        [{ text: "👤 Job Seeker", callback_data: "role_seeker" }],
        [{ text: "🧑 Employer", callback_data: "role_employer" }]
      ]
    }
  });
});

bot.onText(/\/app(?:@\w+)?$/, async (msg) => {
  const chatId = msg.chat.id;

  if (!process.env.MINI_APP_URL) {
    return bot.sendMessage(chatId, "EINSRA Mini App URL is not configured.");
  }

  return bot.sendMessage(chatId, "Open EINSRA:", {
    reply_markup: {
      inline_keyboard: [
        [{ text: "🚀 Open EINSRA", web_app: { url: process.env.MINI_APP_URL } }]
      ]
    }
  });
});
bot.on("callback_query", async (query) => {
  const chatId = query.message.chat.id;
  const telegramId = String(query.from.id);
  const firstName = query.from.first_name || "User";
  const lastName = query.from.last_name || "";
  const fullName = `${firstName} ${lastName}`.trim();

  try {
    if (telegramId === superAdminId) {
      await bot.answerCallbackQuery(query.id, {
        text: "You are the temporary Super Admin."
      });
      return;
    }

    const role = {
      role_seeker: "seeker",
      role_employer: "employer"
    }[query.data];

    if (!role) {
      await bot.answerCallbackQuery(query.id);
      return;
    }

    
    if (role === "seeker") {
      const existing = await pool.query(
        "SELECT id, role, status FROM users WHERE telegram_id = $1 LIMIT 1",
        [telegramId]
      );
      const existingUser = existing.rows[0];

      if (existingUser && existingUser.status !== "active") {
        await bot.answerCallbackQuery(query.id, { text: "Your account is not active.", show_alert: true });
        return;
      }

      if (existingUser && existingUser.role !== "seeker") {
        await bot.answerCallbackQuery(query.id, { text: "This Telegram account is already registered with another role.", show_alert: true });
        return;
      }

      if (!process.env.MINI_APP_URL) {
        await bot.answerCallbackQuery(query.id, { text: "Mini App URL is not configured.", show_alert: true });
        return;
      }

      if (existingUser) {
        await setUserCommands(chatId, "seeker");
      }

      await bot.answerCallbackQuery(query.id, { text: "Continue in EINSRA Mini App." });

      if (existingUser) {
        return bot.sendMessage(
          chatId,
          "Your EINSRA account is ready. Choose a page below:",
          { reply_markup: getSeekerKeyboard() }
        );
      }

      await bot.sendMessage(
        chatId,
        "Welcome to EINSRA! Please complete your Job Seeker registration in the Mini App.",
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: "Open EINSRA", web_app: { url: process.env.MINI_APP_URL } }]
            ]
          }
        }
      );

      return bot.sendMessage(
        chatId,
        "You can use these shortcuts after registration:",
        { reply_markup: getSeekerKeyboard() }
      );
    }

    const result = await pool.query(
  `INSERT INTO users (telegram_id, role, name)
   VALUES ($1, $2, $3)
   ON CONFLICT (telegram_id)
  DO UPDATE SET
     role = EXCLUDED.role,
     name = EXCLUDED.name,
     updated_at = NOW()
   RETURNING id, role, status`,
  [telegramId, role, fullName]
);

    const user = result.rows[0];

    if (user.status !== "active") {
      await bot.answerCallbackQuery(query.id, {
        text: "Your account is not active.",
        show_alert: true
      });
      return;
    }
await setUserCommands(chatId, user.role);

if (user.role === "employer") {
  const existingCompany = await pool.query(
    "SELECT id, name, verification_status FROM companies WHERE owner_id = $1 LIMIT 1",
    [user.id]
  );

  if (existingCompany.rows.length > 0) {
    await bot.answerCallbackQuery(query.id, {
      text: "Employer account found!"
    });

    return bot.sendMessage(
      chatId,
      `Your company: ${existingCompany.rows[0].name}\nStatus: ${existingCompany.rows[0].verification_status}\n\nOpen EINSRA to continue.`,
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: "Open EINSRA", web_app: { url: process.env.MINI_APP_URL } }]
          ]
        }
      }
    );
  }

  pendingEmployerRegistration.set(telegramId, {
    userId: user.id,
    step: "company_name"
  });

  await bot.answerCallbackQuery(query.id, {
    text: "Employer role saved!"
  });

  return bot.sendMessage(
    chatId,
    "Let's register your company.\n\nPlease enter your Company Name:"
  );
}

    await bot.answerCallbackQuery(query.id, {
      text: "Your role has been saved!"
    });

    await bot.sendMessage(
      chatId,
      `Your role: ${role === "seeker" ? "Job Seeker" : "Employer"}\n\nYour account is ready. Open EINSRA below.`,
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: "🚀 Open EINSRA", web_app: { url: process.env.MINI_APP_URL } }]
          ]
        }
      }
    );
  } catch (error) {
    console.error("Role selection error:", error.message);
    await bot.answerCallbackQuery(query.id, {
      text: "Something went wrong. Please try again.",
      show_alert: true
    });
  }
});

bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const telegramId = String(msg.from.id);

  if (msg.text && msg.text.startsWith("/")) return;

  if (!msg.text) return;
  const registration = pendingEmployerRegistration.get(telegramId);

  if (!registration) return;

  try {
    const userInput = msg.text.trim();

    if (registration.step === "company_name") {
      if (userInput.length < 2 || userInput.length > 200) {
        return bot.sendMessage(
          chatId,
          "Please enter a company name between 2 and 200 characters."
        );
      }

      registration.companyName = userInput;
      registration.step = "company_details";

      return bot.sendMessage(
        chatId,
        "Great! Now enter a short description of your company:"
      );
    }

    if (registration.step === "company_details") {
      if (userInput.length < 10) {
        return bot.sendMessage(
          chatId,
          "Please provide at least 10 characters describing your company."
        );
      }

      if (userInput.length > 3000) {
        return bot.sendMessage(
          chatId,
          "Company details are too long. Please keep them under 3000 characters."
        );
      }

      const existingCompany = await pool.query(
        "SELECT id FROM companies WHERE owner_id = $1 LIMIT 1",
        [registration.userId]
      );

      if (existingCompany.rows.length > 0) {
        pendingEmployerRegistration.delete(telegramId);
        return bot.sendMessage(
          chatId,
          "A company is already registered for your account. Please open EINSRA."
        );
      }

      const result = await pool.query(
        `INSERT INTO companies (owner_id, name, details)
         VALUES ($1, $2, $3)
         RETURNING id, name, verification_status`,
        [registration.userId, registration.companyName, userInput]
      );

      pendingEmployerRegistration.delete(telegramId);

      await setUserCommands(chatId, "employer");

      return bot.sendMessage(
        chatId,
        `Company registration submitted successfully!\n\nCompany: ${result.rows[0].name}\nStatus: ${result.rows[0].verification_status}\n\nYour company is waiting for Admin verification.`,
        {
        
          reply_markup: {
            inline_keyboard: [
              [{ text: "Open EINSRA", web_app: { url: process.env.MINI_APP_URL } }]
            ]
          }
        }
      );
    }
  } catch (error) {
    console.error("Company registration error:", error.message);

    return bot.sendMessage(
      chatId,
      "Company registration failed. Please try again later."
    );
  }
});

bot.on("polling_error", (error) => {
  console.error("Telegram polling error:", error.message);
});


