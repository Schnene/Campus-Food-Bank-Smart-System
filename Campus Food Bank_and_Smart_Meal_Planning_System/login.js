function showRegister() {
  document.getElementById("loginBox").classList.add("d-none");
  document.getElementById("registerBox").classList.remove("d-none");
}

function showLogin() {
  document.getElementById("registerBox").classList.add("d-none");
  document.getElementById("loginBox").classList.remove("d-none");
}

function message(id, text, type) {
  const alert = document.createElement("div");
  alert.className = "alert alert-" + type + " py-2 mb-0";
  alert.textContent = text;
  document.getElementById(id).replaceChildren(alert);
}

async function submitAuthForm(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  return { response: response, result: result };
}

document.getElementById("registerForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const form = this;
  const username = document.getElementById("regUsername").value.trim();
  const studentId = document.getElementById("regStudentId").value.trim();
  const email = document.getElementById("regEmail").value.trim();
  const password = document.getElementById("regPass").value;
  const confirmPassword = document.getElementById("regConfirmPass").value;

  if (!username) {
    message("regMsg", "Please enter a username.", "danger");
    return;
  }
  if (!studentId) {
    message("regMsg", "Please enter your student ID.", "danger");
    return;
  }
  if (!document.getElementById("regEmail").validity.valid) {
    message("regMsg", "Enter a valid university email address.", "danger");
    return;
  }
  if (password.length < 6) {
    message("regMsg", "Password must be at least 6 characters.", "danger");
    return;
  }
  if (!confirmPassword) {
    message("regMsg", "Please confirm your password.", "danger");
    return;
  }
  if (password !== confirmPassword) {
    message("regMsg", "Passwords do not match.", "danger");
    return;
  }

  submitAuthForm("/api/auth/register", {
    username: username,
    student_id: studentId,
    email: email,
    password: password,
    confirm_password: confirmPassword
  }).then(function ({ response, result }) {
    if (!response.ok) {
      message("regMsg", result.error || "Registration failed. Please try again.", "danger");
      return;
    }
    form.reset();
    showLogin();
    message("loginMsg", result.message, "success");
  }).catch(function () {
    message("regMsg", "Could not connect to the server. Please try again.", "danger");
  });
});

document.getElementById("loginForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const username = document.getElementById("loginUsername").value.trim();
  const password = document.getElementById("loginPass").value;

  if (!username) {
    message("loginMsg", "Please enter your username.", "danger");
    return;
  }
  if (!password) {
    message("loginMsg", "Please enter your password.", "danger");
    return;
  }

  submitAuthForm("/api/auth/login", { username: username, password: password })
    .then(function ({ response, result }) {
      if (!response.ok) {
        message("loginMsg", result.error || "Login failed. Please try again.", "danger");
        return;
      }
      window.location.href = "student.html";
    })
    .catch(function () {
      message("loginMsg", "Could not connect to the server. Please try again.", "danger");
    });
});

document.querySelectorAll("[data-toggle-password]").forEach(function (button) {
  button.addEventListener("click", function () {
    let input = document.getElementById(button.dataset.togglePassword);
    let isVisible = input.type === "text";
    input.type = isVisible ? "password" : "text";
    button.textContent = isVisible ? "Show" : "Hide";
    button.setAttribute("aria-label", isVisible ? "Show password" : "Hide password");
    button.setAttribute("aria-pressed", String(!isVisible));
  });
});
