/* =========================================================
   dashboard_project.js – Main controller for Project 3
   Author: Dante Agyei · INFO 350 · Project 3

   Connects the buttons, search box and form on the page to the
   API functions (api.js) and the drawing helpers (ui.js).
   ========================================================= */

/* ---------- Settings ---------- */
const PREVIEW_COUNT = 6;                  // cards shown before "View All"
const FAVORITES_KEY = "p3_favorites";     // localStorage keys
const SAVED_POSTS_KEY = "p3_saved_posts";

/* ---------- App state ----------
   One object holds everything the page needs. render() can rebuild
   the view from it at any time. */
const state = {
  type: "users",                                   // "users" or "posts"
  data: { users: [], posts: [] },                  // fetched data
  loaded: { users: false, posts: false },          // has each list been fetched?
  authors: new Map(),                              // userId → user (for post author names)
  isLoading: false,
  showAll: false,                                  // false = preview, true = "View All"
  search: "",
  favoritesOnly: false,
  lastUpdated: null,
  favorites: loadFavorites(),                      // { users: [ids], posts: [ids] }
  savedPosts: loadFromStorage(SAVED_POSTS_KEY, []) // posts saved through the form
};

/* ---------- Page elements ---------- */
const els = {
  results: document.getElementById("results"),
  status: document.getElementById("status"),
  resultCount: document.getElementById("result-count"),
  lastUpdated: document.getElementById("last-updated"),
  tabs: document.querySelectorAll(".seg-btn"),
  viewAllBtn: document.getElementById("view-all-btn"),
  reloadBtn: document.getElementById("reload-btn"),
  clearBtn: document.getElementById("clear-btn"),
  errorBtn: document.getElementById("error-btn"),
  searchInput: document.getElementById("search-input"),
  favoritesOnly: document.getElementById("favorites-only"),
  favCount: document.getElementById("fav-count"),
  statUsers: document.getElementById("stat-users"),
  statPosts: document.getElementById("stat-posts"),
  statFavorites: document.getElementById("stat-favorites"),
  statSaved: document.getElementById("stat-saved"),
  form: document.getElementById("post-form"),
  titleInput: document.getElementById("post-title"),
  bodyInput: document.getElementById("post-body"),
  formMessage: document.getElementById("form-message"),
  saveBtn: document.getElementById("save-btn"),
  savedList: document.getElementById("saved-list")
};

/* =========================================================
   localStorage helpers
   Wrapped in try/catch because storage can be blocked
   (private browsing, strict settings) or hold bad data.
   ========================================================= */
function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    console.warn(`Could not read "${key}" from localStorage:`, error);
    return fallback;
  }
}

function saveToStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`Could not save "${key}" to localStorage:`, error);
  }
}

/** Makes sure stored favorites have the right shape before using them. */
function loadFavorites() {
  const stored = loadFromStorage(FAVORITES_KEY, null);
  return {
    users: Array.isArray(stored?.users) ? stored.users : [],
    posts: Array.isArray(stored?.posts) ? stored.posts : []
  };
}

/* =========================================================
   Fetching data
   ========================================================= */

/**
 * Loads users or posts from the API and shows them.
 * @param {"users"|"posts"} type
 * @param {boolean} forceRefresh  true = ignore the cached copy (Reload)
 */
async function loadData(type, forceRefresh = false) {
  // Already have it? Just draw it again – no need to call the API.
  if (state.loaded[type] && !forceRefresh) {
    render();
    return;
  }

  setBusy(true);
  hideStatus(els.status);
  els.resultCount.textContent = "";
  showLoading(els.results, `Loading ${type} data…`);

  try {
    if (type === "users") {
      const users = await fetchUsers();
      state.data.users = Array.isArray(users) ? users : [];
      rememberAuthors(state.data.users);
    } else {
      // Posts only include a userId, so fetch users at the same time
      // (if we don't have them yet) to show each author's name.
      const needAuthors = state.authors.size === 0;
      const [posts, users] = await Promise.all([
        fetchPosts(),
        // Author names are a "nice to have" – if this fails, posts still show
        needAuthors ? fetchUsers().catch(() => []) : Promise.resolve([])
      ]);
      state.data.posts = Array.isArray(posts) ? posts : [];
      rememberAuthors(users);
    }

    state.loaded[type] = true;
    state.lastUpdated = new Date();
    setBusy(false);
    render();
    showStatus(els.status, `Loaded ${state.data[type].length} ${type} from the API.`, "success", 4000);
  } catch (error) {
    console.error(`Failed to load ${type}:`, error);
    state.loaded[type] = false;
    state.data[type] = [];
    setBusy(false);
    render();                                           // refresh buttons and stats
    showError(els.results, getFriendlyError(error), () => loadData(type, true));
  }
}

/** Saves users in a Map so post cards can look up the author by id. */
function rememberAuthors(users) {
  if (!Array.isArray(users)) return;
  users.forEach(user => state.authors.set(user.id, user));
}

