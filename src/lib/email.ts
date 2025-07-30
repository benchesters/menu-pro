import { exec } from 'child_process';
import { promisify } from 'util';
import { writeFileSync, unlinkSync } from 'fs';

const execAsync = promisify(exec);

interface EmailOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

// Email templates
export const emailTemplates = {
  verification: (firstName: string, verificationUrl: string) => ({
    subject: 'Verify your email address - Deegwa',
    text: `Hi ${firstName},

Welcome to Deegwa! 

To complete your account setup and start using our restaurant platform, please verify your email address by clicking the link below:

${verificationUrl}

This verification link will expire in 1 hour for security reasons.

If you didn't create this account, please ignore this email.

Best regards,
The Deegwa Team

--
Need help? Contact us at support@deegwa.com
Visit us: https://deegwa.com`
  }),

  passwordReset: (verificationUrl: string) => ({
    subject: 'Reset your password - Deegwa',
    text: `Password Reset Request

You requested a password reset for your Deegwa account.

Click the link below to create a new password:

${verificationUrl}

This link will expire in 1 hour for security reasons.

If you didn't request this password reset, please ignore this email. Your account remains secure.

Best regards,
The Deegwa Team

--
Need help? Contact us at support@deegwa.com
Visit us: https://deegwa.com`
  }),

  passwordlessLogin: (firstName: string, loginUrl: string) => ({
    subject: 'Your login link - Deegwa',
    text: `Hi ${firstName},

Click the link below to log in to your Deegwa account:

${loginUrl}

This login link will expire in 1 hour for security reasons.

If you didn't request this login link, please ignore this email. Your account remains secure.

Best regards,
The Deegwa Team

--
Need help? Contact us at support@deegwa.com
Visit us: https://deegwa.com`
  })
};

export async function sendEmail({ to, subject, text }: EmailOptions) {
  try {
    const fromEmail = 'noreply@deegwa.com';
    const fromName = 'Deegwa';
    const replyTo = 'support@deegwa.com';
    
    // Create professional email with proper headers
    const emailContent = `From: ${fromName} <${fromEmail}>
To: ${to}
Reply-To: ${replyTo}
Subject: ${subject}
MIME-Version: 1.0
Content-Type: text/plain; charset=UTF-8
X-Mailer: Deegwa Restaurant Platform
Message-ID: <${Date.now()}.${Math.random().toString(36)}@deegwa.com>
Date: ${new Date().toUTCString()}

${text}

---
This email was sent by Deegwa Restaurant Platform
If you didn't request this email, please ignore it.

Deegwa Team
https://deegwa.com
support@deegwa.com`;
    
    // Create a temporary file for the email content
    const tempFile = `/tmp/email_${Date.now()}_${Math.random().toString(36)}.txt`;
    writeFileSync(tempFile, emailContent);
    
    // Use sendmail with proper headers
    const command = `sendmail -f "${fromEmail}" -F "${fromName}" "${to}" < ${tempFile}`;
    
    await execAsync(command);
    
    // Clean up temp file
    unlinkSync(tempFile);
    
    console.log(`✅ Email sent successfully from ${fromName} <${fromEmail}> to ${to}`);
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('❌ Email sending failed:', errorMessage);
    return { success: false, error: errorMessage };
  }
}