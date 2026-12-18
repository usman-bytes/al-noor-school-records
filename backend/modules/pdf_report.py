"""Branded PDF performance report generator for a single student using fpdf2."""

from datetime import datetime
from pathlib import Path
from typing import Any

from fpdf import FPDF
from fpdf.enums import XPos, YPos

from backend.modules.students import get_student_profile_by_roll


def _safe_text(value: object) -> str:
    """Ensure text renders cleanly with built-in Helvetica Latin-1 PDF fonts."""
    text = "" if value is None else str(value)
    return text.encode("latin-1", "replace").decode("latin-1")


def _attendance_standing(pct: float, total_days: int) -> str:
    if total_days == 0:
        return "No Recorded Attendance"
    if pct >= 90:
        return "Excellent Standing"
    if pct >= 75:
        return "Satisfactory Standing"
    return "Needs Attendance Follow-Up"


class _AlNoorPDF(FPDF):
    """Custom FPDF subclass with Al-Noor Public School header and footer branding."""

    def header(self) -> None:
        # Deep Navy (#0F172A) school header bar
        self.set_fill_color(15, 23, 42)
        self.rect(0, 0, 210, 34, "F")

        # Indigo (#4F46E5) bottom accent stripe
        self.set_fill_color(79, 70, 229)
        self.rect(0, 34, 210, 2.5, "F")

        # School crest badge (left)
        self.set_fill_color(79, 70, 229)
        self.rect(14, 7, 19, 19, "F")
        self.set_draw_color(255, 255, 255)
        self.set_line_width(0.8)
        # Roof gable lines
        self.line(17, 15, 23.5, 10)
        self.line(23.5, 10, 30, 15)
        # White ledger rectangle
        self.set_fill_color(255, 255, 255)
        self.rect(18.5, 15, 10, 8.5, "F")
        # Cyan header bar inside emblem
        self.set_fill_color(6, 182, 212)
        self.rect(19.5, 16.2, 8, 1.4, "F")

        # School title & subtitle
        self.set_xy(38, 8)
        self.set_font("Helvetica", "B", 15)
        self.set_text_color(255, 255, 255)
        self.cell(
            120,
            7,
            "AL-NOOR PUBLIC SCHOOL",
            new_x=XPos.LMARGIN,
            new_y=YPos.NEXT,
        )

        self.set_x(38)
        self.set_font("Helvetica", "", 9.5)
        self.set_text_color(165, 243, 252)
        self.cell(
            120,
            5,
            "Student Overall Performance, Attendance & Fee Report",
            new_x=XPos.RIGHT,
            new_y=YPos.TOP,
        )

        # Right metadata stamp
        self.set_xy(145, 10)
        self.set_font("Helvetica", "", 8)
        self.set_text_color(203, 213, 225)
        self.cell(
            51,
            4.5,
            f"Issued: {datetime.now().strftime('%Y-%m-%d')}",
            align="R",
            new_x=XPos.LMARGIN,
            new_y=YPos.NEXT,
        )
        self.set_x(145)
        self.cell(51, 4.5, "Academic Records System", align="R")

        self.ln(18)

    def footer(self) -> None:
        self.set_y(-15)
        self.set_draw_color(226, 232, 240)
        self.line(14, self.get_y(), 196, self.get_y())
        self.set_font("Helvetica", "", 8)
        self.set_text_color(100, 116, 139)
        self.cell(
            140,
            8,
            "Al-Noor Public School Records System | Digitised Attendance & Fee Ledger",
        )
        self.cell(0, 8, f"Page {self.page_no()}", align="R")


