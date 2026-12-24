async function sendTelegramMessage(chatId, message) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;

  if (!botToken) {
    throw new Error("Telegram bot token is not configured");
  }

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/sendMessage`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.ok) {
    throw new Error(data.description || "Telegram message failed");
  }

  return data.result;
}

async function publishJobToChannel(job, detailsUrl) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const channelId = process.env.TELEGRAM_CHANNEL_ID;

  if (!botToken || !channelId) {
    throw new Error("Telegram bot or channel configuration is missing");
  }

  if (!detailsUrl || !/^https:\/\//i.test(detailsUrl)) {
    throw new Error("A valid HTTPS job details URL is required");
  }

  const message = [
    "📢 NEW JOB OPPORTUNITY",
    "",
    `💼 Position: ${job.title}`,
    `🏢 Company: ${job.company_name}`,
    `📍 Location: ${job.location || "Not specified"}`,
    `🕒 Work Type: ${job.work_type || "Not specified"}`,
    `📅 Deadline: ${job.deadline || "Not specified"}`,
    "",
    "Find full job details and apply through EINSRA."
  ].join("\n");

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/sendMessage`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: channelId,
        text: message,
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "View Details",
                url: detailsUrl,
              },
            ],
          ],
        },
      }),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.ok) {
    throw new Error(data.description || "Unable to publish job to channel");
  }

  return data.result;
}


async function updateJobDetailsButton(messageId, detailsUrl) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const channelId = process.env.TELEGRAM_CHANNEL_ID;

  if (!botToken || !channelId) {
    throw new Error("Telegram bot or channel configuration is missing");
  }

  if (!detailsUrl || !/^https:\/\//i.test(detailsUrl)) {
    throw new Error("A valid HTTPS job details URL is required");
  }

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/editMessageReplyMarkup`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: channelId,
        message_id: messageId,
        reply_markup: {
          inline_keyboard: [[
            { text: "View Details", url: detailsUrl }
          ]]
        }
      })
    }
  );

  const data = await response.json();

  if (!response.ok || !data.ok) {
    throw new Error(data.description || "Unable to update Telegram button");
  }

  return data.result;
}
async function deleteTelegramChannelMessage(messageId) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const channelId = process.env.TELEGRAM_CHANNEL_ID;

  if (!botToken || !channelId) {
    throw new Error("Telegram bot or channel configuration is missing");
  }

  if (!messageId) {
    throw new Error("Telegram message ID is required");
  }

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/deleteMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: channelId,
        message_id: messageId,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.ok) {
    throw new Error(data.description || "Unable to delete Telegram job message");
  }

  return data.result;
}
async function editJobChannelMessage(messageId, job) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const channelId = process.env.TELEGRAM_CHANNEL_ID;

  if (!botToken || !channelId) {
    throw new Error("Telegram bot or channel configuration is missing");
  }

  if (!messageId || !job) {
    throw new Error("Telegram message ID and job details are required");
  }

  const message = [
    "📢 NEW JOB OPPORTUNITY",
    "",
    `💼 Position: ${job.title}`,
    `🏢 Company: ${job.company_name}`,
    `📍 Location: ${job.location || "Not specified"}`,
    `🕒 Work Type: ${job.work_type || "Not specified"}`,
    `📅 Deadline: ${job.deadline || "Not specified"}`,
    "",
    "Find full job details and apply through EINSRA."
  ].join("\n");

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/editMessageText`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: channelId,
        message_id: messageId,
        text: message,
        reply_markup: {
          inline_keyboard: [[
            {
              text: "View Details",
              url: `https://t.me/einsra_bot?startapp=job_${job.id}`,
            },
          ]],
        },
      }),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.ok) {
    throw new Error(data.description || "Unable to edit Telegram job message");
  }

  return data.result;
}
module.exports = {
  sendTelegramMessage,
  publishJobToChannel,
  updateJobDetailsButton,
  editJobChannelMessage,
  deleteTelegramChannelMessage,
};
