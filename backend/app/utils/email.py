import smtplib
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional
from app.config import settings

logger = logging.getLogger(__name__)

def send_password_reset_email(to_email: str, reset_url: str, user_name: Optional[str] = None) -> bool:
    """
    Sends a password reset email using configured SMTP settings.
    Returns True if successfully sent through SMTP.
    Returns False if SMTP is unconfigured or if SMTP handoff fails.
    Never logs passwords or tokens.
    """
    if not settings.is_smtp_configured:
        logger.warning(
            "SMTP is not configured (missing SMTP_HOST or SMTP_FROM_EMAIL). Cannot deliver email to recipient."
        )
        return False

    server = None
    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = f"Password Reset Request - {settings.PROJECT_NAME}"
        msg["From"] = settings.SMTP_FROM_EMAIL
        msg["To"] = to_email

        greeting = f"Hello {user_name}," if user_name else "Hello,"
        text_content = f"""{greeting}

You recently requested to reset your password for {settings.PROJECT_NAME}.
Click the link below to set a new password:

{reset_url}

This link is valid for {settings.RESET_TOKEN_EXPIRE_MINUTES} minutes and can only be used once.
If you did not request a password reset, please ignore this email.
"""

        html_content = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Reset Your Password</title>
</head>
<body style="font-family: Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b;">
  <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; padding: 32px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
    <h2 style="color: #0f172a; margin-top: 0; font-size: 20px;">Password Reset Request</h2>
    <p style="font-size: 14px; line-height: 1.6; color: #475569;">{greeting}</p>
    <p style="font-size: 14px; line-height: 1.6; color: #475569;">
      We received a request to reset your password for <strong>{settings.PROJECT_NAME}</strong>.
      Click the button below to choose a new password:
    </p>
    <div style="text-align: center; margin: 28px 0;">
      <a href="{reset_url}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; font-weight: bold; font-size: 14px; text-decoration: none; border-radius: 8px; display: inline-block;">
        Reset My Password
      </a>
    </div>
    <p style="font-size: 12px; color: #64748b; line-height: 1.5;">
      Or copy and paste this URL into your browser:<br>
      <a href="{reset_url}" style="color: #2563eb; word-break: break-all;">{reset_url}</a>
    </p>
    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;">
    <p style="font-size: 12px; color: #94a3b8; margin-bottom: 0;">
      This link will expire in {settings.RESET_TOKEN_EXPIRE_MINUTES} minutes and can only be used once.<br>
      If you did not request this change, you can safely ignore this email.
    </p>
  </div>
</body>
</html>"""

        msg.attach(MIMEText(text_content, "plain"))
        msg.attach(MIMEText(html_content, "html"))

        port = int(settings.SMTP_PORT) if settings.SMTP_PORT else 587
        server = smtplib.SMTP(settings.SMTP_HOST, port, timeout=15)

        if settings.SMTP_TLS:
            server.ehlo()
            server.starttls()
            server.ehlo()

        if settings.SMTP_USERNAME and settings.SMTP_PASSWORD:
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)

        server.sendmail(settings.SMTP_FROM_EMAIL, [to_email], msg.as_string())
        logger.info(f"Password reset email successfully handed off to SMTP server for {to_email}")
        return True
    except smtplib.SMTPAuthenticationError as e:
        logger.error(f"SMTP Authentication failed when attempting to send email to {to_email}: {e.smtp_code} {e.smtp_error}")
        return False
    except smtplib.SMTPException as e:
        logger.error(f"SMTP error occurred while sending email to {to_email}: {str(e)}")
        return False
    except Exception as e:
        logger.error(f"Unexpected error while sending email to {to_email}: {type(e).__name__} - {str(e)}")
        return False
    finally:
        if server:
            try:
                server.quit()
            except Exception:
                pass

