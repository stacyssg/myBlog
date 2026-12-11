// Shared API address for both the admin and public pages.
const API_BASE = "http://127.0.0.1:8000/api";

// Load and display all published posts on index.html.
async function loadPostList() {
  const app = document.getElementById("app");
  if (!app) return;

  app.innerHTML = "Loading posts...";

  try {
    const res = await fetch(`${API_BASE}/posts`);
    const posts = await res.json();

    if (!res.ok) {
      throw new Error(posts.detail || "Failed to load posts");
    }

    if (posts.length === 0) {
      app.innerHTML = "<p>No posts published yet.</p>";
      return;
    }

    app.innerHTML = posts.map(post => `
      <article class="post-card">
        <h2 class="post-title" data-slug="${post.slug}">${post.title}</h2>
        <div class="meta">${new Date(post.created_at).toLocaleDateString()}</div>
      </article>
    `).join("");

    app.querySelectorAll(".post-title").forEach(title => {
      title.addEventListener("click", () => loadSinglePost(title.dataset.slug));
    });
  } catch (_) {
    app.innerHTML = `<p style="color:red;">Failed to reach API. Is FastAPI running?</p>`;
  }
}

// Load one post and render its Markdown safely.
async function loadSinglePost(slug) {
  const app = document.getElementById("app");
  if (!app) return;

  app.innerHTML = "Loading article...";

  try {
    const res = await fetch(`${API_BASE}/posts/${encodeURIComponent(slug)}`);
    const post = await res.json();

    if (!res.ok) {
      throw new Error(post.detail || "Failed to load post");
    }

    const safeHtml = DOMPurify.sanitize(marked.parse(post.content_markdown));

    app.innerHTML = `
      <button id="backButton" class="secondary">← Back to all posts</button>
      <article>
        <h1>${post.title}</h1>
        <div class="meta">Published ${new Date(post.created_at).toLocaleDateString()}</div>
        <hr />
        <div>${safeHtml}</div>
      </article>
    `;

    document.getElementById("backButton")?.addEventListener("click", loadPostList);
  } catch (_) {
    app.innerHTML = `<p style="color:red;">Failed to load the post.</p>`;
  }
}

// Publish a new post using the admin API key.

async function publishPost() {
  const titleInput = document.getElementById("title");
  const slugInput = document.getElementById("slug");
  const markdownInput = document.getElementById("markdown");
  const statusSpan = document.getElementById("status");

  const title = titleInput.value.trim();
  const slug = slugInput.value.trim();
  const content_markdown = markdownInput.value.trim();
  const apiKey = document.getElementById("apiKey").value.trim();
  const published = document.getElementById("published")?.checked ?? true;

  if (!title || !slug || !content_markdown || !apiKey) {
    statusSpan.style.color = "red";
    statusSpan.textContent = "Please fill in all fields and your API key.";
    return;
  }

  const editingSlug = document.getElementById("publishButton").dataset.editingSlug;
  const originalSlug = document.getElementById("slug").dataset.originalSlug;

  statusSpan.style.color = "#374151";
  statusSpan.textContent = editingSlug ? "Saving changes..." : "Publishing...";

  try {
    const res = await fetch(editingSlug ? `${API_BASE}/posts/${encodeURIComponent(editingSlug)}` : `${API_BASE}/posts`, {
      method: editingSlug ? "PUT" : "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": apiKey,
      },
      body: JSON.stringify({ title, slug, content_markdown, published }),
    });

    const data = await res.json();

    if (!res.ok) {
      statusSpan.style.color = "red";
      statusSpan.textContent = `Error (${res.status}): ${data.detail || "Failed to publish"}`;
      return;
    }

    statusSpan.style.color = "green";

    if (editingSlug) {
      statusSpan.textContent = "Changes saved!";
      document.getElementById("publishButton").textContent = "Publish Post";
      delete document.getElementById("publishButton").dataset.editingSlug;
      delete slugInput.dataset.originalSlug;
      document.getElementById("published").checked = true;
      titleInput.value = "";
      slugInput.value = "";
      markdownInput.value = "";
      document.getElementById("preview").innerHTML = "<em>Live preview will appear here...</em>";
      loadAdminPosts();
    } else {
      statusSpan.textContent = "Published! Redirecting to blog...";
      setTimeout(() => { window.location.href = "index.html"; }, 1000);
    }
  } catch (_) {
    statusSpan.style.color = "red";
    statusSpan.textContent = "Network error: Is FastAPI running?";
  }
}

