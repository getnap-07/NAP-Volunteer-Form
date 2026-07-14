const GOOGLE_SHEET_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbz64iTLrfxEC8VuBmRLqCHDsPdc00njLyZBQXbBcw05YF8shfeWhoZdloDpBcYg09PA/exec";
const STORAGE_KEY = "napVolunteerApplications";

const form = document.querySelector("#internForm");
const statusEl = document.querySelector("#status");
const downloadBtn = document.querySelector("#downloadCsv");

const fieldLabels = {
  instagram: "Instagram Handle",
  linkedin: "LinkedIn Profile",
  fullName: "Full Name",
  email: "Email",
  phone: "Phone Number",
  whatsapp: "WhatsApp Number",
  cityState: "City/State",
  college: "Current University/College",
  courseYear: "Course & Year",
  otherSocialLinks: "Other social links",
  interestAreas: "Interested area",
  weeklyTime: "Weekly contribution time",
  similarProject: "Similar project experience",
  similarProjectExplanation: "Brief explanation",
  whyJoin: "Why join NAP",
  expectations: "Experience expectations",
  portfolioLink: "Portfolio link",
};

function getApplications() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

function saveApplication(application) {
  const applications = getApplications();
  applications.push(application);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(applications));
}

function setFieldError(field, message) {
  const container = field.closest("label, fieldset");
  const error = container?.querySelector(".error");
  field.classList.toggle("is-invalid", Boolean(message));
  if (error) error.textContent = message;
}

function setGroupError(groupName, message) {
  const group = form.querySelector(`[data-group="${groupName}"]`);
  const error = group?.querySelector(".error");
  if (error) error.textContent = message;
}

function clearErrors() {
  form.querySelectorAll(".error").forEach((error) => {
    error.textContent = "";
  });
  form.querySelectorAll(".is-invalid").forEach((field) => {
    field.classList.remove("is-invalid");
  });
}

function validateForm() {
  clearErrors();
  let isValid = true;
  const fields = Array.from(form.elements).filter((field) => field.name);

  fields.forEach((field) => {
    if (field.type === "radio" || field.type === "checkbox") return;

    if (!field.checkValidity()) {
      const label = fieldLabels[field.name] || "This field";
      const message =
        field.validity.valueMissing ? `${label} is required.` :
        field.validity.typeMismatch ? `Enter a valid ${label.toLowerCase()}.` :
        field.validity.tooShort ? `${label} needs a little more detail.` :
        `${label} is invalid.`;
      setFieldError(field, message);
      isValid = false;
    }
  });

  if (!form.querySelector("input[name='interestAreas']:checked")) {
    setGroupError("interestAreas", "Choose at least one area.");
    isValid = false;
  }

  if (!form.querySelector("input[name='weeklyTime']:checked")) {
    const fieldset = form.querySelector("input[name='weeklyTime']").closest("fieldset");
    fieldset.querySelector(".error").textContent = "Choose your weekly time.";
    isValid = false;
  }

  if (!form.querySelector("input[name='similarProject']:checked")) {
    const fieldset = form.querySelector("input[name='similarProject']").closest("fieldset");
    fieldset.querySelector(".error").textContent = "Choose one option.";
    isValid = false;
  }

  const agreement = form.elements.agreement;
  if (!agreement.checked) {
    document.querySelector(".consent-error").textContent = "Agreement is required to submit.";
    isValid = false;
  }

  return isValid;
}

function formToApplication() {
  const data = new FormData(form);
  const application = Object.fromEntries(data.entries());
  application.interestAreas = data.getAll("interestAreas").join("; ");
  application.submittedAt = new Date().toISOString();
  application.reviewStatus = "New";
  application.score = "";
  application.notes = "";
  return application;
}

async function sendToGoogleSheet(application) {
  if (!GOOGLE_SHEET_WEB_APP_URL) return { skipped: true };

  const response = await fetch(GOOGLE_SHEET_WEB_APP_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(application),
  });

  return response;
}

function toCsv(rows) {
  const headers = [
    "submittedAt",
    ...Object.keys(fieldLabels),
    "reviewStatus",
    "score",
    "notes",
  ];

  const escapeCell = (value) => {
    const text = String(value ?? "");
    return `"${text.replaceAll('"', '""')}"`;
  };

  return [
    headers.join(","),
    ...rows.map((row) => headers.map((header) => escapeCell(row[header])).join(",")),
  ].join("\n");
}

function downloadResponses() {
  const applications = getApplications();
  if (!applications.length) {
    statusEl.textContent = "No saved responses yet.";
    return;
  }

  const blob = new Blob([toCsv(applications)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "nap-volunteer-applications.csv";
  link.click();
  URL.revokeObjectURL(url);
  statusEl.textContent = "CSV downloaded. You can import it into Google Sheets or Excel.";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusEl.textContent = "";

  if (!validateForm()) {
    statusEl.textContent = "Please fix the highlighted fields.";
    return;
  }

  const application = formToApplication();
  saveApplication(application);

  try {
    await sendToGoogleSheet(application);
    form.reset();
    statusEl.innerHTML = document.querySelector("#successTemplate").innerHTML;
  } catch (error) {
    statusEl.textContent =
      "Saved in this browser. Google Sheet sync failed, so download the CSV or check the web app URL.";
  }
});

downloadBtn.addEventListener("click", downloadResponses);

