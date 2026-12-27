import os
import pathlib
import sys

from cryptography.fernet import Fernet

# Ensure project root is on sys.path so 'app' package can be imported during tests
ROOT = pathlib.Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# Safe test defaults so bare `pytest` works without manually exporting env vars
_TEST_ENV_DEFAULTS = {
    "DATABASE_URL": "sqlite:///:memory:",
    "SECRET_KEY": "test-secret-key",
    "DEFAULT_ADMIN_EMAIL": "admin@example.com",
    "DEFAULT_ADMIN_PASSWORD": "TestPassword123!",
    "CLOUDINARY_CLOUD_NAME": "test-cloud",
    "CLOUDINARY_API_KEY": "test-key",
    "CLOUDINARY_API_SECRET": "test-secret",
    "POSTMARK_SERVER_TOKEN": "test-postmark",
    "MAIL_USERNAME": "test",
    "MAIL_PASSWORD": "test",
    "MAIL_SERVER": "smtp.example.com",
    "MAIL_PORT": "587",
    "MAIL_FROM": "test@example.com",
    "TOTP_ENCRYPTION_KEY": Fernet.generate_key().decode(),
    "RECAPTCHA_SECRET_KEY": "test-recaptcha",
}

for _key, _value in _TEST_ENV_DEFAULTS.items():
    os.environ.setdefault(_key, _value)
