/* =========================================================
   ui.js – Helpers that build or update what the user sees.
   Author: Dante Agyei · INFO 350 · Project 3

   This file only touches the page (the DOM). It never calls
   the API – that is api.js's job.
   ========================================================= */

/* ---------- Small text helpers ---------- */

/**
 * Returns a fallback when a value is missing, so the page never shows
 * "undefined" or a blank spot (handles missing data from the API).
 */
function valueOr(value, fallback = "Not provided") {
  if (value === undefined || value === null) return fallback;
  if (typeof value === "string" && value.trim() === "") return fallback;
  return value;
}

/** Escapes text before putting it in innerHTML, so API text can't inject HTML. */
function escapeHTML(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Shortens long text for the card preview. */
function truncate(text, maxLength) {
  const str = String(text);
  return str.length <= maxLength ? str : str.slice(0, maxLength).trimEnd() + "…";
}

/** Capitalizes the first letter (the API's post titles are all lowercase). */
function capitalize(text) {
  const str = String(text);
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/** "Mrs. Dennis Schulist" → "DS" (skips titles like Mr./Mrs.). */
function getInitials(name) {
  const initials = String(name)
    .split(/\s+/)
    .filter(word => word && !/^(mr|mrs|ms|miss|dr)\.?$/i.test(word))
    .slice(0, 2)
    .map(word => word[0].toUpperCase())
    .join("");
  return initials || "?";
}

/** Formats a saved date like "Nov 4, 7:52 PM". */
function formatTime(dateValue) {
  const date = new Date(dateValue);
  if (isNaN(date)) return "Unknown time";
  return date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** Gives each user a consistent avatar color based on their id. */
function avatarColor(id) {
  const colors = ["#3b5bdb", "#0b7285", "#2b8a3e", "#c2255c", "#e8590c", "#6741d9", "#1971c2", "#5c940d"];
  return colors[Math.abs(Number(id) || 0) % colors.length];
}

/* ---------- Icons (inline SVG, so no extra files or internet needed) ---------- */

const ICONS = {
  mail: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  phone: '<rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'
};

function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

/* ---------- Status banner (success / info / error colors) ---------- */

let statusTimer = null;
const STATUS_SYMBOLS = { success: "✓", info: "i", error: "!" };

/**
 * Shows a colored message above the cards.
 * @param {HTMLElement} el
 * @param {string} message
 * @param {"success"|"info"|"error"} type
 * @param {number} hideAfterMs  0 = stay until replaced
 */
function showStatus(el, message, type = "info", hideAfterMs = 0) {
  clearTimeout(statusTimer);
  el.className = `status ${type}`;
  el.innerHTML = `<span class="status-symbol" aria-hidden="true">${STATUS_SYMBOLS[type] || ""}</span>
                  <span>${escapeHTML(message)}</span>`;
  if (hideAfterMs > 0) {
    statusTimer = setTimeout(() => hideStatus(el), hideAfterMs);
  }
}

function hideStatus(el) {
  clearTimeout(statusTimer);
  el.className = "status hidden";
  el.innerHTML = "";
}

/* ---------- Loading / empty / error states for the results area ---------- */

function showLoading(container, message = "Loading data…") {
  container.innerHTML = `
    <div class="state-box loading" role="status">
      <div class="spinner" aria-hidden="true"></div>
      <p>${escapeHTML(message)}</p>
    </div>`;
}

function showEmptyState(container, message = "No results found") {
  container.innerHTML = `
    <div class="state-box">
      <p class="state-title">${escapeHTML(message)}</p>
    </div>`;
}

/**
 * Shows a friendly red error box with a "Try Again" button.
 * @param {Function} onRetry  Called when the user clicks "Try Again"
 */
function showError(container, message, onRetry) {
  container.innerHTML = `
    <div class="state-box error" role="alert">
      <p class="state-title">Something went wrong</p>
      <p>${escapeHTML(message)}</p>
      <button class="btn danger retry-btn" type="button">Try Again</button>
    </div>`;
  container.querySelector(".retry-btn").addEventListener("click", onRetry);
}

/* ---------- Cards ---------- */

function favoriteButtonHTML(isFavorite) {
  return `<button class="fav-btn ${isFavorite ? "active" : ""}" type="button"
            aria-pressed="${isFavorite}"
            aria-label="${isFavorite ? "Remove from favorites" : "Add to favorites"}"
            data-tooltip="${isFavorite ? "Remove from favorites" : "Add to favorites"}">${isFavorite ? "★" : "☆"}</button>`;
}

function detailsButtonHTML() {
  return `<button class="btn small details-btn" type="button" aria-expanded="false"
            data-tooltip="Show more information">See Details ▾</button>`;
}

/** Builds one user card. Missing fields fall back to "Not provided". */
function createUserCard(user, isFavorite) {
  const card = document.createElement("article");
  card.className = "card" + (isFavorite ? " is-favorite" : "");
  card.dataset.id = user.id;

  const name = valueOr(user.name, "Unnamed user");

  // Build the address only from the parts that exist
  const address = user.address
    ? [user.address.street, user.address.suite, user.address.city, user.address.zipcode].filter(Boolean).join(", ")
    : "";

  // Only make the website a link if there is one
  let websiteHTML = "Not provided";
  if (user.website) {
    const url = /^https?:\/\//i.test(user.website) ? user.website : `https://${user.website}`;
    websiteHTML = `<a href="${escapeHTML(url)}" target="_blank" rel="noopener">${escapeHTML(user.website)}</a>`;
  }

  card.innerHTML = `
    <div class="card-top">
      <div class="avatar" style="background:${avatarColor(user.id)}" aria-hidden="true">${escapeHTML(getInitials(name))}</div>
      <div class="card-heading">
        <h3>${escapeHTML(name)}</h3>
        <p class="muted">@${escapeHTML(valueOr(user.username, "unknown"))}</p>
      </div>
      ${favoriteButtonHTML(isFavorite)}
    </div>
    <p class="card-line">${icon("mail")}<span>${escapeHTML(valueOr(user.email))}</span></p>
    <p class="card-line">${icon("briefcase")}<span>${escapeHTML(valueOr(user.company?.name))}</span></p>
    ${detailsButtonHTML()}
    <div class="details" hidden>
      <p class="card-line">${icon("phone")}<span>${escapeHTML(valueOr(user.phone))}</span></p>
      <p class="card-line">${icon("globe")}<span>${websiteHTML}</span></p>
      <p class="card-line">${icon("pin")}<span>${escapeHTML(valueOr(address))}</span></p>
      <p class="card-line">${icon("message")}<span><em>${escapeHTML(valueOr(user.company?.catchPhrase, "No catchphrase"))}</em></span></p>
    </div>`;

  return card;
}

/** Builds one post card. `author` may be null if the user list didn't load. */
function createPostCard(post, author, isFavorite) {
  const card = document.createElement("article");
  card.className = "card" + (isFavorite ? " is-favorite" : "");
  card.dataset.id = post.id;

  const title = capitalize(valueOr(post.title, "Untitled post"));
  const body = valueOr(post.body, "This post has no content.");
  const authorName = author ? valueOr(author.name, "Unknown author") : `User #${valueOr(post.userId, "?")}`;

  card.innerHTML = `
    <div class="card-top">
      <div class="card-heading">
        <span class="pill">Post #${escapeHTML(valueOr(post.id, "?"))}</span>
        <h3 class="post-title">${escapeHTML(title)}</h3>
      </div>
      ${favoriteButtonHTML(isFavorite)}
    </div>
    <p class="card-line">${icon("user")}<span>${escapeHTML(authorName)}</span></p>
    <p class="preview">${escapeHTML(truncate(body, 90))}</p>
    ${detailsButtonHTML()}
    <div class="details" hidden>
      <p class="full-body">${escapeHTML(body)}</p>
      <p class="card-line">${icon("mail")}<span>${escapeHTML(author ? valueOr(author.email) : "Not provided")}</span></p>
    </div>`;

  return card;
}

/**
 * Draws a list of cards into the container.
 * @param {HTMLElement} container
 * @param {Array} items
 * @param {"users"|"posts"} type
 * @param {number[]} favoriteIds
 * @param {Function} getAuthor  Looks up a user by id (for post cards)
 */
function renderCards(container, items, type, favoriteIds, getAuthor) {
  container.innerHTML = "";
  const fragment = document.createDocumentFragment();

  items.forEach((item, index) => {
    const isFavorite = favoriteIds.includes(item.id);
    const card = type === "users"
      ? createUserCard(item, isFavorite)
      : createPostCard(item, getAuthor(item.userId), isFavorite);

    // Small stagger so the cards fade in one after another
    card.style.animationDelay = `${Math.min(index, 12) * 30}ms`;
    fragment.appendChild(card);
  });

  container.appendChild(fragment);
}

/** Updates a single card's star without redrawing the whole list. */
function updateFavoriteButton(card, isFavorite) {
  const btn = card.querySelector(".fav-btn");
  card.classList.toggle("is-favorite", isFavorite);
  btn.classList.toggle("active", isFavorite);
  btn.textContent = isFavorite ? "★" : "☆";
  btn.setAttribute("aria-pressed", String(isFavorite));
  btn.setAttribute("aria-label", isFavorite ? "Remove from favorites" : "Add to favorites");
  btn.dataset.tooltip = isFavorite ? "Remove from favorites" : "Add to favorites";
}

/** Expands or collapses the details area under a card. */
function toggleDetails(button) {
  const card = button.closest(".card");
  const details = card.querySelector(".details");
  const opening = details.hidden;

  details.hidden = !opening;
  card.classList.toggle("expanded", opening);
  button.setAttribute("aria-expanded", String(opening));
  button.textContent = opening ? "Hide Details ▴" : "See Details ▾";
  button.dataset.tooltip = opening ? "Hide the extra information" : "Show more information";
}

/* ---------- User Data: saved posts list ---------- */

function renderSavedPosts(listEl, posts) {
  listEl.innerHTML = "";

  if (posts.length === 0) {
    listEl.innerHTML = `<li class="saved-empty">No saved posts yet. Posts you save will show up here.</li>`;
    return;
  }

  posts.forEach(post => {
    const li = document.createElement("li");
    li.className = "saved-item";
    li.dataset.localId = post.localId;
    li.innerHTML = `
      <div class="saved-head">
        <strong>${escapeHTML(valueOr(post.title, "Untitled"))}</strong>
        <button class="icon-btn delete-btn" type="button" aria-label="Delete this post"
                data-tooltip="Remove from this list">&#10005;</button>
      </div>
      <p>${escapeHTML(valueOr(post.body, ""))}</p>
      <p class="muted small">API response id #${escapeHTML(valueOr(post.apiId, "?"))} · ${escapeHTML(formatTime(post.savedAt))}</p>`;
    listEl.appendChild(li);
  });
}

/** Colored message under the form: "success", "error" or "loading". */
function setFormMessage(el, message, type) {
  el.textContent = message;
  el.className = `form-message ${type || ""}`;
}