function getAuthor(userId) {
  return state.authors.get(userId) || null;
}

/** Turns a technical error into a message a user can understand. */
function getFriendlyError(error) {
  if (error.name === "AbortError") {
    return "The request took too long and was stopped. Check your connection and try again.";
  }
  if (error instanceof TypeError) {
    // fetch() throws a TypeError when it can't reach the server at all
    return "Couldn't reach the server. Check your internet connection and try again.";
  }
  return `The server returned an error (${error.message}). Please try again.`;
}

/** "Test Error" button: requests a URL that doesn't exist to show the error state. */
async function simulateError() {
  setBusy(true);
  hideStatus(els.status);
  els.resultCount.textContent = "";
  showLoading(els.results, "Requesting a broken endpoint…");

  try {
    await getData("/this-endpoint-does-not-exist");
    setBusy(false);
    render(); // (won't happen with JSONPlaceholder – it answers 404)
  } catch (error) {
    console.error("Test error (expected):", error);
    setBusy(false);
    updateToolbar();
    showError(els.results, getFriendlyError(error), () => loadData(state.type, true));
  }
}

/* =========================================================
   Drawing the Fetched Data section
   ========================================================= */

function render() {
  updateToolbar();
  updateStats();

  const type = state.type;

  // Nothing fetched (first load failed, or the user pressed Clear)
  if (!state.loaded[type]) {
    els.resultCount.textContent = "";
    showEmptyState(els.results, `No ${type} loaded. Press ↻ Reload to fetch them from the API.`);
    return;
  }

  const allItems = state.data[type];
  const matches = filterItems(allItems);
  const isFiltering = state.search !== "" || state.favoritesOnly;

  // Preview shows the first few; View All (or an active search/filter) shows every match
  const visible = state.showAll || isFiltering ? matches : matches.slice(0, PREVIEW_COUNT);

  if (visible.length === 0) {
    els.resultCount.textContent = "";
    showEmptyState(els.results, "No results found");
    return;
  }

  renderCards(els.results, visible, type, state.favorites[type], getAuthor);
  els.resultCount.textContent = isFiltering
    ? `${matches.length} of ${allItems.length} ${type} match`
    : `Showing ${visible.length} of ${allItems.length} ${type}`;
}

/** Applies the search box and "Favorites only" filter. */
function filterItems(items) {
  const term = state.search.toLowerCase();
  const favoriteIds = state.favorites[state.type];

  return items.filter(item => {
    if (state.favoritesOnly && !favoriteIds.includes(item.id)) return false;
    if (term === "") return true;
    return getSearchText(item).includes(term);
  });
}

/** The text each item can be searched by (missing fields become ""). */
function getSearchText(item) {
  if (state.type === "users") {
    return [item.name, item.username, item.email, item.company?.name, item.address?.city]
      .join(" ").toLowerCase();
  }
  const author = getAuthor(item.userId);
  return [item.title, item.body, author?.name].join(" ").toLowerCase();
}

