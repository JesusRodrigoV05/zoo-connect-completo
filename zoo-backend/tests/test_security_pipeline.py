import json
from datetime import datetime, timedelta, timezone

from app.core import report_service
from app.core.security_events import publisher, worker
from app.core.security_events.events import SecurityEventType
from app.core.security_events.policies import (
    dedupe_redis_key,
    get_event_severity,
    should_aggregate,
    should_ignore,
    should_log_event,
)
from app.core.security_events.schemas import SecurityLogEvent
from app.core.security_events.service import sanitize_event


class DummyRedis:
    def __init__(self):
        self.store = {}

    def incr(self, key):
        self.store[key] = self.store.get(key, 0) + 1
        return self.store[key]

    def expire(self, key, ttl):
        self.store[f"ttl:{key}"] = ttl
        return True

    def rpush(self, key, value):
        bucket = self.store.setdefault(key, [])
        bucket.append(value)
        return len(bucket)

    def lrange(self, key, start, end):
        bucket = self.store.get(key, [])
        return bucket[start:end + 1]

    def llen(self, key):
        return len(self.store.get(key, []))


def test_user_id_accepts_str_and_coerces_int():
    event_str = SecurityLogEvent(
        event_type=SecurityEventType.ROLE_CHANGED,
        severity="CRITICAL",
        user_id="ana.admin.lopez",
        module="roles",
        action="update_role_permissions",
        status="success",
    )
    event_int = SecurityLogEvent(
        event_type=SecurityEventType.ROLE_CHANGED,
        severity="CRITICAL",
        user_id=42,
        module="roles",
        action="update_role_permissions",
        status="success",
    )
    assert event_str.user_id == "ana.admin.lopez"
    assert event_int.user_id == "42"


def test_publish_security_event_success(monkeypatch):
    event = SecurityLogEvent(
        event_type=SecurityEventType.LOGIN_FAILED,
        severity="WARN",
        module="auth",
        action="login",
        status="failure",
        metadata={"attempted_email": "foo@example.com"},
    )

    monkeypatch.setattr(publisher, "enqueue_security_event", lambda ev: True)
    assert publisher.publish_security_event(event) is True


def test_publish_security_event_fallback_silent(monkeypatch):
    event = SecurityLogEvent(
        event_type=SecurityEventType.LOGIN_FAILED,
        severity="WARN",
        module="auth",
        action="login",
        status="failure",
    )

    def bad_enqueue(ev):
        raise RuntimeError("worker unavailable")

    monkeypatch.setattr(publisher, "enqueue_security_event", bad_enqueue)
    assert publisher.publish_security_event(event) is False


def test_sanitize_event_strips_sensitive_keys():
    event = SecurityLogEvent(
        event_type=SecurityEventType.PASSWORD_CHANGED,
        severity="CRITICAL",
        module="auth",
        action="reset_password",
        status="success",
        metadata={
            "password": "should-be-dropped",
            "access_token": "should-be-dropped",
            "api_secret": "should-be-dropped",
            "reason": "user_request",
        },
    )
    sanitized = sanitize_event(event)
    assert sanitized.metadata == {"reason": "user_request"}


def test_worker_persist_retry_and_audit_fields(monkeypatch):
    calls = []

    def flaky_create_audit_log(*args, **kwargs):
        calls.append(kwargs)
        if len(calls) == 1:
            raise RuntimeError("db busy")

    monkeypatch.setattr(worker.crud_audit, "create_audit_log", flaky_create_audit_log)
    monkeypatch.setattr(worker.time, "sleep", lambda _: None)
    event = SecurityLogEvent(
        event_type=SecurityEventType.PASSWORD_CHANGED,
        severity="CRITICAL",
        user_id="ana.admin.lopez",
        ip="203.0.113.10",
        module="auth",
        action="reset_password",
        status="success",
        metadata={"attempted_email": "ana@example.com"},
    )

    assert worker._persist(event) is True
    assert len(calls) == 2
    persisted = calls[-1]
    assert persisted["event"] == SecurityEventType.PASSWORD_CHANGED.value
    assert persisted["log_type"] == "security"
    assert persisted["action"] == "auth.reset_password"
    assert persisted["user_id"] == "ana.admin.lopez"
    assert persisted["attempted_email"] == "ana@example.com"
    assert persisted["ip_address"] == "203.0.113.10"
    detail = json.loads(persisted["detail"])
    assert detail["category"] == "auth"
    assert detail["severity"] == "CRITICAL"
    assert detail["dedup_count"] == 1


