/* =========================================================
   server.js – Express server for the Project 3 dashboard
   Author: Dante Agyei · INFO 350 · Practice 11 & 12

   Serves the dashboard files on Render and (Practice 12)
   returns a greeting that comes from an environment variable.
   ========================================================= */

const express = require("express");
const path = require("path");

const app = express();

// Hosting platforms choose the port and pass it in the PORT
// environment variable. Fall back to 3000 when running locally.
const PORT = process.env.PORT || 3000;

// Practice 12: read the greeting from the GREETING environment variable.
// If it isn't set (for example, when running locally), use a default.
const greeting = process.env.GREETING || "Hello from your deployed app!";

// Only these front-end files are sent to the browser
// (server.js and package.json stay private).
const PUBLIC_FILES = ["index.html", "styles.css", "api.js", "ui.js", "dashboard_project.js"];

// Practice 12: returns the greeting as JSON
app.get("/api/message", (req, res) => {
  res.json({ message: greeting });
});

// Health check: visit /health to confirm the server is running
app.get("/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// Home page
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// CSS and JavaScript files used by index.html
app.get("/:file", (req, res, next) => {
  if (PUBLIC_FILES.includes(req.params.file)) {
    return res.sendFile(path.join(__dirname, req.params.file));
  }
  next(); // anything else falls through to a 404
});

app.listen(PORT, () => {
  console.log(`Dashboard running on port ${PORT}`);
});
