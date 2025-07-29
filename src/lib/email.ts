import { exec } from 'child_process';
import { promisify } from 'util';
import { writeFileSync, unlinkSync } from 'fs';
import { join } from 'path';

const execAsync = promisify(exec);

interface EmailOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendEmail({ to, subject, text }: EmailOptions) {
  try {
    const fromEmail = process.env.EMAIL_FROM || 'noreply@deegwa.com';
    
    // Create a temporary file for the email content
    const tempFile = `/tmp/email_${Date.now()}.txt`;
    writeFileSync(tempFile, text);
    
    // Use mail command with file input instead of echo
    const command = `mail -s "${subject}" -r "${fromEmail}" "${to}" < ${tempFile}`;
    
    await execAsync(command);
    
    // Clean up temp file
    unlinkSync(tempFile);
    
    console.log(`✅ Email sent successfully from ${fromEmail} to ${to}`);
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('❌ Email sending failed:', errorMessage);
    return { success: false, error: errorMessage };
  }
}