def test_worker_deduplicates_repeated_login_failures(monkeypatch):
    fake_redis = DummyRedis()
    monkeypatch.setattr(worker, "_get_redis_client", lambda: fake_redis)
    created = []

    def fake_create_audit_log(*args, **kwargs):
        created.append((args, kwargs))

    monkeypatch.setattr(worker.crud_audit, "create_audit_log", fake_create_audit_log)
    worker._ACTIVE_BUCKETS.clear()

    event = SecurityLogEvent(
        event_type=SecurityEventType.LOGIN_FAILED,
        severity="WARN",
        module="auth",
        action="login",
        status="failure",
        user_id="uno.visitante.test",
        ip="127.0.0.1",
        metadata={"attempted_email": "test@example.com"},
    )

    worker.reset_metrics()
    worker._process_event(event)
    worker._process_event(event)

    bucket_key = (event.event_type, event.user_id, event.ip, event.module, event.action)
    assert worker._ACTIVE_BUCKETS[bucket_key]["count"] == 2

    worker._ACTIVE_BUCKETS[bucket_key]["last_seen"] = datetime.now(timezone.utc) - timedelta(seconds=61)
    worker._flush_due_buckets()

    assert len(created) == 1
    assert created[0][1]["attempted_email"].endswith("(x2)")
    assert worker.get_metrics()["events_aggregated"] >= 1


def test_worker_persists_to_dlq_after_retry_exhaustion(monkeypatch):
    fake_redis = DummyRedis()
    monkeypatch.setattr(worker, "_get_redis_client", lambda: fake_redis)
    monkeypatch.setattr(worker.time, "sleep", lambda _: None)

    def fail_create_audit_log(*args, **kwargs):
        raise RuntimeError("db unavailable")

    monkeypatch.setattr(worker.crud_audit, "create_audit_log", fail_create_audit_log)

    event = SecurityLogEvent(
        event_type=SecurityEventType.PASSWORD_CHANGED,
        severity="CRITICAL",
        module="auth",
        action="reset_password",
        status="success",
    )

    worker.reset_metrics()
    assert worker._persist(event) is True

    assert fake_redis.llen(worker.DLQ_KEY) == 1
    metrics = worker.get_metrics()
    assert metrics["dlq_count"] == 1
    assert metrics["persist_failures"] >= 1


def test_worker_reconnects_redis_after_connection_error(monkeypatch):
    client_calls = {"created": 0}

    class FlakyRedis:
        def __init__(self):
            self.incr_calls = 0

        def incr(self, key):
            self.incr_calls += 1
            if self.incr_calls == 1:
                raise ConnectionError("redis down")
            return 2

        def expire(self, key, ttl):
            return True

    shared_client = FlakyRedis()

    def build_client():
        client_calls["created"] += 1
        return shared_client

    monkeypatch.setattr(worker, "_create_redis_client", build_client)
    monkeypatch.setattr(worker, "_REDIS_CLIENT", None)
    worker.reset_metrics()

    event = SecurityLogEvent(
        event_type=SecurityEventType.LOGIN_FAILED,
        severity="WARN",
        module="auth",
        action="login",
        status="failure",
        user_id="siete.visitante.test",
        ip="127.0.0.1",
    )

    assert worker._increment_aggregate_counter(event) == 2
    metrics = worker.get_metrics()
    assert metrics["redis_reconnects"] == 1
    assert client_calls["created"] >= 2


def test_policies_ignore_and_severity():
    event = SecurityLogEvent(
        event_type=SecurityEventType.LOGIN_FAILED,
        severity="INFO",
        module="auth",
        action="login",
        status="failure",
    )

    assert should_ignore(event) is True
    assert should_log_event(event) is False
    assert get_event_severity(event).value == "WARN"

    event2 = SecurityLogEvent(
        event_type=SecurityEventType.PASSWORD_CHANGED,
        severity="CRITICAL",
        module="auth",
        action="reset_password",
        status="success",
    )
    assert should_ignore(event2) is False
    assert get_event_severity(event2).value == "CRITICAL"
    assert should_aggregate(event2) is False
    assert dedupe_redis_key(event2).startswith("security:event:")


