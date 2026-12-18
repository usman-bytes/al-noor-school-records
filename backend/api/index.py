"""Flask API entrypoint for local demo and Vercel Python serverless deployment."""

from functools import wraps
from pathlib import Path
import os
import shutil
import sys
import types

# Support both repo-root execution (python -m backend.api.index) and
# Vercel Services execution where root="backend" makes backend/ the service root.
SERVICE_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = SERVICE_ROOT.parent
if (REPO_ROOT / "backend").is_dir():
    if str(REPO_ROOT) not in sys.path:
        sys.path.insert(0, str(REPO_ROOT))
else:
    if str(SERVICE_ROOT) not in sys.path:
        sys.path.insert(0, str(SERVICE_ROOT))
    if "backend" not in sys.modules:
        backend_pkg = types.ModuleType("backend")
        backend_pkg.__path__ = [str(SERVICE_ROOT)]
        sys.modules["backend"] = backend_pkg

from flask import Flask, Response, jsonify, request, send_from_directory, session
from flask_cors import CORS

from backend.config import Config, FRONTEND_DIR, get_database_path
from backend.database.seed import seed_database
from backend.modules.attendance import (
    delete_attendance,
    list_attendance,
    record_attendance,
    update_attendance,
)
from backend.modules.auth import authenticate_staff
from backend.modules.fees import (
    create_fee_record,
    edit_fee_record,
    get_dashboard_summary,
    list_fees,
    lookup_parent_fee_status,
    remove_fee_record,
    update_fee_record_payment,
)
from backend.modules.pdf_report import build_student_performance_pdf
from backend.modules.settings import (
    change_staff_password,
    create_custom_field,
    list_custom_fields,
    remove_custom_field,
)
from backend.modules.students import (
    create_student_record,
    get_student_profile_by_roll,
    list_students,
)
from backend.validation.input_validation import AppError


def _resolve_runtime_db_path(custom_db_path: Path | str | None = None) -> tuple[Path, str]:
    """Resolve database path, handling read-only Vercel serverless filesystems safely."""
    if custom_db_path is not None:
        resolved = Path(custom_db_path)
        seed_database(resolved, reset=False)
        return resolved, "custom"

    if os.environ.get("VERCEL"):
        tmp_db = Path("/tmp/al_noor_school.db")
        if not tmp_db.exists():
            bundled_db = get_database_path()
            if bundled_db.exists():
                shutil.copy2(bundled_db, tmp_db)
            else:
                seed_database(tmp_db, reset=False)
        return tmp_db, "ephemeral-serverless"

    local_db = get_database_path()
    seed_database(local_db, reset=False)
    return local_db, "local-sqlite"


