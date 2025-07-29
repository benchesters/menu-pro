import { execSync } from 'child_process';

interface EmailOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendEmail({ to, subject, text, html }: EmailOptions) {
  try {
    // Use the mail command to send email through your server
    const emailBody = html || text;
    const command = `echo "${emailBody}" | mail -s "${subject}" "${to}"`;
    
    execSync(command, { encoding: 'utf8' });
    console.log(`✅ Email sent successfully to ${to}`);
    return { success: true };
  } catch (error) {
    console.error('❌ Email sending failed:', error);
    return { success: false, error: error.message };
  }
}
