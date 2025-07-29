const sgMail = require('@sendgrid/mail');
require('dotenv').config({ path: '.env.local' });

sgMail.setApiKey(process.env.SENDGRID_API_KEY);

const msg = {
  to: 'testmail@deegwa.com',
  from: process.env.SENDGRID_FROM_EMAIL,
  subject: 'SendGrid Test from Deegwa',
  text: 'This is a test email sent through SendGrid from your deegwa.com email system!',
  html: '<p>This is a <strong>test email</strong> sent through SendGrid from your deegwa.com email system!</p>'
};

console.log('Sending email from:', process.env.SENDGRID_FROM_EMAIL);
console.log('Sending email to:', msg.to);

sgMail.send(msg).then(() => {
  console.log('✅ Email sent successfully through SendGrid!');
}).catch((error) => {
  console.error('❌ SendGrid Error:', error.response ? error.response.body : error);
});