def create_app(db_path: Path | str | None = None) -> Flask:
    """Create and configure the Flask application."""
    app = Flask(__name__)
    app.config.from_object(Config)
    app.secret_key = Config.SECRET_KEY
    CORS(app, supports_credentials=True)

    runtime_db, storage_mode = _resolve_runtime_db_path(db_path)
    app.config["DB_PATH"] = runtime_db
    app.config["STORAGE_MODE"] = storage_mode

    def require_staff_auth(view_fn):
        """Restrict staff-only endpoints to authenticated staff admin sessions."""

        @wraps(view_fn)
        def wrapped(*args, **kwargs):
            if not session.get("staff_user"):
                return (
                    jsonify(
                        {
                            "ok": False,
                            "auth_required": True,
                            "error": "Staff authentication required. Please sign in to continue.",
                        }
                    ),
                    401,
                )
            return view_fn(*args, **kwargs)

        return wrapped

    @app.errorhandler(AppError)
    def handle_app_error(err: AppError):
        return jsonify({"ok": False, "error": err.message}), err.status_code

    @app.errorhandler(404)
    def handle_not_found(_err):
        if request.path.startswith("/api/"):
            return jsonify({"ok": False, "error": "API endpoint not found."}), 404
        return _serve_frontend_path(request.path.lstrip("/"))

    @app.errorhandler(500)
    def handle_internal_error(_err):
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "An unexpected server error occurred. Please try again.",
                }
            ),
            500,
        )

    @app.get("/api/health")
    def health_check():
        return jsonify(
            {
                "ok": True,
                "app": Config.APP_NAME,
                "storage_mode": app.config["STORAGE_MODE"],
            }
        )

    @app.post("/api/auth/login")
    def api_auth_login():
        payload = request.get_json(silent=True) or {}
        user = authenticate_staff(
            username=payload.get("username", ""),
            password=payload.get("password", ""),
            db_path=app.config["DB_PATH"],
        )
        session["staff_user"] = user["username"]
        session["staff_name"] = user["full_name"]
        return jsonify({"ok": True, "user": user})

    @app.post("/api/auth/logout")
    def api_auth_logout():
        session.clear()
        return jsonify({"ok": True})

    @app.get("/api/auth/me")
    def api_auth_me():
        username = session.get("staff_user")
        if not username:
            return jsonify({"ok": True, "authenticated": False, "user": None})
        return jsonify(
            {
                "ok": True,
                "authenticated": True,
                "user": {
                    "username": username,
                    "full_name": session.get("staff_name", "School Administrator"),
                },
            }
        )

    @app.get("/api/summary")
    @require_staff_auth
    def api_summary():
        data = get_dashboard_summary(db_path=app.config["DB_PATH"])
        return jsonify({"ok": True, **data})

    @app.get("/api/students")
    @require_staff_auth
    def api_list_students():
        search = request.args.get("search", "")
        class_name = request.args.get("class_name", "")
        data = list_students(
            search=search,
            class_name=class_name,
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, **data})

    @app.post("/api/students")
    @require_staff_auth
    def api_create_student():
        payload = request.get_json(silent=True) or {}
        created = create_student_record(
            roll_number=payload.get("roll_number", ""),
            full_name=payload.get("full_name", ""),
            class_name=payload.get("class_name", ""),
            section=payload.get("section", "A"),
            monthly_fee=payload.get("monthly_fee"),
            paid_amount=payload.get("paid_amount", 0),
            fee_month=payload.get("fee_month", "November 2026"),
            custom_values=payload.get("custom_fields"),
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, "student": created}), 201

    @app.get("/api/students/<roll_number>")
    @require_staff_auth
    def api_get_student(roll_number: str):
        data = get_student_profile_by_roll(
            roll_number=roll_number,
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, **data})

    @app.get("/api/students/<roll_number>/report-pdf")
    @require_staff_auth
    def api_student_report_pdf(roll_number: str):
        pdf_bytes, filename = build_student_performance_pdf(
            roll_number=roll_number,
            db_path=app.config["DB_PATH"],
        )
        return Response(
            pdf_bytes,
            mimetype="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
                "Cache-Control": "no-store",
            },
        )

    @app.get("/api/parent/fee-status")
    def api_parent_fee_status():
        roll_number = request.args.get("roll_number", "")
        data = lookup_parent_fee_status(
            roll_number=roll_number,
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, **data})

    @app.get("/api/attendance")
    @require_staff_auth
    def api_list_attendance():
        class_name = request.args.get("class_name", "")
        attendance_date = request.args.get("date", "")
        search = request.args.get("search", "")
        data = list_attendance(
            class_name=class_name,
            attendance_date=attendance_date,
            search=search,
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, **data})

    @app.post("/api/attendance")
    @require_staff_auth
    def api_record_attendance():
        payload = request.get_json(silent=True) or {}
        created = record_attendance(
            roll_number=payload.get("roll_number", ""),
            attendance_date=payload.get("attendance_date", ""),
            status=payload.get("status", ""),
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, "record": created}), 201

    @app.put("/api/attendance/<int:attendance_id>")
    @app.patch("/api/attendance/<int:attendance_id>")
    @require_staff_auth
    def api_edit_attendance(attendance_id: int):
        payload = request.get_json(silent=True) or {}
        updated = update_attendance(
            attendance_id=attendance_id,
            attendance_date=payload.get("attendance_date", ""),
            status=payload.get("status", ""),
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, "record": updated})

    @app.delete("/api/attendance/<int:attendance_id>")
    @require_staff_auth
    def api_delete_attendance(attendance_id: int):
        delete_attendance(
            attendance_id=attendance_id,
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True})

    @app.get("/api/fees")
    @require_staff_auth
    def api_list_fees():
        class_name = request.args.get("class_name", "")
        fee_month = request.args.get("fee_month", "")
        status = request.args.get("status", "")
        search = request.args.get("search", "")
        data = list_fees(
            class_name=class_name,
            fee_month=fee_month,
            status=status,
            search=search,
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, **data})

    @app.post("/api/fees")
    @require_staff_auth
    def api_create_fee():
        payload = request.get_json(silent=True) or {}
        created = create_fee_record(
            roll_number=payload.get("roll_number", ""),
            fee_month=payload.get("fee_month", ""),
            fee_amount=payload.get("fee_amount"),
            paid_amount=payload.get("paid_amount", 0),
            due_date=payload.get("due_date"),
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, "record": created}), 201

    @app.patch("/api/fees/<int:fee_id>")
    @app.post("/api/fees/<int:fee_id>")
    @require_staff_auth
    def api_update_fee(fee_id: int):
        payload = request.get_json(silent=True) or {}
        if "paid_amount" not in payload:
            return jsonify({"ok": False, "error": "paid_amount is required."}), 400
        result = update_fee_record_payment(
            fee_id=fee_id,
            paid_amount=payload.get("paid_amount"),
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, **result})

    @app.put("/api/fees/<int:fee_id>")
    @require_staff_auth
    def api_edit_fee_full(fee_id: int):
        payload = request.get_json(silent=True) or {}
        updated = edit_fee_record(
            fee_id=fee_id,
            fee_month=payload.get("fee_month", ""),
            fee_amount=payload.get("fee_amount"),
            paid_amount=payload.get("paid_amount", 0),
            due_date=payload.get("due_date"),
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, "record": updated})

    @app.delete("/api/fees/<int:fee_id>")
    @require_staff_auth
    def api_delete_fee(fee_id: int):
        remove_fee_record(fee_id=fee_id, db_path=app.config["DB_PATH"])
        return jsonify({"ok": True})

    @app.get("/api/settings/custom-fields")
    @require_staff_auth
    def api_get_custom_fields():
        fields = list_custom_fields(db_path=app.config["DB_PATH"])
        return jsonify({"ok": True, "fields": fields})

    @app.post("/api/settings/custom-fields")
    @require_staff_auth
    def api_add_custom_field():
        payload = request.get_json(silent=True) or {}
        created = create_custom_field(
            field_label=payload.get("field_label", ""),
            field_type=payload.get("field_type", "text"),
            is_required=payload.get("is_required", False),
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, "field": created}), 201

    @app.delete("/api/settings/custom-fields/<int:field_id>")
    @require_staff_auth
    def api_delete_custom_field(field_id: int):
        remove_custom_field(field_id=field_id, db_path=app.config["DB_PATH"])
        return jsonify({"ok": True})

    @app.post("/api/settings/password")
    @require_staff_auth
    def api_change_staff_password():
        payload = request.get_json(silent=True) or {}
        result = change_staff_password(
            username=session["staff_user"],
            current_password=payload.get("current_password", ""),
            new_password=payload.get("new_password", ""),
            confirm_password=payload.get("confirm_password", ""),
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, **result})

    def _serve_frontend_path(relative_path: str):
        """Serve Vite build (dist) or raw frontend locally; return 404 JSON on split API service."""
        if not FRONTEND_DIR.exists():
            return jsonify({"ok": False, "error": "Route not found on API service."}), 404

        dist_dir = FRONTEND_DIR / "dist"
        if dist_dir.exists():
            candidate = dist_dir / relative_path
            if relative_path and candidate.is_file():
                return send_from_directory(dist_dir, relative_path)
            return send_from_directory(dist_dir, "index.html")

        # Serve public assets at root (favicon.ico, manifest.json, sw.js, icons/...)
        public_dir = FRONTEND_DIR / "public"
        if relative_path:
            public_candidate = public_dir / relative_path
            if public_candidate.is_file():
                return send_from_directory(public_dir, relative_path)
            frontend_candidate = FRONTEND_DIR / relative_path
            if frontend_candidate.is_file():
                return send_from_directory(FRONTEND_DIR, relative_path)
        return send_from_directory(FRONTEND_DIR, "index.html")

    @app.get("/")
    def serve_index():
        return _serve_frontend_path("")

    @app.get("/<path:asset_path>")
    def serve_assets(asset_path: str):
        if asset_path.startswith("api/"):
            return jsonify({"ok": False, "error": "API endpoint not found."}), 404
        return _serve_frontend_path(asset_path)

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=Config.PORT, debug=Config.DEBUG)
