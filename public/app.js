const form = document.getElementById("preferences-form");
const statusText = document.getElementById("status-text");
const testLoginButton = document.getElementById("test-login");

const netIdInput = document.getElementById("netId");
const passwordInput = document.getElementById("password");
const preferredDayInput = document.getElementById("preferredDay");
const startTimeInput = document.getElementById("startTime");
const durationInput = document.getElementById("duration");
const podPreferenceInput = document.getElementById("podPreference");

const setStatus = (message, state = "") => {
  statusText.textContent = message;
  statusText.className = state;
};

const loadPreferences = async (netId) => {
  const response = await fetch(`/api/preferences?netId=${encodeURIComponent(netId)}`);
  if (!response.ok) {
    return;
  }

  const data = await response.json();
  const { preference } = data;
  preferredDayInput.value = preference.preferredDay;
  startTimeInput.value = preference.startTime;
  durationInput.value = String(preference.duration);
  podPreferenceInput.value = preference.podPreference;
};

const loadLogs = async (netId) => {
  const response = await fetch(`/api/logs?netId=${encodeURIComponent(netId)}`);
  if (!response.ok) {
    return;
  }

  const data = await response.json();
  const latest = data.logs[0];
  if (!latest) {
    setStatus("No booking attempts yet.");
    return;
  }

  setStatus(`${latest.status.toUpperCase()}: ${latest.message}`, latest.status);
};

netIdInput.addEventListener("blur", async () => {
  if (!netIdInput.value) {
    return;
  }
  await loadPreferences(netIdInput.value.trim().toLowerCase());
  await loadLogs(netIdInput.value.trim().toLowerCase());
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  setStatus("Saving preferences...");

  const payload = {
    netId: netIdInput.value.trim().toLowerCase(),
    password: passwordInput.value,
    preferredDay: preferredDayInput.value,
    startTime: startTimeInput.value,
    duration: Number(durationInput.value),
    podPreference: podPreferenceInput.value.trim() || "any available"
  };

  try {
    const response = await fetch("/api/preferences", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Failed to save preferences.");
    }

    setStatus("Preferences saved. Your weekly booking schedule is active.", "success");
    await loadLogs(payload.netId);
  } catch (error) {
    setStatus(error.message, "failed");
  }
});

testLoginButton.addEventListener("click", async () => {
  const netId = netIdInput.value.trim().toLowerCase();
  if (!netId) {
    setStatus("Enter your NetID before running test login.", "failed");
    return;
  }

  setStatus("Running headed Playwright login test. Complete Duo push if prompted...");
  try {
    const response = await fetch("/api/test-login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ netId })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Test login failed.");
    }

    setStatus(`${data.status.toUpperCase()}: ${data.message}`, data.status);
  } catch (error) {
    setStatus(error.message, "failed");
  }
});
