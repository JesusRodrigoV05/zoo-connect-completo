import base64
import datetime
import os
import tempfile
import threading

from cryptography.hazmat.backends import default_backend
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa

KEYS_DIR = os.path.join(tempfile.gettempdir(), "zooconnect_rsa_keys")


def _get_keys_dir() -> str:
    return os.environ.get("RSA_KEYS_DIR") or KEYS_DIR


def _write_file_atomic(path: str, data: bytes, mode: int | None = None) -> None:
    tmp_path = f"{path}.tmp.{os.getpid()}"
    with open(tmp_path, "wb") as f:
        f.write(data)
    if mode is not None:
        try:
            os.chmod(tmp_path, mode)
        except OSError:
            pass
    os.replace(tmp_path, path)


class RSAManager:
    _current_keys = {}  # { (keys_dir, "YYYY-MM-DD"): (private_key, public_key_pem) }
    _lock = threading.Lock()

    @classmethod
    def _get_today_str(cls) -> str:
        return datetime.date.today().isoformat()

    @classmethod
    def get_keys(cls):
        today = cls._get_today_str()
        keys_dir = _get_keys_dir()
        cache_key = (keys_dir, today)

        with cls._lock:
            if cache_key in cls._current_keys:
                return cls._current_keys[cache_key]

            os.makedirs(keys_dir, mode=0o700, exist_ok=True)
            priv_path = os.path.join(keys_dir, f"private_{today}.pem")
            pub_path = os.path.join(keys_dir, f"public_{today}.pem")

            if os.path.exists(priv_path) and os.path.exists(pub_path):
                with open(priv_path, "rb") as f:
                    private_key = serialization.load_pem_private_key(
                        f.read(), password=None, backend=default_backend()
                    )
                with open(pub_path, "rb") as f:
                    public_key_pem = f.read().decode()

                cls._current_keys[cache_key] = (private_key, public_key_pem)
                return private_key, public_key_pem

            private_key = rsa.generate_private_key(
                public_exponent=65537,
                key_size=2048,
                backend=default_backend(),
            )
            public_key = private_key.public_key()
            public_key_pem = public_key.public_bytes(
                encoding=serialization.Encoding.PEM,
                format=serialization.PublicFormat.SubjectPublicKeyInfo,
            ).decode()

            private_pem_bytes = private_key.private_bytes(
                encoding=serialization.Encoding.PEM,
                format=serialization.PrivateFormat.PKCS8,
                encryption_algorithm=serialization.NoEncryption(),
            )
            _write_file_atomic(priv_path, private_pem_bytes, mode=0o600)
            _write_file_atomic(pub_path, public_key_pem.encode())

            cls._cleanup_old_keys(keys_dir=keys_dir, today=today)

            cls._current_keys[cache_key] = (private_key, public_key_pem)
            return private_key, public_key_pem

    @classmethod
    def _cleanup_old_keys(cls, keys_dir: str | None = None, today: str | None = None):
        target_dir = keys_dir or _get_keys_dir()
        target_today = today or cls._get_today_str()

        if os.path.isdir(target_dir):
            for filename in os.listdir(target_dir):
                if target_today not in filename:
                    try:
                        os.remove(os.path.join(target_dir, filename))
                    except OSError:
                        pass

        cls._current_keys = {
            k: v
            for k, v in cls._current_keys.items()
            if isinstance(k, tuple) and len(k) == 2 and k[1] == target_today
        }

    @classmethod
    def decrypt_password(cls, encrypted_password_b64: str) -> str:
        try:
            private_key, _ = cls.get_keys()
            encrypted_data = base64.b64decode(encrypted_password_b64)
            decrypted = private_key.decrypt(encrypted_data, padding.PKCS1v15())
            return decrypted.decode()
        except Exception as e:
            raise ValueError(
                f"No se pudo descifrar la contraseña. Es posible que la llave haya expirado. {str(e)}"
            )
