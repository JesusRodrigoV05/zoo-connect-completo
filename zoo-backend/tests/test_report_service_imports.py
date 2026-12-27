import importlib


def test_app_imports_and_security_module_not_shadowed():
    app_module = importlib.import_module("app.main")
    security_module = importlib.import_module("app.core.security")
    security_events_pkg = importlib.import_module("app.core.security_events")

    assert app_module.app.title == "ZooConnect API"
    assert security_module.__file__.endswith("app/core/security.py")
    assert hasattr(security_module, "create_access_token")
    assert hasattr(security_events_pkg, "publish_security_event")
