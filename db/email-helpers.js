import { Resend } from 'resend';

let connectionSettings = null;

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=resend',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings || (!connectionSettings.settings.api_key)) {
    throw new Error('Resend not connected');
  }
  return {
    apiKey: connectionSettings.settings.api_key, 
    fromEmail: connectionSettings.settings.from_email
  };
}

async function getResendClient() {
  const { apiKey, fromEmail } = await getCredentials();
  return {
    client: new Resend(apiKey),
    fromEmail
  };
}

const YONOO_LOGO = `<span style="font-size: 42px; font-weight: 800; letter-spacing: -1px;">
  <span style="color: #22C55E;">Y</span><span style="color: #22C55E;">o</span><span style="color: #22C55E;">n</span><span style="color: #22C55E;">o</span><span style="display: inline-block; width: 8px; height: 8px; background: #30F6FF; border-radius: 50%; margin: 0 -12px 12px -12px; position: relative; top: -18px;"></span><span style="color: #22C55E;">o</span><span style="display: inline-block; width: 8px; height: 8px; background: #30F6FF; border-radius: 50%; margin: 0 0 12px -12px; position: relative; top: -18px;"></span>
</span>`;

const YONOO_LOGO_SIMPLE = `<span style="font-size: 42px; font-weight: 800; letter-spacing: -1px; color: #22C55E;">Yon<span style="position: relative;">o<span style="position: absolute; top: 2px; left: 50%; transform: translateX(-50%); width: 6px; height: 6px; background: #30F6FF; border-radius: 50%;"></span></span><span style="position: relative;">o<span style="position: absolute; top: 2px; left: 50%; transform: translateX(-50%); width: 6px; height: 6px; background: #30F6FF; border-radius: 50%;"></span></span></span>`;

const TIER_INFO = {
  student: {
    name: 'Student',
    price: '€4.99/month',
    chats: '100 chats/week',
    images: '20 images/week',
    color: '#30F6FF'
  },
  one: {
    name: 'One',
    price: '€9.99/month',
    chats: 'Unlimited chats',
    images: '50 images/week',
    color: '#22C55E'
  },
  family: {
    name: 'Family',
    price: '€14.99/month',
    chats: 'Unlimited chats',
    images: '100 images/week',
    color: '#8B5CF6'
  },
  pro: {
    name: 'Pro',
    price: '€24.99/month',
    chats: 'Unlimited chats',
    images: '200 images/week',
    color: '#22C55E'
  }
};

