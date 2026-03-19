import nodemailer from "nodemailer";

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
}

// Create transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: parseInt(process.env.SMTP_PORT || "587"),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Verify connection
transporter.verify((error: any) => {
  if (error) {
    console.error("SMTP connection error:", error);
  } else {
    console.log("✅ SMTP server ready");
  }
});

export const sendEmail = async ({ to, subject, html }: EmailOptions) => {
  try {
    const mailOptions = {
      from: `"Campus Lost & Found" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`📧 Email sent to ${to}:`, info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error("Email sending error:", error);
    throw new Error("Failed to send email");
  }
};

// Email templates
export const emailTemplates = {
  welcome: (name: string, collegeName: string) => ({
    subject: `Welcome to ${collegeName} Lost & Found!`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Welcome to Campus Lost & Found!</h2>
        <p>Hello ${name},</p>
        <p>Your account has been successfully created for <strong>${collegeName}</strong>.</p>
        <p>You can now:</p>
        <ul>
          <li>Report lost items</li>
          <li>Browse found items</li>
          <li>Connect with finders/owners</li>
          <li>Track your items</li>
        </ul>
        <p>Start exploring: <a href="${process.env.FRONTEND_URL}/dashboard">${process.env.FRONTEND_URL}/dashboard</a></p>
        <hr>
        <p style="color: #666; font-size: 12px;">This is an automated message, please do not reply.</p>
      </div>
    `,
  }),

  verifyEmail: (name: string, token: string) => ({
    subject: "Verify Your Email Address",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Email Verification</h2>
        <p>Hello ${name},</p>
        <p>Please verify your email address by clicking the button below:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${process.env.FRONTEND_URL}/verify-email/${token}" 
             style="background-color: #2563eb; color: white; padding: 12px 24px; 
                    text-decoration: none; border-radius: 5px; display: inline-block;">
            Verify Email Address
          </a>
        </div>
        <p>Or copy this link: <br>
        <code style="background: #f3f4f6; padding: 8px; display: block; word-break: break-all;">
          ${process.env.FRONTEND_URL}/verify-email/${token}
        </code></p>
        <p>This link will expire in <strong>24 hours</strong>.</p>
        <p>If you didn't create an account, you can ignore this email.</p>
        <hr>
        <p style="color: #666; font-size: 12px;">© ${new Date().getFullYear()} Campus Lost & Found</p>
      </div>
    `,
  }),

  resetPassword: (name: string, token: string) => ({
    subject: "Reset Your Password",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Password Reset Request</h2>
        <p>Hello ${name},</p>
        <p>We received a request to reset your password. Click the button below to proceed:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${process.env.FRONTEND_URL}/reset-password/${token}" 
             style="background-color: #2563eb; color: white; padding: 12px 24px; 
                    text-decoration: none; border-radius: 5px; display: inline-block;">
            Reset Password
          </a>
        </div>
        <p>Or copy this link: <br>
        <code style="background: #f3f4f6; padding: 8px; display: block; word-break: break-all;">
          ${process.env.FRONTEND_URL}/reset-password/${token}
        </code></p>
        <p>This link will expire in <strong>1 hour</strong>.</p>
        <p>If you didn't request this, please ignore this email or contact support.</p>
        <hr>
        <p style="color: #666; font-size: 12px;">© ${new Date().getFullYear()} Campus Lost & Found</p>
      </div>
    `,
  }),

  passwordChanged: (name: string) => ({
    subject: "Password Changed Successfully",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Password Updated</h2>
        <p>Hello ${name},</p>
        <p>Your password has been successfully changed.</p>
        <p>If you didn't make this change, please contact your college admin immediately.</p>
        <div style="background: #fef2f2; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="color: #991b1b; margin: 0;">⚠️ Didn't request this? Contact support immediately.</p>
        </div>
        <hr>
        <p style="color: #666; font-size: 12px;">© ${new Date().getFullYear()} Campus Lost & Found</p>
      </div>
    `,
  }),

  emailVerified: (name: string) => ({
    subject: "Email Verified Successfully",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Email Verified!</h2>
        <p>Hello ${name},</p>
        <p>Your email address has been successfully verified.</p>
        <p>You now have full access to all features:</p>
        <ul>
          <li>Post lost & found items</li>
          <li>Chat with other users</li>
          <li>Receive match notifications</li>
        </ul>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${process.env.FRONTEND_URL}/dashboard" 
             style="background-color: #2563eb; color: white; padding: 12px 24px; 
                    text-decoration: none; border-radius: 5px; display: inline-block;">
            Go to Dashboard
          </a>
        </div>
        <hr>
        <p style="color: #666; font-size: 12px;">© ${new Date().getFullYear()} Campus Lost & Found</p>
      </div>
    `,
  }),

  itemMatch: (name: string, itemName: string, matchScore: number) => ({
    subject: `🎯 Potential Match Found: ${itemName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Potential Match Found!</h2>
        <p>Hello ${name},</p>
        <p>We found a potential match for your item <strong>"${itemName}"</strong> with <strong>${Math.round(matchScore * 100)}%</strong> similarity.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${process.env.FRONTEND_URL}/matches" 
             style="background-color: #2563eb; color: white; padding: 12px 24px; 
                    text-decoration: none; border-radius: 5px; display: inline-block;">
            View Match
          </a>
        </div>
        <hr>
        <p style="color: #666; font-size: 12px;">© ${new Date().getFullYear()} Campus Lost & Found</p>
      </div>
    `,
  }),

  chatRequest: (name: string, senderName: string, itemName: string) => ({
    subject: `💬 New Chat Request: ${itemName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">New Chat Request</h2>
        <p>Hello ${name},</p>
        <p><strong>${senderName}</strong> wants to chat with you about <strong>"${itemName}"</strong>.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${process.env.FRONTEND_URL}/chats" 
             style="background-color: #2563eb; color: white; padding: 12px 24px; 
                    text-decoration: none; border-radius: 5px; display: inline-block;">
            View Chat
          </a>
        </div>
        <hr>
        <p style="color: #666; font-size: 12px;">© ${new Date().getFullYear()} Campus Lost & Found</p>
      </div>
    `,
  }),
};
