"""Flask API entrypoint for local demo and Vercel Python serverless deployment."""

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

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

from backend.config import Config, FRONTEND_DIR, get_database_path
from backend.database.seed import seed_database
from backend.modules.attendance import list_attendance, record_attendance
from backend.modules.fees import (
    get_dashboard_summary,
    list_fees,
    lookup_parent_fee_status,
    update_fee_record_payment,
)
from backend.modules.students import get_student_profile_by_roll, list_students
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
    CORS(app)

    runtime_db, storage_mode = _resolve_runtime_db_path(db_path)
    app.config["DB_PATH"] = runtime_db
    app.config["STORAGE_MODE"] = storage_mode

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

    @app.get("/api/summary")
    def api_summary():
        data = get_dashboard_summary(db_path=app.config["DB_PATH"])
        return jsonify({"ok": True, **data})

    @app.get("/api/students")
    def api_list_students():
        search = request.args.get("search", "")
        class_name = request.args.get("class_name", "")
        data = list_students(
            search=search,
            class_name=class_name,
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, **data})

    @app.get("/api/students/<roll_number>")
    def api_get_student(roll_number: str):
        data = get_student_profile_by_roll(
            roll_number=roll_number,
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, **data})

    @app.get("/api/parent/fee-status")
    def api_parent_fee_status():
        roll_number = request.args.get("roll_number", "")
        data = lookup_parent_fee_status(
            roll_number=roll_number,
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, **data})

    @app.get("/api/attendance")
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
    def api_record_attendance():
        payload = request.get_json(silent=True) or {}
        created = record_attendance(
            roll_number=payload.get("roll_number", ""),
            attendance_date=payload.get("attendance_date", ""),
            status=payload.get("status", ""),
            db_path=app.config["DB_PATH"],
        )
        return jsonify({"ok": True, "record": created}), 201

    @app.get("/api/fees")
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

    @app.patch("/api/fees/<int:fee_id>")
    @app.post("/api/fees/<int:fee_id>")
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
