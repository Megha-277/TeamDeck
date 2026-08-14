// Replace these with your actual Supabase URL and anon public key from Step 2
const SUPABASE_URL = "https://wqafmpecgirxxzafegjd.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndxYWZtcGVjZ2lyeHh6YWZlZ2pkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1MTg1NjQsImV4cCI6MjEwMjA5NDU2NH0.6mOhURo-wBFq298ABD0AgXLw6O9zelYp6bDktF3_vvA";

// Initialize Supabase Client
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// State variables to track navigation
let currentUser = null;
let currentFolderId = null;
let currentFileId = null;

// DOM Elements
const loginForm = document.getElementById("login-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const userInfo = document.getElementById("user-info");
const userEmailSpan = document.getElementById("user-email");
const logoutBtn = document.getElementById("logout-btn");

const adminControls = document.getElementById("admin-controls");
const newFolderBtn = document.getElementById("new-folder-btn");
const newFileBtn = document.getElementById("new-file-btn");

const foldersView = document.getElementById("folders-view");
const foldersGrid = document.getElementById("folders-grid");

const filesView = document.getElementById("files-view");
const filesList = document.getElementById("files-list");
const currentFolderTitle = document.getElementById("current-folder-title");

const fileDetailView = document.getElementById("file-detail-view");
const fileTitle = document.getElementById("file-title");
const fileAuthor = document.getElementById("file-author");
const fileContent = document.getElementById("file-content");
const editBox = document.getElementById("edit-box");
const editContentInput = document.getElementById("edit-content-input");
const saveFileBtn = document.getElementById("save-file-btn");

const navHome = document.getElementById("nav-home");
const navCurrentFolder = document.getElementById("nav-current-folder");

// --- 2. AUTHENTICATION LOGIC ---

// Check authentication state on page load
async function checkAuth() {
  const { data: { user } } = await supabaseClient.auth.getUser();
  currentUser = user;
  updateAuthUI();
}

function updateAuthUI() {
  if (currentUser) {
    loginForm.classList.add("hidden");
    userInfo.classList.remove("hidden");
    userEmailSpan.textContent = currentUser.email;
    adminControls.classList.remove("hidden");
  } else {
    loginForm.classList.remove("hidden");
    userInfo.classList.add("hidden");
    adminControls.classList.add("hidden");
    editBox.classList.add("hidden");
  }
}

// Login
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = emailInput.value;
  const password = passwordInput.value;

  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });

  if (error) {
    alert("Login failed: " + error.message);
  } else {
    currentUser = data.user;
    emailInput.value = "";
    passwordInput.value = "";
    updateAuthUI();
    alert("Logged in successfully!");
  }
});

// Logout
logoutBtn.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  currentUser = null;
  updateAuthUI();
  alert("Logged out!");
});


// --- 3. FOLDERS LOGIC ---

async function fetchFolders() {
  showView("folders");
  const { data: folders, error } = await supabaseClient.from("folders").select("*").order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching folders:", error);
    return;
  }

  foldersGrid.innerHTML = "";
  if (folders.length === 0) {
    foldersGrid.innerHTML = "<p>No folders created yet.</p>";
    return;
  }

  folders.forEach((folder) => {
    const card = document.createElement("div");
    card.className = "folder-card";
    card.innerHTML = `📁 ${folder.name}`;
    card.onclick = () => openFolder(folder);
    foldersGrid.appendChild(card);
  });
}

// Create New Folder
newFolderBtn.addEventListener("click", async () => {
  const folderName = prompt("Enter folder name (e.g., August 2026 Updates):");
  if (!folderName) return;

  const { error } = await supabaseClient.from("folders").insert([{ name: folderName }]);

  if (error) {
    alert("Error creating folder: " + error.message);
  } else {
    fetchFolders();
  }
});


// --- 4. FILES LOGIC ---

async function openFolder(folder) {
  currentFolderId = folder.id;
  currentFolderTitle.textContent = `Files in: ${folder.name}`;
  navCurrentFolder.textContent = ` > ${folder.name}`;
  showView("files");

  const { data: files, error } = await supabaseClient
    .from("files")
    .select("*")
    .eq("folder_id", folder.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching files:", error);
    return;
  }

  filesList.innerHTML = "";
  if (files.length === 0) {
    filesList.innerHTML = "<p>No files in this folder yet.</p>";
    return;
  }

  files.forEach((file) => {
    const item = document.createElement("div");
    item.className = "file-item";
    item.innerHTML = `
      <span>📄 ${file.title}</span>
      <small>By: ${file.author_name || 'Team'}</small>
    `;
    item.onclick = () => openFile(file);
    filesList.appendChild(item);
  });
}

// Create New File inside current folder
newFileBtn.addEventListener("click", async () => {
  if (!currentFolderId) return;

  const title = prompt("Enter file title (e.g., Aug 14 Update):");
  if (!title) return;

  const author = currentUser ? currentUser.email.split("@")[0] : "Team Member";

  const { error } = await supabaseClient.from("files").insert([
    {
      title: title,
      content: "Write your update here...",
      folder_id: currentFolderId,
      author_name: author
    }
  ]);

  if (error) {
    alert("Error creating file: " + error.message);
  } else {
    // Refresh current folder view
    openFolder({ id: currentFolderId, name: currentFolderTitle.textContent.replace("Files in: ", "") });
  }
});


// --- 5. FILE DETAIL & EDIT LOGIC ---

// --- 5. FILE DETAIL & EDIT LOGIC ---

async function openFile(file) {
  currentFileId = file.id;
  fileTitle.textContent = file.title;
  fileAuthor.textContent = file.author_name || "Unknown";
  fileContent.textContent = file.content || "(Empty file)";
  editContentInput.value = file.content || "";

  showView("file-detail");

  // Check auth directly so the edit box never gets missed
  const { data: { user } } = await supabaseClient.auth.getUser();
  if (user) {
    editBox.classList.remove("hidden");
  } else {
    editBox.classList.add("hidden");
  }
}
// Save File Edits
saveFileBtn.addEventListener("click", async () => {
  if (!currentFileId) return;

  const newContent = editContentInput.value;

  const { error } = await supabaseClient
    .from("files")
    .update({ content: newContent })
    .eq("id", currentFileId);

  if (error) {
    alert("Error saving update: " + error.message);
  } else {
    fileContent.textContent = newContent;
    alert("Saved successfully!");
  }
});


// --- 6. NAVIGATION HELPERS ---

function showView(view) {
  foldersView.classList.add("hidden");
  filesView.classList.add("hidden");
  fileDetailView.classList.add("hidden");
  newFolderBtn.classList.add("hidden");
  newFileBtn.classList.add("hidden");

  if (view === "folders") {
    foldersView.classList.remove("hidden");
    if (currentUser) newFolderBtn.classList.remove("hidden");
    navCurrentFolder.textContent = "";
    currentFolderId = null;
  } else if (view === "files") {
    filesView.classList.remove("hidden");
    if (currentUser) newFileBtn.classList.remove("hidden");
  } else if (view === "file-detail") {
    fileDetailView.classList.remove("hidden");
  }
}

navHome.addEventListener("click", () => fetchFolders());

// Initial run
checkAuth();
fetchFolders();