function generateSubscriptionEmail(userName, tier, inviteCode = null) {
  const tierInfo = TIER_INFO[tier] || TIER_INFO.one;
  const firstName = userName ? userName.split(' ')[0] : 'there';
  
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to Yonoo ${tierInfo.name}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F8FAFC; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width: 600px; background: #FFFFFF; border-radius: 20px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);">
          
          <!-- Header -->
          <tr>
            <td style="padding: 40px 40px 20px; text-align: center; background: linear-gradient(135deg, #F0FDF4 0%, #ECFEFF 100%);">
              <div style="font-size: 42px; font-weight: 800; letter-spacing: -1px; color: #22C55E;">Yon<span style="position: relative; display: inline-block;">o<span style="position: absolute; top: 5px; left: 50%; transform: translateX(-50%); width: 6px; height: 6px; background: #30F6FF; border-radius: 50%;"></span></span><span style="position: relative; display: inline-block;">o<span style="position: absolute; top: 5px; left: 50%; transform: translateX(-50%); width: 6px; height: 6px; background: #30F6FF; border-radius: 50%;"></span></span></div>
              <div style="font-size: 14px; color: #64748B; margin-top: 8px;">Your AI Universe</div>
            </td>
          </tr>
          
          <!-- Welcome Message -->
          <tr>
            <td style="padding: 30px 40px 20px;">
              <h1 style="color: #1E293B; font-size: 28px; margin: 0 0 20px; text-align: center;">
                Welcome to <span style="color: ${tierInfo.color};">${tierInfo.name}</span>! 🎉
              </h1>
              <p style="color: #475569; font-size: 16px; line-height: 1.6; margin: 0;">
                Hey ${firstName},<br><br>
                Your subscription is now active! You now have access to <strong style="color: #1E293B;">8 frontier AI models</strong> including GPT-5.2, Claude 4.5, Gemini 2.5, and more.
              </p>
            </td>
          </tr>
          
          <!-- Plan Details -->
          <tr>
            <td style="padding: 20px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, #F0FDF4 0%, #ECFEFF 100%); border-radius: 12px; border: 1px solid #D1FAE5;">
                <tr>
                  <td style="padding: 24px;">
                    <div style="font-size: 12px; color: #64748B; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">Your Plan</div>
                    <div style="font-size: 24px; font-weight: bold; color: ${tierInfo.color};">${tierInfo.name} - ${tierInfo.price}</div>
                    <div style="margin-top: 16px; color: #1E293B;">
                      <div style="margin-bottom: 8px;">✓ ${tierInfo.chats}</div>
                      <div style="margin-bottom: 8px;">✓ ${tierInfo.images}</div>
                      <div style="margin-bottom: 8px;">✓ All 8 AI models</div>
                      <div>✓ Priority support</div>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          ${inviteCode ? `
          <!-- Family Invite Code -->
          <tr>
            <td style="padding: 20px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, #F5F3FF 0%, #EDE9FE 100%); border: 1px solid #DDD6FE; border-radius: 12px;">
                <tr>
                  <td style="padding: 24px;">
                    <div style="font-size: 14px; color: #64748B; margin-bottom: 8px;">👨‍👩‍👧‍👦 Your Family Invite Code</div>
                    <div style="font-size: 32px; font-weight: bold; color: #8B5CF6; letter-spacing: 4px; text-align: center; padding: 16px; background: #FFFFFF; border-radius: 8px; font-family: monospace; border: 2px dashed #DDD6FE;">${inviteCode}</div>
                    <div style="font-size: 13px; color: #64748B; margin-top: 12px; text-align: center;">Share this code with up to 5 family members</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          ` : ''}
          
          <!-- CTA Button -->
          <tr>
            <td style="padding: 20px 40px 30px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <a href="https://yonoo.ai" style="display: inline-block; background: linear-gradient(135deg, #22C55E 0%, #16A34A 100%); color: #FFFFFF; font-size: 16px; font-weight: bold; padding: 16px 48px; border-radius: 50px; text-decoration: none; box-shadow: 0 4px 14px rgba(34, 197, 94, 0.4);">Start Chatting →</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 30px 40px; text-align: center; background: #F8FAFC; border-top: 1px solid #E2E8F0;">
              <p style="color: #94A3B8; font-size: 12px; margin: 0;">
                You're receiving this because you subscribed to Yonoo ${tierInfo.name}.<br>
                <a href="https://yonoo.ai/settings" style="color: #64748B;">Manage subscription</a> • <a href="https://yonoo.ai/privacy" style="color: #64748B;">Privacy</a>
              </p>
              <p style="color: #CBD5E1; font-size: 11px; margin: 16px 0 0;">
                © 2025 Yonoo AI. Amsterdam, Netherlands.
              </p>
            </td>
          </tr>
          
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

export async function sendSubscriptionConfirmation(email, userName, tier, inviteCode = null) {
  try {
    const { client, fromEmail } = await getResendClient();
    const tierInfo = TIER_INFO[tier] || TIER_INFO.one;
    
    const result = await client.emails.send({
      from: `Yonoo <${fromEmail}>`,
      to: email,
      subject: `Welcome to Yonoo ${tierInfo.name}! 🎉`,
      html: generateSubscriptionEmail(userName, tier, inviteCode)
    });
    
    console.log(`📧 Subscription confirmation email sent to ${email} - ID: ${result.data?.id}`);
    return result;
  } catch (error) {
    console.error(`❌ Failed to send subscription email to ${email}:`, error.message);
    throw error;
  }
}

export async function sendWelcomeEmail(email, userName) {
  try {
    const { client, fromEmail } = await getResendClient();
    
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F8FAFC; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width: 600px; background: #FFFFFF; border-radius: 20px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);">
          
          <tr>
            <td style="padding: 40px; text-align: center; background: linear-gradient(135deg, #F0FDF4 0%, #ECFEFF 100%);">
              <div style="font-size: 42px; font-weight: 800; letter-spacing: -1px; color: #22C55E;">Yon<span style="position: relative; display: inline-block;">o<span style="position: absolute; top: 5px; left: 50%; transform: translateX(-50%); width: 6px; height: 6px; background: #30F6FF; border-radius: 50%;"></span></span><span style="position: relative; display: inline-block;">o<span style="position: absolute; top: 5px; left: 50%; transform: translateX(-50%); width: 6px; height: 6px; background: #30F6FF; border-radius: 50%;"></span></span></div>
              <h1 style="color: #1E293B; font-size: 28px; margin: 24px 0 16px;">Welcome to Yonoo! 👋</h1>
              <p style="color: #475569; font-size: 16px; line-height: 1.6;">
                Hey ${userName || 'there'},<br><br>
                Thanks for joining! You now have <strong style="color: #30F6FF;">50 free chats per week</strong> with access to 8 frontier AI models.
              </p>
              <a href="https://yonoo.ai" style="display: inline-block; margin-top: 24px; background: linear-gradient(135deg, #22C55E 0%, #16A34A 100%); color: #FFFFFF; font-size: 16px; font-weight: bold; padding: 16px 48px; border-radius: 50px; text-decoration: none; box-shadow: 0 4px 14px rgba(34, 197, 94, 0.4);">Start Chatting →</a>
            </td>
          </tr>
          
          <tr>
            <td style="padding: 20px 40px; text-align: center; background: #F8FAFC; border-top: 1px solid #E2E8F0;">
              <p style="color: #94A3B8; font-size: 12px; margin: 0;">© 2025 Yonoo AI. Amsterdam, Netherlands.</p>
            </td>
          </tr>
          
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;
    
    const result = await client.emails.send({
      from: `Yonoo <${fromEmail}>`,
      to: email,
      subject: 'Welcome to Yonoo! 👋',
      html
    });
    
    console.log(`📧 Welcome email sent to ${email} - ID: ${result.data?.id}`);
    return result;
  } catch (error) {
    console.error(`❌ Failed to send welcome email to ${email}:`, error.message);
    throw error;
  }
}

export async function sendInfluencerConfirmation(email, name, instagram) {
  try {
    const { client, fromEmail } = await getResendClient();
    const firstName = name ? name.split(' ')[0] : 'there';
    
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F8FAFC; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width: 600px; background: #FFFFFF; border-radius: 20px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);">
          
          <tr>
            <td style="padding: 40px 40px 20px; text-align: center; background: linear-gradient(135deg, #F0FDF4 0%, #ECFEFF 100%);">
              <div style="font-size: 42px; font-weight: 800; letter-spacing: -1px; color: #22C55E;">Yon<span style="position: relative; display: inline-block;">o<span style="position: absolute; top: 5px; left: 50%; transform: translateX(-50%); width: 6px; height: 6px; background: #30F6FF; border-radius: 50%;"></span></span><span style="position: relative; display: inline-block;">o<span style="position: absolute; top: 5px; left: 50%; transform: translateX(-50%); width: 6px; height: 6px; background: #30F6FF; border-radius: 50%;"></span></span></div>
              <div style="display: inline-block; background: linear-gradient(135deg, #22C55E, #16A34A); color: white; padding: 8px 20px; border-radius: 20px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; margin-top: 16px;">Influencer Equity Program</div>
            </td>
          </tr>
          
          <tr>
            <td style="padding: 20px 40px;">
              <h1 style="color: #1E293B; font-size: 28px; margin: 0 0 20px; text-align: center;">
                Application Received! 🚀
              </h1>
              <p style="color: #475569; font-size: 16px; line-height: 1.7; margin: 0;">
                Hey ${firstName},<br><br>
                Thanks for applying to become a Yonoo co-owner! We're excited that you want to be part of our mission to democratize AI for students worldwide.
              </p>
            </td>
          </tr>
          
          <tr>
            <td style="padding: 20px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, #F0FDF4 0%, #ECFEFF 100%); border-radius: 12px; border: 1px solid #D1FAE5;">
                <tr>
                  <td style="padding: 24px;">
                    <div style="font-size: 14px; font-weight: 700; color: #22C55E; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 16px;">What Happens Next</div>
                    <div style="color: #1E293B; font-size: 15px; line-height: 1.8;">
                      <div style="margin-bottom: 12px;">
                        <span style="color: #22C55E; font-weight: 700;">1.</span> Our team reviews your application (within 48 hours)
                      </div>
                      <div style="margin-bottom: 12px;">
                        <span style="color: #22C55E; font-weight: 700;">2.</span> If you're a fit, we'll schedule a video call to meet you
                      </div>
                      <div style="margin-bottom: 12px;">
                        <span style="color: #22C55E; font-weight: 700;">3.</span> We'll discuss content strategy and partnership details
                      </div>
                      <div>
                        <span style="color: #22C55E; font-weight: 700;">4.</span> Sign the equity agreement and get your unique referral link
                      </div>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <tr>
            <td style="padding: 20px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, #ECFEFF 0%, #F0FDF4 100%); border: 1px solid #A7F3D0; border-radius: 12px;">
                <tr>
                  <td style="padding: 20px; text-align: center;">
                    <div style="font-size: 14px; color: #64748B; margin-bottom: 8px;">Your potential stake at €1B valuation</div>
                    <div style="font-size: 36px; font-weight: 700; color: #22C55E;">€25 Million</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <tr>
            <td style="padding: 20px 40px;">
              <p style="color: #475569; font-size: 15px; line-height: 1.6; margin: 0;">
                In the meantime, feel free to explore Yonoo and start thinking about content ideas. We've got some great hooks on our <a href="https://yonoo.ai/influencers" style="color: #30F6FF; text-decoration: none; font-weight: 600;">influencer page</a> to get you started.
              </p>
            </td>
          </tr>
          
          <tr>
            <td style="padding: 20px 40px 40px; text-align: center;">
              <a href="https://yonoo.ai" style="display: inline-block; background: linear-gradient(135deg, #22C55E 0%, #16A34A 100%); color: white; font-size: 16px; font-weight: bold; padding: 16px 48px; border-radius: 50px; text-decoration: none; box-shadow: 0 4px 14px rgba(34, 197, 94, 0.4);">Try Yonoo Now →</a>
            </td>
          </tr>
          
          <tr>
            <td style="padding: 20px 40px; text-align: center; background: #F8FAFC; border-top: 1px solid #E2E8F0;">
              <p style="color: #94A3B8; font-size: 12px; margin: 0;">
                Questions? Reply to this email or reach us at <a href="mailto:influencers@yonoo.ai" style="color: #22C55E; text-decoration: none;">influencers@yonoo.ai</a>
              </p>
              <p style="color: #CBD5E1; font-size: 11px; margin: 12px 0 0;">© 2025 Yonoo AI. Amsterdam, Netherlands.</p>
            </td>
          </tr>
          
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;
    
    const result = await client.emails.send({
      from: `Yonoo <${fromEmail}>`,
      to: email,
      subject: 'Your Yonoo Equity Application is In! 🚀',
      html
    });
    
    console.log(`📧 Influencer confirmation email sent to ${email} - ID: ${result.data?.id}`);
    return result;
  } catch (error) {
    console.error(`❌ Failed to send influencer confirmation email to ${email}:`, error.message);
    throw error;
  }
}
