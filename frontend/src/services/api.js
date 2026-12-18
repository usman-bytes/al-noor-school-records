/**
 * HTTP API client communicating with the Python Flask backend.
 */

const API_BASE =
  (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_API_BASE_URL) ||
  "/api";

export class ApiClientError extends Error {
  constructor(message, { status = 0, offline = false, authRequired = false } = {}) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.offline = offline;
    this.authRequired = authRequired;
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  let response;
  try {
    response = await fetch(url, {
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      },
      ...options
    });
  } catch (_networkErr) {
    throw new ApiClientError(
      "Unable to reach the Al-Noor Records server. Please check your connection or start the Python backend.",
      { status: 0, offline: true }
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch (_parseErr) {
    payload = null;
  }

  if (!response.ok || (payload && payload.ok === false)) {
    const isOffline = response.status === 503 && payload?.offline;
    const isAuthRequired = response.status === 401 || Boolean(payload?.auth_required);
    const message =
      payload?.error || `Request failed (${response.status}). Please try again.`;
    throw new ApiClientError(message, {
      status: response.status,
      offline: Boolean(isOffline),
      authRequired: isAuthRequired
    });
  }

  return payload;
}

export const api = {
  getHealth: () => request("/health"),
  getStaffSession: () => request("/auth/me"),
  loginStaff: ({ username, password }) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password })
    }),
  logoutStaff: () =>
    request("/auth/logout", {
      method: "POST"
    }),
  getSummary: () => request("/summary"),
  getStudents: ({ search = "", className = "" } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (className && className !== "All") params.set("class_name", className);
    const qs = params.toString();
    return request(`/students${qs ? `?${qs}` : ""}`);
  },
  createStudent: (payload) =>
    request("/students", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  getStudentByRoll: (rollNumber) =>
    request(`/students/${encodeURIComponent(rollNumber)}`),
  getStudentReportPdfUrl: (rollNumber) =>
    `${API_BASE}/students/${encodeURIComponent(rollNumber)}/report-pdf`,
  getParentFeeStatus: (rollNumber) =>
    request(`/parent/fee-status?roll_number=${encodeURIComponent(rollNumber)}`),
  getAttendance: ({ className = "", date = "", search = "" } = {}) => {
    const params = new URLSearchParams();
    if (className && className !== "All") params.set("class_name", className);
    if (date) params.set("date", date);
    if (search) params.set("search", search);
    const qs = params.toString();
    return request(`/attendance${qs ? `?${qs}` : ""}`);
  },
  recordAttendance: ({ roll_number, attendance_date, status }) =>
    request("/attendance", {
      method: "POST",
      body: JSON.stringify({ roll_number, attendance_date, status })
    }),
  updateAttendance: (attendanceId, { attendance_date, status }) =>
    request(`/attendance/${encodeURIComponent(attendanceId)}`, {
      method: "PUT",
      body: JSON.stringify({ attendance_date, status })
    }),
  deleteAttendance: (attendanceId) =>
    request(`/attendance/${encodeURIComponent(attendanceId)}`, {
      method: "DELETE"
    }),
  getFees: ({ className = "", feeMonth = "", status = "", search = "" } = {}) => {
    const params = new URLSearchParams();
    if (className && className !== "All") params.set("class_name", className);
    if (feeMonth && feeMonth !== "All") params.set("fee_month", feeMonth);
    if (status && status !== "All") params.set("status", status);
    if (search) params.set("search", search);
    const qs = params.toString();
    return request(`/fees${qs ? `?${qs}` : ""}`);
  },
  createFee: ({ roll_number, fee_month, fee_amount, paid_amount, due_date }) =>
    request("/fees", {
      method: "POST",
      body: JSON.stringify({ roll_number, fee_month, fee_amount, paid_amount, due_date })
    }),
  updateFeePayment: (feeId, paidAmount) =>
    request(`/fees/${encodeURIComponent(feeId)}`, {
      method: "PATCH",
      body: JSON.stringify({ paid_amount: paidAmount })
    }),
  updateFeeFull: (feeId, { fee_month, fee_amount, paid_amount, due_date }) =>
    request(`/fees/${encodeURIComponent(feeId)}`, {
      method: "PUT",
      body: JSON.stringify({ fee_month, fee_amount, paid_amount, due_date })
    }),
  deleteFee: (feeId) =>
    request(`/fees/${encodeURIComponent(feeId)}`, {
      method: "DELETE"
    }),
  getCustomFields: () => request("/settings/custom-fields"),
  createCustomField: ({ field_label, field_type, is_required }) =>
    request("/settings/custom-fields", {
      method: "POST",
      body: JSON.stringify({ field_label, field_type, is_required })
    }),
  deleteCustomField: (fieldId) =>
    request(`/settings/custom-fields/${encodeURIComponent(fieldId)}`, {
      method: "DELETE"
    }),
  changeStaffPassword: ({ current_password, new_password, confirm_password }) =>
    request("/settings/password", {
      method: "POST",
      body: JSON.stringify({ current_password, new_password, confirm_password })
    })
};