/** Keeps buttons, tab highlight, counts and labels in sync with the state. */
function updateToolbar() {
  const type = state.type;
  const total = state.data[type].length;
  const isFiltering = state.search !== "" || state.favoritesOnly;

  els.tabs.forEach(tab => {
    const active = tab.dataset.type === type;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });

  els.viewAllBtn.textContent = state.showAll ? "Show Less" : `View All${total ? ` (${total})` : ""}`;
  els.viewAllBtn.disabled = state.isLoading || !state.loaded[type] || total <= PREVIEW_COUNT || isFiltering;
  els.clearBtn.disabled = state.isLoading || !state.loaded[type];

  els.favCount.textContent = state.favorites[type].length;
  els.searchInput.placeholder = type === "users"
    ? "Search users by name, email, company or city…"
    : "Search posts by title, text or author…";

  els.lastUpdated.textContent = state.lastUpdated
    ? `Last updated ${state.lastUpdated.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
    : "";
}

/** Updates the four summary tiles at the top of the page. */
function updateStats() {
  els.statUsers.textContent = state.loaded.users ? state.data.users.length : "–";
  els.statPosts.textContent = state.loaded.posts ? state.data.posts.length : "–";
  els.statFavorites.textContent = state.favorites.users.length + state.favorites.posts.length;
  els.statSaved.textContent = state.savedPosts.length;
}

/** Disables controls while a request is running so it can't be sent twice. */
function setBusy(isBusy) {
  state.isLoading = isBusy;
  [els.viewAllBtn, els.reloadBtn, els.clearBtn, els.errorBtn, els.searchInput, els.favoritesOnly, ...els.tabs]
    .forEach(control => { control.disabled = isBusy; });
}

/* =========================================================
   Button / input handlers – Fetched Data
   ========================================================= */

function handleTabClick(event) {
  const newType = event.currentTarget.dataset.type;
  if (newType === state.type) return;

  state.type = newType;
  state.showAll = false;
  state.search = "";
  els.searchInput.value = "";
  hideStatus(els.status);
  loadData(newType);
}

function handleViewAll() {
  state.showAll = !state.showAll;
  render();
}

function handleReload() {
  state.showAll = false;
  loadData(state.type, true);
}

function handleClear() {
  state.data[state.type] = [];
  state.loaded[state.type] = false;
  state.showAll = false;
  render();
  showStatus(els.status, `Cleared the fetched ${state.type}. Press Reload to get them back.`, "info", 4000);
}

function handleSearch(event) {
  state.search = event.target.value.trim();
  render();
}

function handleFavoritesOnly(event) {
  state.favoritesOnly = event.target.checked;
  render();
}

/** Clicks inside the card grid: favorite stars and See Details buttons. */
function handleResultsClick(event) {
  const favButton = event.target.closest(".fav-btn");
  const detailsButton = event.target.closest(".details-btn");

  if (favButton) {
    const card = favButton.closest(".card");
    toggleFavorite(Number(card.dataset.id), card);
  } else if (detailsButton) {
    toggleDetails(detailsButton);
  }
}

/** Adds or removes an item from favorites and remembers the choice. */
function toggleFavorite(id, card) {
  const list = state.favorites[state.type];
  const index = list.indexOf(id);
  const nowFavorite = index === -1;

  if (nowFavorite) list.push(id);
  else list.splice(index, 1);

  saveToStorage(FAVORITES_KEY, state.favorites);

  if (state.favoritesOnly) {
    render(); // the card may need to disappear from the filtered view
  } else {
    updateFavoriteButton(card, nowFavorite);
    updateToolbar();
    updateStats();
  }
}

/* =========================================================
   User Data – mock save to the API
   ========================================================= */

async function handleSavePost(event) {
  event.preventDefault(); // stop the browser from reloading the page

  const title = els.titleInput.value.trim();
  const body = els.bodyInput.value.trim();

  // Validation: show a red message instead of sending an empty post
  els.titleInput.classList.toggle("input-error", title === "");
  els.bodyInput.classList.toggle("input-error", body === "");
  if (title === "" || body === "") {
    setFormMessage(els.formMessage, "Please fill in both the title and the message.", "error");
    (title === "" ? els.titleInput : els.bodyInput).focus();
    return;
  }

  els.saveBtn.disabled = true;
  els.saveBtn.textContent = "Saving…";
  setFormMessage(els.formMessage, "Sending your post to the API…", "loading");

  try {
    const saved = await savePost({ title, body, userId: 1 });

    // The mock API echoes our post back with an id, like a real server would
    const entry = {
      localId: Date.now(),
      apiId: saved?.id,
      title: saved?.title ?? title,
      body: saved?.body ?? body,
      savedAt: new Date().toISOString()
    };

    state.savedPosts.unshift(entry);
    saveToStorage(SAVED_POSTS_KEY, state.savedPosts);
    renderSavedPosts(els.savedList, state.savedPosts);
    updateStats();

    els.form.reset();
    setFormMessage(els.formMessage, `Saved! The API responded with id #${valueOr(saved?.id, "?")}.`, "success");
  } catch (error) {
    console.error("Failed to save post:", error);
    setFormMessage(els.formMessage, getFriendlyError(error), "error");
  } finally {
    // Runs whether saving worked or not
    els.saveBtn.disabled = false;
    els.saveBtn.textContent = "Save Post";
  }
}

/** Removes a saved post from the list (and from localStorage). */
function handleSavedListClick(event) {
  const deleteButton = event.target.closest(".delete-btn");
  if (!deleteButton) return;

  const localId = Number(deleteButton.closest(".saved-item").dataset.localId);
  state.savedPosts = state.savedPosts.filter(post => post.localId !== localId);
  saveToStorage(SAVED_POSTS_KEY, state.savedPosts);
  renderSavedPosts(els.savedList, state.savedPosts);
  updateStats();
  setFormMessage(els.formMessage, "Post removed.", "");
}

/** Clears the red outline as soon as the user starts typing. */
function clearFieldError(event) {
  event.target.classList.remove("input-error");
}

/* =========================================================
   Start-up
   ========================================================= */

function bindEvents() {
  els.tabs.forEach(tab => tab.addEventListener("click", handleTabClick));
  els.viewAllBtn.addEventListener("click", handleViewAll);
  els.reloadBtn.addEventListener("click", handleReload);
  els.clearBtn.addEventListener("click", handleClear);
  els.errorBtn.addEventListener("click", simulateError);
  els.searchInput.addEventListener("input", handleSearch);
  els.favoritesOnly.addEventListener("change", handleFavoritesOnly);
  els.results.addEventListener("click", handleResultsClick);

  els.form.addEventListener("submit", handleSavePost);
  els.titleInput.addEventListener("input", clearFieldError);
  els.bodyInput.addEventListener("input", clearFieldError);
  els.savedList.addEventListener("click", handleSavedListClick);
}

function init() {
  bindEvents();
  renderSavedPosts(els.savedList, state.savedPosts);
  updateStats();
  loadData("users"); // show users when the page first opens
}

init();
