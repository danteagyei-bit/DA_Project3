/* =========================================================
   api.js – Everything that talks to the API lives here.
   Author: Dante Agyei · INFO 350 · Project 3

   Why a separate file? The rest of the app never calls fetch()
   directly. In the next module, when the dashboard connects to
   our own Express.js server, only API_BASE_URL (and maybe the
   endpoint names) should need to change.
   ========================================================= */

// Base address of the API.
// Later (Express): const API_BASE_URL = "http://localhost:3000/api";
const API_BASE_URL = "https://jsonplaceholder.typicode.com";

// Stop waiting if the server takes longer than this (milliseconds).
const REQUEST_TIMEOUT_MS = 8000;

/**
 * Shared helper used by every API call.
 * - Adds a timeout so the page never hangs on "Loading…" forever.
 * - Throws an Error when the server answers with a bad status (404, 500…),
 *   because fetch() itself only rejects on network failures.
 *
 * @param {string} endpoint  Path such as "/users"
 * @param {object} options   Extra fetch options (method, headers, body)
 * @returns {Promise<any>}   The parsed JSON response
 */
async function apiRequest(endpoint, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(API_BASE_URL + endpoint, {
      ...options,
      signal: controller.signal
    });

    if (!response.ok) {
      const statusText = response.statusText ? ` ${response.statusText}` : "";
      throw new Error(`HTTP ${response.status}${statusText}`);
    }

    return await response.json();
  } finally {
    // Always clear the timer, whether the request worked or failed
    clearTimeout(timer);
  }
}

/** GET any endpoint (used by the "Test Error" button with a bad path). */
async function getData(endpoint) {
  return apiRequest(endpoint);
}

/** GET /users – returns an array of 10 sample users. */
async function fetchUsers() {
  return apiRequest("/users");
}

/** GET /posts – returns an array of 100 sample posts. */
async function fetchPosts() {
  return apiRequest("/posts");
}

/**
 * POST /posts – "saves" a new post.
 * JSONPlaceholder is a mock backend: it sends our post back with a
 * fake id (always 101) but does not actually store it.
 *
 * @param {{title: string, body: string, userId: number}} post
 */
async function savePost(post) {
  return apiRequest("/posts", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify(post)
  });
}
