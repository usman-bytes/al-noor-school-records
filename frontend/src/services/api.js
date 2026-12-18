/**
 * HTTP API client communicating with the Python Flask backend.
 */

const API_BASE =
  (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_API_BASE_URL) ||
  "/api";

export class ApiClientError extends Error {
  constructor(message, { status = 0, offline = false } = {}) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.offline = offline;
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  let response;
  try {
    response = await fetch(url, {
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
    const message =
      payload?.error || `Request failed (${response.status}). Please try again.`;
    throw new ApiClientError(message, {
      status: response.status,
      offline: Boolean(isOffline)
    });
  }

  return payload;
}

export const api = {
  getHealth: () => request("/health"),
  getSummary: () => request("/summary"),
  getStudents: ({ search = "", className = "" } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (className && className !== "All") params.set("class_name", className);
    const qs = params.toString();
    return request(`/students${qs ? `?${qs}` : ""}`);
  },
  getStudentByRoll: (rollNumber) =>
    request(`/students/${encodeURIComponent(rollNumber)}`),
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
  getFees: ({ className = "", feeMonth = "", status = "", search = "" } = {}) => {
    const params = new URLSearchParams();
    if (className && className !== "All") params.set("class_name", className);
    if (feeMonth && feeMonth !== "All") params.set("fee_month", feeMonth);
    if (status && status !== "All") params.set("status", status);
    if (search) params.set("search", search);
    const qs = params.toString();
    return request(`/fees${qs ? `?${qs}` : ""}`);
  },
  updateFeePayment: (feeId, paidAmount) =>
    request(`/fees/${encodeURIComponent(feeId)}`, {
      method: "PATCH",
      body: JSON.stringify({ paid_amount: paidAmount })
    })
};
