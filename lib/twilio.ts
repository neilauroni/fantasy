import twilio from 'twilio';

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromNumber = process.env.TWILIO_PHONE_NUMBER;

function getClient() {
  if (!accountSid || !authToken || !fromNumber) {
    console.warn('Twilio credentials not configured. SMS will not be sent.');
    return null;
  }
  return twilio(accountSid, authToken);
}

export async function sendHappyHourSMS(phoneNumbers: string[], leagueName: string) {
  const client = getClient();
  if (!client) return;

  const validNumbers = phoneNumbers.filter(n => n && n.length >= 10);
  if (validNumbers.length === 0) return;

  const message = `🍻 HAPPY HOUR! Double points for 10 min in ${leagueName}! Open the app and start drinking!`;

  const results = await Promise.allSettled(
    validNumbers.map(to =>
      client.messages.create({
        body: message,
        from: fromNumber,
        to,
      })
    )
  );

  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      console.error(`Failed to send SMS to ${validNumbers[i]}:`, result.reason);
    }
  });
}