// Load published posts and drafts in the admin post manager.
async function loadAdminPosts() {
  const postList = document.getElementById("postList");
  if (!postList) return;

  postList.innerHTML = "Loading posts...";

  try {
    const apiKey = document.getElementById("apiKey")?.value.trim();
    if (!apiKey) {
      postList.innerHTML = "<p>Enter your API key to load drafts and manage posts.</p>";
      return;
    }

    const res = await fetch(`${API_BASE}/admin/posts`, {
      headers: { "X-API-Key": apiKey },
    });
    const posts = await res.json();

    if (!res.ok) {
      throw new Error(posts.detail || "Failed to load posts");
    }

    document.getElementById("totalPostCount").textContent = posts.length;
    document.getElementById("publishedPostCount").textContent = posts.filter(post => post.published).length;
    document.getElementById("draftPostCount").textContent = posts.filter(post => !post.published).length;

    if (posts.length === 0) {
      postList.innerHTML = "<p>No posts yet.</p>";
      return;
    }

    postList.innerHTML = posts.map(post => `
      <article class="managed-post" data-slug="${post.slug}">
        <div>
          <h3>${post.title}</h3>
          <div class="meta">/${post.slug} · <span class="status-badge ${post.published ? "published" : "draft"}">${post.published ? "Published" : "Draft"}</span></div>
        </div>
        <div class="post-actions">
          <button class="secondary edit-post" data-slug="${post.slug}">Edit</button>
          <button class="delete-post" data-slug="${post.slug}">Delete</button>
        </div>
      </article>
    `).join("");

    postList.querySelectorAll(".edit-post").forEach(button => {
      button.addEventListener("click", () => editPost(button.dataset.slug));
    });

    postList.querySelectorAll(".delete-post").forEach(button => {
      button.addEventListener("click", () => deletePost(button.dataset.slug));
    });
  } catch (_) {
    postList.innerHTML = `<p style="color:red;">Failed to reach API. Is FastAPI running?</p>`;
  }
}

// Load a post into the editor for updating.
async function editPost(slug) {
  const apiKeyInput = document.getElementById("apiKey");

  if (!apiKeyInput.value.trim()) {
    const statusSpan = document.getElementById("status");
    statusSpan.style.color = "red";
    statusSpan.textContent = "Enter your API key before editing.";
    apiKeyInput.focus();
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/admin/posts/${encodeURIComponent(slug)}`, {
      headers: { "X-API-Key": apiKeyInput.value.trim() },
    });
    const post = await res.json();

    if (!res.ok) throw new Error(post.detail || "Failed to load post");

    document.getElementById("title").value = post.title;
    document.getElementById("slug").value = post.slug;
    document.getElementById("slug").dataset.originalSlug = post.slug;
    document.getElementById("markdown").value = post.content_markdown;
    document.getElementById("published").checked = post.published;

    const preview = document.getElementById("preview");
    preview.innerHTML = DOMPurify.sanitize(marked.parse(post.content_markdown));

    const publishButton = document.getElementById("publishButton");
    publishButton.textContent = "Save Changes";
    publishButton.dataset.editingSlug = post.slug;

    const statusSpan = document.getElementById("status");
    statusSpan.style.color = "#374151";
    statusSpan.textContent = `Editing "${post.title}"`;

    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (_) {
    document.getElementById("status").textContent = "Failed to load post for editing.";
  }
}

// Delete a post selected by slug using the admin API key.
async function deletePost(slug) {
  const apiKeyInput = document.getElementById("apiKey");
  const statusSpan = document.getElementById("status");

  const apiKey = apiKeyInput.value.trim();

  if (!slug || !apiKey) {
    statusSpan.style.color = "red";
    statusSpan.textContent = "Enter the post slug and your API key.";
    return;
  }

  if (!window.confirm(`Delete the post "${slug}"? This cannot be undone.`)) {
    return;
  }

  statusSpan.style.color = "#374151";
  statusSpan.textContent = "Deleting...";

  try {
    const res = await fetch(`${API_BASE}/posts/${encodeURIComponent(slug)}`, {
      method: "DELETE",
      headers: {
        "X-API-Key": apiKey,
      },
    });

    if (!res.ok) {
      let message = "Failed to delete post";
      try {
        const data = await res.json();
        message = data.detail || message;
      } catch (_) {}

      statusSpan.style.color = "red";
      statusSpan.textContent = `Error (${res.status}): ${message}`;
      return;
    }

    statusSpan.style.color = "green";
    statusSpan.textContent = "Post deleted!";
    loadAdminPosts();
  } catch (_) {
    statusSpan.style.color = "red";
    statusSpan.textContent = "Network error: Is FastAPI running?";
  }
}

// Set up admin controls and attach button/input event listeners.
function initializeAdminPage() {
  const titleInput = document.getElementById("title");
  const slugInput = document.getElementById("slug");
  const markdownInput = document.getElementById("markdown");
  const previewDiv = document.getElementById("preview");
  const publishButton = document.getElementById("publishButton");

  if (!titleInput || !slugInput || !markdownInput || !previewDiv) return;

  titleInput.addEventListener("input", () => {
    slugInput.value = titleInput.value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-");
  });

  markdownInput.addEventListener("input", () => {
    const raw = markdownInput.value;
    previewDiv.innerHTML = raw
      ? DOMPurify.sanitize(marked.parse(raw))
      : "<em>Live preview will appear here...</em>";
  });

  publishButton?.addEventListener("click", publishPost);

  document.getElementById("apiKey")?.addEventListener("change", loadAdminPosts);

  const publishedCheckbox = document.getElementById("published");
  publishedCheckbox?.addEventListener("change", () => {
    publishButton.textContent = publishedCheckbox.checked
      ? (publishButton.dataset.editingSlug ? "Save Changes" : "Publish Post")
      : (publishButton.dataset.editingSlug ? "Save Changes" : "Save Draft");
  });
}

// Initialize whichever page is currently loaded.
function initializePage() {
  initializeAdminPage();

  if (document.getElementById("app")) {
    loadPostList();
  }

  if (document.getElementById("postList")) {
    loadAdminPosts();
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializePage);
} else {
  initializePage();
}