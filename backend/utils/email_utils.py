import smtplib
from email.message import EmailMessage
import os

def send_password_reset_email(to_email: str, reset_link: str, user_name: str = "User"):
    """
    Sends a password reset email to the specified user.
    If SMTP credentials are not configured in the environment,
    it falls back to printing the link to the console for testing.
    """
    # Fetch SMTP configuration from environment variables
    smtp_host = os.getenv("SMTP_HOST", "")
    smtp_port = os.getenv("SMTP_PORT", "587")
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    
    # Check if SMTP is fully configured
    if not smtp_host or not smtp_user or not smtp_password:
        print("\n" + "="*60)
        print("WARNING: SMTP credentials not fully configured in environment.")
        print(f"Fallback: A password reset was requested for {to_email}")
        print(f"Please click the following link to reset your password:\n{reset_link}")
        print("="*60 + "\n")
        return
        
    try:
        # Construct the email message
        msg = EmailMessage()
        msg.set_content(
            f"Hello {user_name},\n\n"
            f"You requested a password reset for your Skin Disease Detection account.\n"
            f"Please click the link below to set a new password:\n\n"
            f"{reset_link}\n\n"
            f"This link will expire in 15 minutes.\n"
            f"If you did not request this, please ignore this email.\n\n"
            f"Best regards,\n"
            f"Skin Disease Detection Team"
        )
        
        # Add a rich HTML version of the email with a stylish reset button
        # Define the HTML template for modern email clients. This replaces the plain text version.
        html_content = f"""
        <html>
            <!-- Use an inline style for the body to ensure consistent rendering across different email clients (like Gmail, Outlook) -->
            <body style="font-family: 'Inter', Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 40px 0;">
                <!-- Container div to act as a card, keeping the content centered with a clean white background and rounded corners -->
                <div style="max-width: 500px; margin: 0 auto; background-color: #ffffff; padding: 35px; border-radius: 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.03); border: 1px solid #e2e8f0;">
                    <!-- Email Header/Title -->
                    <h2 style="color: #0f172a; margin-top: 0; font-size: 24px; text-align: center; font-weight: 600;">Reset Your Password</h2>
                    
                    <!-- Personalized greeting dynamically injecting the user_name variable -->
                    <p style="color: #475569; font-size: 16px; line-height: 1.6;">Hello {user_name},</p>
                    
                    <!-- Body copy explaining the purpose of the email -->
                    <p style="color: #475569; font-size: 16px; line-height: 1.6;">We received a request to reset the password for your account. Click the button below to choose a new password.</p>
                    
                    <!-- Call To Action (CTA) Button Container -->
                    <div style="text-align: center; margin: 35px 0;">
                        <!-- The actual clickable button. We use an anchor tag <a> styled to look like a button because most email clients block JavaScript/form buttons. -->
                        <!-- The 'href' attribute is dynamically set to the reset_link containing the secure JWT token. -->
                        <a href="{reset_link}" style="background-color: #3b82f6; color: #ffffff; padding: 14px 32px; text-decoration: none; border-radius: 10px; font-weight: 600; font-size: 16px; display: inline-block; box-shadow: 0 4px 6px -1px rgba(59, 130, 246, 0.2), 0 2px 4px -1px rgba(59, 130, 246, 0.1);">
                            Reset Password
                        </a>
                    </div>
                    
                    <!-- Footer warning about link expiration for security purposes -->
                    <p style="color: #64748b; font-size: 14px; text-align: center; margin-top: 20px;">This link will expire in 15 minutes.</p>
                    <!-- Fallback instruction for users who didn't trigger this email -->
                    <p style="color: #64748b; font-size: 14px; text-align: center; margin-bottom: 0;">If you didn't request this, you can safely ignore this email.</p>
                </div>
            </body>
        </html>
        """
        
        # Attach the HTML string to the EmailMessage object as an alternative to the plain text body.
        # By setting subtype='html', we instruct the receiving email client (e.g., Gmail) to render this string as a web page rather than raw code.
        msg.add_alternative(html_content, subtype='html')
        
        msg['Subject'] = "Password Reset Request"
        msg['From'] = smtp_user
        msg['To'] = to_email
        
        # Connect to the SMTP server and send the email
        port = int(smtp_port)
        if port == 465:
            # Use SSL directly for port 465
            server = smtplib.SMTP_SSL(smtp_host, port)
        else:
            # Use TLS for 587 or 25
            server = smtplib.SMTP(smtp_host, port)
            server.starttls()
            
        server.login(smtp_user, smtp_password)
        server.send_message(msg)
        server.quit()
        
        print(f"Password reset email successfully sent to {to_email}")
        
    except Exception as e:
        error_msg = f"Failed to send email. SMTP Error: {str(e)}"
        print(error_msg)
        raise Exception(error_msg)
