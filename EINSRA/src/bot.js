
require("dotenv").config({ override: true });

const TelegramBot = require("node-telegram-bot-api");
const pool = require("./config/db");
const supabase = require("./config/supabase");
const crypto = require("crypto");

const token = process.env.TELEGRAM_BOT_TOKEN;
const superAdminId = process.env.TELEGRAM_SUPER_ADMIN_ID;

if (!token) {
  throw new Error("TELEGRAM_BOT_TOKEN is missing from .env");
}

if (!superAdminId) {
  throw new Error("TELEGRAM_SUPER_ADMIN_ID is missing from .env");
}

const bot = new TelegramBot(token, { polling: true });
async function finalizeSeekerRegistration(chatId, telegramId, registration) {
  const data = registration.data;

  try {
    let userId = registration.userId;

    if (userId) {
      const userResult = await pool.query(
        `UPDATE users
         SET name = $2,
             contact = $3,
             age = $4,
             gender = $5,
             updated_at = NOW()
         WHERE id = $1
           AND role = 'seeker'
           AND status = 'active'
         RETURNING id`,
        [userId, data.name, data.contact, data.age, data.gender]
      );

      if (!userResult.rows.length) {
        throw new Error("Active seeker account not found.");
      }
    } else {
      const userResult = await pool.query(
        `INSERT INTO users
          (telegram_id, role, name, contact, age, gender)
         VALUES ($1, 'seeker', $2, $3, $4, $5)
         ON CONFLICT (telegram_id) DO NOTHING
         RETURNING id`,
        [telegramId, data.name, data.contact, data.age, data.gender]
      );

      if (!userResult.rows.length) {
        throw new Error("Telegram account already exists.");
      }

      userId = userResult.rows[0].id;
      registration.userId = userId;
    }

    let cvPath = null;

    if (registration.fileId) {
      const fileUrl = await bot.getFileLink(registration.fileId);
      const response = await fetch(fileUrl);

      if (!response.ok) {
        throw new Error("Could not download CV from Telegram.");
      }

      const buffer = Buffer.from(await response.arrayBuffer());

      if (buffer.length > 5 * 1024 * 1024) {
        throw new Error("CV exceeds the 5MB limit.");
      }

      cvPath = `applicants/${userId}/${crypto.randomUUID()}.pdf`;

      const { error: uploadError } = await supabase.storage
        .from("einsra-cvs")
        .upload(cvPath, buffer, {
          contentType: "application/pdf",
          upsert: false
        });

      if (uploadError) {
        throw uploadError;
      }
    }

    await pool.query(
      `INSERT INTO seeker_profiles
        (user_id, skills, location, cv_url, portfolio_url)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id) DO UPDATE SET
         skills = EXCLUDED.skills,
         location = EXCLUDED.location,
         cv_url = COALESCE(EXCLUDED.cv_url, seeker_profiles.cv_url),
         portfolio_url = COALESCE(EXCLUDED.portfolio_url, seeker_profiles.portfolio_url)`,
      [
        userId,
        data.skills,
        data.location,
        cvPath,
        data.portfolioUrl || null
      ]
    );

    pendingSeekerRegistration.delete(telegramId);

    const appUrl = registration.jobId
      ? `https://t.me/einsra_bot?startapp=job_${registration.jobId}`
      : process.env.MINI_APP_URL;

    return bot.sendMessage(
      chatId,
      "Your Job Seeker registration is complete! You can now open EINSRA.",
      {
        reply_markup: {
          remove_keyboard: true,
          inline_keyboard: [
            [
              registration.jobId
                ? { text: "Open EINSRA", url: appUrl }
                : { text: "Open EINSRA", web_app: { url: appUrl } }
            ]
          ]
        }
      }
    );
 
  } catch (error) {
    console.error("Finalize seeker registration error:", error);
    return bot.sendMessage(
      chatId,
      "We could not complete your registration. Your information is still being processed. Please try again."
    );
  }
}
async function handleSeekerRegistrationMessage(msg, registration) {
  const chatId = msg.chat.id;
  const telegramId = String(msg.from.id);
  const text = (msg.text || "").trim();
  const data = registration.data;

  try {
    if (registration.step === "name") {
      if (text.length < 2 || text.length > 150) {
        return bot.sendMessage(chatId, "Please enter your full name (2–150 characters).");
      }
      data.name = text;
      registration.step = "contact";
      return bot.sendMessage(chatId, "Step 2: Enter your phone number or share your contact.", {
        reply_markup: {
          keyboard: [[{ text: "Share Phone Number", request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true
        }
      });
    }

    if (registration.step === "contact") {
      const phone = msg.contact?.phone_number || text;
      if (msg.contact?.user_id && String(msg.contact.user_id) !== telegramId) {
        return bot.sendMessage(chatId, "Please share your own phone number.");
      }
      if (!/^\+?[0-9\s()-]{7,20}$/.test(phone)) {
        return bot.sendMessage(chatId, "Please enter a valid phone number.");
      }
      data.contact = phone;
      registration.step = "age";
      return bot.sendMessage(chatId, "Step 3: Enter your age:", {
        reply_markup: { remove_keyboard: true }
      });
    }

    if (registration.step === "age") {
      const age = Number(text);
      if (!Number.isInteger(age) || age < 1 || age > 120) {
        return bot.sendMessage(chatId, "Please enter a valid age between 1 and 120.");
      }
      data.age = age;
      registration.step = "gender";
      return bot.sendMessage(chatId, "Step 4: Enter your gender (Male, Female, or Prefer not to say):");
    }

    if (registration.step === "gender") {
      const gender = text.toLowerCase();
      const allowed = {
        male: "Male",
        female: "Female",
        "prefer not to say": "Prefer not to say"
      };
      if (!allowed[gender]) {
        return bot.sendMessage(chatId, "Please enter Male, Female, or Prefer not to say.");
      }
      data.gender = allowed[gender];
      registration.step = "skills";
      return bot.sendMessage(chatId, "Step 5: List your skills (for example: Graphic Design, Accounting, Programming):");
    }

    if (registration.step === "skills") {
      if (text.length < 2 || text.length > 3000) {
        return bot.sendMessage(chatId, "Please enter your skills (2–3000 characters).");
      }
      data.skills = text;
      registration.step = "location";
      return bot.sendMessage(chatId, "Step 6: Enter your city or current location:");
    }

    if (registration.step === "location") {
      if (text.length < 2 || text.length > 150) {
        return bot.sendMessage(chatId, "Please enter a location between 2 and 150 characters.");
      }
      data.location = text;
      registration.step = "cv";
      return bot.sendMessage(chatId, "Step 7: Upload your CV as a PDF (maximum 5MB), or Skip:", {
        reply_markup: {
          remove_keyboard: true,
          inline_keyboard: [[{ text: "Skip CV", callback_data: "seeker_skip_cv" }]]
        }
      });
    }

    if (registration.step === "cv") {
      if (!msg.document) {
        return bot.sendMessage(chatId, "Please upload your CV as a PDF, or press Skip CV.");
      }
      const document = msg.document;
      if (document.mime_type !== "application/pdf" || !document.file_name?.toLowerCase().endsWith(".pdf")) {
        return bot.sendMessage(chatId, "Only PDF files are accepted. Please upload a PDF or press Skip CV.");
      }
      if (document.file_size > 5 * 1024 * 1024) {
        return bot.sendMessage(chatId, "Your CV must be 5MB or smaller. Please upload another PDF or press Skip CV.");
      }
      registration.fileId = document.file_id;
      registration.step = "portfolio";
      return bot.sendMessage(chatId, "CV received. Step 8: Enter your Portfolio URL (https://...), or Skip:", {
        reply_markup: {
          inline_keyboard: [[{ text: "Skip Portfolio", callback_data: "seeker_skip_portfolio" }]]
        }
      });
    }

    if (registration.step === "portfolio") {
      if (text.length > 2000 || !/^https?:\/\/\S+$/i.test(text)) {
        return bot.sendMessage(chatId, "Please enter a valid URL starting with https:// or http://, or press Skip Portfolio.");
      }
      data.portfolioUrl = text;
      return finalizeSeekerRegistration(chatId, telegramId, registration);
    }
  } catch (error) {
    console.error("Seeker registration message error:", error);
    return bot.sendMessage(chatId, "Registration error. Please try again.");
  }
}
bot.on("polling_error", (error) => {
  console.error("TELEGRAM POLLING ERROR:", error.message);
});
const pendingEmployerRegistration = new Map();
const pendingSeekerRegistration = new Map();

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
      { command: "start", description: "Start EINSRA" },
      { command: "app", description: "Open EINSRA" },
      { command: "profile", description: "My Profile" },
      { command: "applications", description: "My Applications" },
      { command: "saved", description: "Saved Jobs" },
      { command: "notifications", description: "My Notifications" },
      { command: "settings", description: "Account Settings" },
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

bot.onText(/\/start/, async (msg) => {
  console.log("Received /start from:", msg.from.id);

  const chatId = msg.chat.id;
  const telegramId = String(msg.from.id);
  const payload = (msg.text || "").trim().split(/\s+/)[1] || "";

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

  const jobMatch = payload.match(/^job_(\d+)$/);

  if (jobMatch) {
    try {
      const jobId = jobMatch[1];

      const jobResult = await pool.query(
        "SELECT id FROM jobs WHERE id = $1 LIMIT 1",
        [jobId]
      );

      if (jobResult.rows.length === 0) {
        return bot.sendMessage(chatId, "This job could not be found. Please return to the EINSRA channel.");
      }

      const result = await pool.query(
        `SELECT u.id, u.role, u.status, u.name, u.contact, u.age, u.gender,
                sp.skills, sp.location
         FROM users u
         LEFT JOIN seeker_profiles sp ON sp.user_id = u.id
         WHERE u.telegram_id = $1 LIMIT 1`,
        [telegramId]
      );

      const user = result.rows[0];

      if (user && user.status !== "active") {
        return bot.sendMessage(chatId, "Your account is not active. Please contact EINSRA support.");
      }

      if (user && user.role !== "seeker") {
        return bot.sendMessage(chatId, "This job application link is for Job Seeker accounts. Please contact EINSRA support if you need help.");
      }

      const profileComplete = user &&
        user.name && user.contact && user.age &&
        user.gender && user.skills && user.location;

      if (profileComplete) {
        await setUserCommands(chatId, "seeker");

        return bot.sendMessage(chatId, "Your EINSRA account is ready!\n\nTap below to view the job details.", {
          reply_markup: {
            inline_keyboard: [[{
              text: "Open App",
              url: "https://t.me/einsra_bot?startapp=job_" + jobId
            }]]
          }
        });
      }

      pendingSeekerRegistration.set(telegramId, {
        userId: user ? user.id : null,
        jobId,
        step: "name",
        data: {}
      });

console.log("[Job Registration Started]", {
  telegramId,
  jobId,
  hasSeekerState: pendingSeekerRegistration.has(telegramId)
});

      return bot.sendMessage(
        chatId,
        "Welcome to EINSRA Job Seeker Registration!\n\nLet's complete your registration before opening this job.\n\nPlease enter your full name:"
      );
    } catch (error) {
      console.error("Channel job registration error:", error.message);
      return bot.sendMessage(chatId, "Registration failed. Please try again.");
    }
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

    const seekerState = pendingSeekerRegistration.get(telegramId);
console.log("[Portfolio Debug]", {
  telegramId,
  callbackData: query.data,
  hasSeekerState: Boolean(seekerState),
  step: seekerState?.step
});
    if (seekerState && query.data === "seeker_skip_cv") {
      seekerState.step = "portfolio";
      await bot.answerCallbackQuery(query.id);
      return bot.sendMessage(chatId, "Step 8: Enter your Portfolio URL (optional), or press Skip:", {
        reply_markup: { inline_keyboard: [[{ text: "Skip", callback_data: "seeker_skip_portfolio" }]] }
      });
    }

    if (seekerState && query.data === "seeker_skip_portfolio") {
      seekerState.data.portfolioUrl = "";
      await bot.answerCallbackQuery(query.id);
      return finalizeSeekerRegistration(chatId, telegramId, seekerState);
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
      pendingSeekerRegistration.set(telegramId, {
        userId: existingUser ? existingUser.id : null,
        jobId: null,
        step: "name",
        data: {}
      });
      await bot.answerCallbackQuery(query.id, { text: "Let us complete your Job Seeker registration!" });
      return bot.sendMessage(chatId, "Welcome to EINSRA Job Seeker Registration!\n\nStep 1: Please enter your full name:");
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

const seekerRegistration = pendingSeekerRegistration.get(telegramId);

console.log("[Seeker Message Debug]", {
  telegramId,
  hasSeekerState: Boolean(seekerRegistration),
  step: seekerRegistration?.step
});

  if (seekerRegistration) {
    return handleSeekerRegistrationMessage(msg, seekerRegistration);
  }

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

async function finalizeSeekerRegistration(chatId, telegramId, registration) {
  const data = registration.data;

  try {
    let userId = registration.userId;

    if (userId) {
      const userResult = await pool.query(
        `UPDATE users
         SET name = $2,
             contact = $3,
             age = $4,
             gender = $5,
             updated_at = NOW()
         WHERE id = $1
           AND role = 'seeker'
           AND status = 'active'
         RETURNING id`,
        [userId, data.name, data.contact, data.age, data.gender]
      );

      if (!userResult.rows.length) {
        throw new Error("Active seeker account not found.");
      }
    } else {
      const userResult = await pool.query(
        `INSERT INTO users
          (telegram_id, role, name, contact, age, gender)
         VALUES ($1, 'seeker', $2, $3, $4, $5)
         ON CONFLICT (telegram_id) DO NOTHING
         RETURNING id`,
        [telegramId, data.name, data.contact, data.age, data.gender]
      );

      if (!userResult.rows.length) {
        throw new Error("Telegram account already exists.");
      }

      userId = userResult.rows[0].id;
      registration.userId = userId;
    }

    let cvPath = null;

    if (registration.fileId) {
      const fileUrl = await bot.getFileLink(registration.fileId);
      const response = await fetch(fileUrl);

      if (!response.ok) {
        throw new Error("Could not download CV from Telegram.");
      }

      const buffer = Buffer.from(await response.arrayBuffer());

      if (buffer.length > 5 * 1024 * 1024) {
        throw new Error("CV exceeds the 5MB limit.");
      }

      cvPath = `applicants/${userId}/${crypto.randomUUID()}.pdf`;

      const { error: uploadError } = await supabase.storage
        .from("einsra-cvs")
        .upload(cvPath, buffer, {
          contentType: "application/pdf",
          upsert: false
        });

      if (uploadError) {
        throw uploadError;
      }
    }

    await pool.query(
      `INSERT INTO seeker_profiles
        (user_id, skills, location, cv_url, portfolio_url)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id) DO UPDATE SET
         skills = EXCLUDED.skills,
         location = EXCLUDED.location,
         cv_url = COALESCE(EXCLUDED.cv_url, seeker_profiles.cv_url),
         portfolio_url = COALESCE(EXCLUDED.portfolio_url, seeker_profiles.portfolio_url)`,
      [
        userId,
        data.skills,
        data.location,
        cvPath,
        data.portfolioUrl || null
      ]
    );

    pendingSeekerRegistration.delete(telegramId);

    const appUrl = registration.jobId
      ? `https://t.me/einsra_bot?startapp=job_${registration.jobId}`
      : process.env.MINI_APP_URL;

    return bot.sendMessage(
      chatId,
      "Your Job Seeker registration is complete! You can now open EINSRA.",
      {
 reply_markup: {
  remove_keyboard: true,
  inline_keyboard: [
    [
      registration.jobId
        ? { text: "Open EINSRA", url: appUrl }
        : { text: "Open EINSRA", web_app: { url: appUrl } }
    ]
  ]
}
      }
    );
  } catch (error) {
    console.error("Finalize seeker registration error:", error);
    return bot.sendMessage(
      chatId,
      "We could not complete your registration. Your information is still being processed. Please try again."
    );
  }
}
async function handleSeekerRegistrationMessage(msg, registration) {
  const chatId = msg.chat.id;
  const telegramId = String(msg.from.id);
  const text = (msg.text || "").trim();
  const data = registration.data;

  try {
    if (registration.step === "name") {
      if (text.length < 2 || text.length > 150) {
        return bot.sendMessage(chatId, "Please enter your full name (2–150 characters).");
      }
      data.name = text;
      registration.step = "contact";
      return bot.sendMessage(chatId, "Step 2: Enter your phone number or share your contact.", {
        reply_markup: {
          keyboard: [[{ text: "Share Phone Number", request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true
        }
      });
    }

    if (registration.step === "contact") {
      const phone = msg.contact?.phone_number || text;
      if (msg.contact?.user_id && String(msg.contact.user_id) !== telegramId) {
        return bot.sendMessage(chatId, "Please share your own phone number.");
      }
      if (!/^\+?[0-9\s()-]{7,20}$/.test(phone)) {
        return bot.sendMessage(chatId, "Please enter a valid phone number.");
      }
      data.contact = phone;
      registration.step = "age";
      return bot.sendMessage(chatId, "Step 3: Enter your age:", {
        reply_markup: { remove_keyboard: true }
      });
    }

    if (registration.step === "age") {
      const age = Number(text);
      if (!Number.isInteger(age) || age < 1 || age > 120) {
        return bot.sendMessage(chatId, "Please enter a valid age between 1 and 120.");
      }
      data.age = age;
      registration.step = "gender";
      return bot.sendMessage(chatId, "Step 4: Enter your gender (Male, Female, or Prefer not to say):");
    }

    if (registration.step === "gender") {
      const gender = text.toLowerCase();
      const allowed = {
        male: "Male",
        female: "Female",
        "prefer not to say": "Prefer not to say"
      };
      if (!allowed[gender]) {
        return bot.sendMessage(chatId, "Please enter Male, Female, or Prefer not to say.");
      }
      data.gender = allowed[gender];
      registration.step = "skills";
      return bot.sendMessage(chatId, "Step 5: List your skills (for example: Graphic Design, Accounting, Programming):");
    }

    if (registration.step === "skills") {
      if (text.length < 2 || text.length > 3000) {
        return bot.sendMessage(chatId, "Please enter your skills (2–3000 characters).");
      }
      data.skills = text;
      registration.step = "location";
      return bot.sendMessage(chatId, "Step 6: Enter your city or current location:");
    }

    if (registration.step === "location") {
      if (text.length < 2 || text.length > 150) {
        return bot.sendMessage(chatId, "Please enter a location between 2 and 150 characters.");
      }
      data.location = text;
      registration.step = "cv";
      return bot.sendMessage(chatId, "Step 7: Upload your CV as a PDF (maximum 5MB), or Skip:", {
        reply_markup: {
          remove_keyboard: true,
          inline_keyboard: [[{ text: "Skip CV", callback_data: "seeker_skip_cv" }]]
        }
      });
    }

    if (registration.step === "cv") {
      if (!msg.document) {
        return bot.sendMessage(chatId, "Please upload your CV as a PDF, or press Skip CV.");
      }
      const document = msg.document;
      if (document.mime_type !== "application/pdf" || !document.file_name?.toLowerCase().endsWith(".pdf")) {
        return bot.sendMessage(chatId, "Only PDF files are accepted. Please upload a PDF or press Skip CV.");
      }
      if (document.file_size > 5 * 1024 * 1024) {
        return bot.sendMessage(chatId, "Your CV must be 5MB or smaller. Please upload another PDF or press Skip CV.");
      }
      registration.fileId = document.file_id;
      registration.step = "portfolio";
      return bot.sendMessage(chatId, "CV received. Step 8: Enter your Portfolio URL (https://...), or Skip:", {
        reply_markup: {
          inline_keyboard: [[{ text: "Skip Portfolio", callback_data: "seeker_skip_portfolio" }]]
        }
      });
    }

    if (registration.step === "portfolio") {
      if (text.length > 2000 || !/^https?:\/\/\S+$/i.test(text)) {
        return bot.sendMessage(chatId, "Please enter a valid URL starting with https:// or http://, or press Skip Portfolio.");
      }
      data.portfolioUrl = text;
      return finalizeSeekerRegistration(chatId, telegramId, registration);
    }
  } catch (error) {
    console.error("Seeker registration message error:", error);
    return bot.sendMessage(chatId, "Registration error. Please try again.");
  }
}
bot.on("polling_error", (error) => {
  console.error("Telegram polling error:", error.message);
});