def build_student_performance_pdf(
    roll_number: str,
    db_path: Path | str | None = None,
) -> tuple[bytes, str]:
    """Generate a branded PDF performance report for one student and return (bytes, filename)."""
    profile: dict[str, Any] = get_student_profile_by_roll(
        roll_number=roll_number, db_path=db_path
    )
    student = profile["student"]
    fees = profile["fees"]
    fee_summary = profile["fee_summary"]
    att_summary = profile["attendance_summary"]
    att_records = profile["attendance_records"]
    custom_fields = profile.get("custom_fields", [])

    pdf = _AlNoorPDF(orientation="P", unit="mm", format="A4")
    pdf.set_auto_page_break(auto=True, margin=18)
    pdf.set_margins(14, 42, 14)
    pdf.add_page()

    # Section 1: Student Profile Card
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(0, 7, "1. Student Profile", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.set_fill_color(248, 250, 252)
    pdf.set_draw_color(226, 232, 240)
    card_y = pdf.get_y()
    non_empty_custom = [cf for cf in custom_fields if cf.get("field_value")]
    extra_rows = (len(non_empty_custom) + 1) // 2
    box_height = 20 + extra_rows * 7
    pdf.rect(14, card_y, 182, box_height, "DF")

    pdf.set_xy(18, card_y + 3)
    pdf.set_font("Helvetica", "B", 9.5)
    pdf.set_text_color(79, 70, 229)
    pdf.cell(40, 6, f"Roll No: {_safe_text(student['roll_number'])}")
    pdf.set_text_color(15, 23, 42)
    pdf.cell(80, 6, f"Student Name: {_safe_text(student['full_name'])}")
    pdf.cell(
        54,
        6,
        f"Class: {_safe_text(student['class_name'])} (Sec {_safe_text(student['section'])})",
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )

    pdf.set_x(18)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(71, 85, 105)
    pdf.cell(
        0,
        5,
        f"Record Created: {_safe_text(student.get('created_at', '-'))}",
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )

    for i in range(0, len(non_empty_custom), 2):
        pdf.set_x(18)
        left_cf = non_empty_custom[i]
        pdf.set_font("Helvetica", "B", 8.5)
        pdf.set_text_color(51, 65, 85)
        pdf.cell(
            86,
            6,
            f"{_safe_text(left_cf['field_label'])}: {_safe_text(left_cf['field_value'])}",
        )
        if i + 1 < len(non_empty_custom):
            right_cf = non_empty_custom[i + 1]
            pdf.cell(
                86,
                6,
                f"{_safe_text(right_cf['field_label'])}: {_safe_text(right_cf['field_value'])}",
            )
        pdf.ln(6)

    pdf.set_y(card_y + box_height + 6)

    # Section 2: Overall Performance Snapshot
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(
        0,
        7,
        "2. Overall Performance & Account Summary",
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )

    snap_y = pdf.get_y()
    # Left box: Attendance Summary
    pdf.set_fill_color(238, 242, 255)
    pdf.set_draw_color(199, 210, 254)
    pdf.rect(14, snap_y, 88, 26, "DF")
    pdf.set_xy(18, snap_y + 3)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(79, 70, 229)
    pdf.cell(80, 5, "ATTENDANCE PERFORMANCE", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_x(18)
    pdf.set_font("Helvetica", "B", 15)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(
        80,
        8,
        f"{att_summary['attendance_percentage']}%",
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )
    pdf.set_x(18)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(51, 65, 85)
    standing = _attendance_standing(
        float(att_summary["attendance_percentage"]),
        int(att_summary["total_recorded_days"]),
    )
    pdf.cell(
        80,
        5,
        f"{att_summary['present_days']} Present / {att_summary['total_recorded_days']} Recorded Days ({standing})",
    )

    # Right box: Fee Summary
    unpaid_total = float(fee_summary["total_unpaid"])
    if unpaid_total == 0:
        pdf.set_fill_color(220, 252, 231)
        pdf.set_draw_color(187, 247, 208)
        fee_label_color = (22, 101, 52)
    else:
        pdf.set_fill_color(254, 243, 199)
        pdf.set_draw_color(253, 230, 138)
        fee_label_color = (146, 64, 14)

    pdf.rect(108, snap_y, 88, 26, "DF")
    pdf.set_xy(112, snap_y + 3)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(*fee_label_color)
    pdf.cell(80, 5, "FEE LEDGER SUMMARY", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_x(112)
    pdf.set_font("Helvetica", "B", 13)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(
        80,
        8,
        f"Outstanding: PKR {unpaid_total:,.2f}",
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )
    pdf.set_x(112)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(51, 65, 85)
    pdf.cell(
        80,
        5,
        f"Assigned: PKR {fee_summary['total_assigned']:,.0f} | Paid: PKR {fee_summary['total_paid']:,.0f}",
    )

    pdf.set_y(snap_y + 32)

    # Section 3: Fee Records Breakdown
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(0, 7, "3. Monthly Fee Breakdown", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    col_widths = [44, 30, 30, 30, 30, 18]
    headers = ["Fee Month", "Due Date", "Assigned", "Paid", "Unpaid", "Status"]
    pdf.set_fill_color(15, 23, 42)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 8.5)
    for width, title in zip(col_widths, headers):
        pdf.cell(width, 7, title, border=1, fill=True, align="C")
    pdf.ln()

    pdf.set_font("Helvetica", "", 8.5)
    if not fees:
        pdf.set_text_color(100, 116, 139)
        pdf.cell(
            sum(col_widths),
            7,
            "No fee records found.",
            border=1,
            align="C",
            new_x=XPos.LMARGIN,
            new_y=YPos.NEXT,
        )
    else:
        for row in fees:
            outstanding = max(0.0, float(row["fee_amount"]) - float(row["paid_amount"]))
            pdf.set_text_color(15, 23, 42)
            pdf.cell(col_widths[0], 7, _safe_text(row["fee_month"]), border=1)
            pdf.cell(col_widths[1], 7, _safe_text(row.get("due_date") or "-"), border=1, align="C")
            pdf.cell(col_widths[2], 7, f"PKR {row['fee_amount']:,.0f}", border=1, align="R")
            pdf.cell(col_widths[3], 7, f"PKR {row['paid_amount']:,.0f}", border=1, align="R")
            pdf.cell(col_widths[4], 7, f"PKR {outstanding:,.0f}", border=1, align="R")
            status_val = str(row["payment_status"])
            if status_val == "Paid":
                pdf.set_text_color(22, 163, 74)
            elif status_val == "Pending":
                pdf.set_text_color(217, 119, 6)
            else:
                pdf.set_text_color(220, 38, 38)
            pdf.cell(col_widths[5], 7, _safe_text(status_val), border=1, align="C")
            pdf.ln()

    pdf.ln(5)

    # Section 4: Recent Attendance Log
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(
        0,
        7,
        "4. Attendance Log (Most Recent Entries)",
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )

    att_widths = [60, 62, 60]
    pdf.set_fill_color(15, 23, 42)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 8.5)
    for width, title in zip(att_widths, ["Attendance Date", "Recorded Status", "Remarks"]):
        pdf.cell(width, 7, title, border=1, fill=True, align="C")
    pdf.ln()

    pdf.set_font("Helvetica", "", 8.5)
    if not att_records:
        pdf.set_text_color(100, 116, 139)
        pdf.cell(
            sum(att_widths),
            7,
            "No attendance entries recorded yet.",
            border=1,
            align="C",
            new_x=XPos.LMARGIN,
            new_y=YPos.NEXT,
        )
    else:
        for att in att_records[:12]:
            status_str = str(att["status"])
            pdf.set_text_color(15, 23, 42)
            pdf.cell(att_widths[0], 6.5, _safe_text(att["attendance_date"]), border=1, align="C")
            if status_str == "Present":
                pdf.set_text_color(22, 163, 74)
                remark = "Attended classes"
            else:
                pdf.set_text_color(220, 38, 38)
                remark = "Absent on recorded date"
            pdf.cell(att_widths[1], 6.5, _safe_text(status_str), border=1, align="C")
            pdf.set_text_color(71, 85, 105)
            pdf.cell(att_widths[2], 6.5, remark, border=1, align="L")
            pdf.ln()

    raw_bytes = bytes(pdf.output())
    safe_roll = "".join(c for c in str(student["roll_number"]) if c.isalnum() or c == "-")
    filename = f"Al-Noor_Report_{safe_roll}.pdf"
    return raw_bytes, filename