def test_report_service_pure_python_pdf_fallback(monkeypatch):
    monkeypatch.setattr(report_service, "WEASYPRINT_AVAILABLE", False)
    monkeypatch.setattr(report_service, "HTML", None)

    pdf_bytes = report_service.ReportService._render_pdf(
        "operativo/diario.html",
        {
            "usuario_generador": "admin@example.com",
            "tareas_total": 1,
            "tareas_completadas": 1,
            "tareas_pendientes": 0,
            "alertas_tareas": [],
            "tareas": [
                {
                    "hora": "08:00",
                    "descripcion": "Alimentar leones",
                    "zona": "Sabana",
                    "asignado_a": "cuidador@example.com",
                    "estado": "Completada",
                }
            ],
        },
    )

    assert pdf_bytes.startswith(b"%PDF-1.4\n")
    assert b"xref\n" in pdf_bytes
    assert pdf_bytes.endswith(b"%%EOF\n")
    assert b"Diario Operativo" in pdf_bytes


def test_worker_retries_and_dlq_with_real_create_audit_log_failure(monkeypatch):
    fake_redis = DummyRedis()
    monkeypatch.setattr(worker, "_get_redis_client", lambda: fake_redis)
    monkeypatch.setattr(worker.time, "sleep", lambda _: None)
    monkeypatch.setattr(worker.crud_audit, "lookup_ip", lambda ip: None)

    state = {"commits": 0, "rollbacks": 0}

    class FailingSession:
        def add(self, obj):
            pass

        def commit(self):
            state["commits"] += 1
            raise RuntimeError("db commit failed")

        def rollback(self):
            state["rollbacks"] += 1

        def close(self):
            pass

    monkeypatch.setattr(worker.crud_audit, "SessionLocal", FailingSession)

    long_email = ("a" * 210) + "@example.com"
    event = SecurityLogEvent(
        event_type=SecurityEventType.PERMISSION_CHANGED,
        severity="CRITICAL",
        user_id="ana.admin.lopez",
        module="permissions",
        action="update_user_permissions",
        status="success",
        metadata={"attempted_email": long_email},
    )

    worker.reset_metrics()
    assert worker._persist(event, count=3) is True
    assert state["commits"] == worker.MAX_PERSIST_RETRIES
    assert state["rollbacks"] == worker.MAX_PERSIST_RETRIES
    assert fake_redis.llen(worker.DLQ_KEY) == 1
    dlq_payload = json.loads(fake_redis.lrange(worker.DLQ_KEY, 0, 0)[0])
    assert len(dlq_payload["attempted_email"]) == 200
    assert dlq_payload["attempted_email"].endswith(" (x3)")
    assert worker.get_metrics()["persist_failures"] == worker.MAX_PERSIST_RETRIES
    assert worker.get_metrics()["dlq_count"] == 1


def test_report_service_enables_jinja2_autoescape():
    assert report_service.env.autoescape("operativo/diario.html") is True
    assert report_service.env.autoescape("veterinaria/ficha_clinica.html") is True
    assert report_service.env.autoescape("inventario/kardex.html") is True


def test_rsa_manager_import_does_not_create_repo_temp_keys():
    import importlib
    from pathlib import Path
    from app.core import rsa_manager

    backend_dir = Path(__file__).resolve().parents[1]
    repo_temp_keys = backend_dir / "temp_keys"
    importlib.reload(rsa_manager)
    assert not repo_temp_keys.exists()


def test_rsa_manager_lazy_generation_roundtrip_and_reload(tmp_path, monkeypatch):
    import base64
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import padding
    from app.core.rsa_manager import RSAManager

    keys_dir = tmp_path / "rsa_keys"
    monkeypatch.setenv("RSA_KEYS_DIR", str(keys_dir))
    RSAManager._current_keys.clear()
    assert not keys_dir.exists()

    _, public_key_pem = RSAManager.get_keys()
    assert keys_dir.is_dir()

    public_key = serialization.load_pem_public_key(public_key_pem.encode())
    secret = "ClaveSegura123!"
    encrypted_b64 = base64.b64encode(
        public_key.encrypt(secret.encode(), padding.PKCS1v15())
    ).decode()

    assert RSAManager.decrypt_password(encrypted_b64) == secret

    # Clear in-memory cache and confirm reload from persisted files decrypts identically
    RSAManager._current_keys.clear()
    assert RSAManager.decrypt_password(encrypted_b64) == secret



