/* script.js — shared by index.html, notice.html and admin.html. */

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// 1. MOBILE MENU
const navToggle = document.getElementById("nav-toggle");
const mainNav = document.getElementById("main-nav");

if (navToggle && mainNav) {
  navToggle.addEventListener("click", () => {
    const isOpen = mainNav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });
  mainNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      mainNav.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });
}

// 2. THEME (Dynamic text, images, schedule)
async function applySiteTheme() {
  try {
    const { data, error } = await supabaseClient.from("site_settings").select("*").eq("id", 1).single();
    if (error || !data) return;

    if (typeof window.applyThemeColors === "function") {
      window.applyThemeColors(data.primary_color, data.secondary_color);
      window.cacheThemeColors(data.primary_color, data.secondary_color);
    }

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el && text) el.textContent = text;
    };

    // School Name & Logo
    if (data.school_name) {
      document.querySelectorAll(".brand-name").forEach((el) => el.textContent = data.school_name + (el.dataset.suffix || ""));
      setText("dyn-footer-name", data.school_name);
      document.title = data.school_name;
    }
    if (data.logo_url) {
      document.querySelectorAll("#site-logo").forEach((img) => {
        img.style.display = "";
        img.src = data.logo_url;
      });
    }

    // Hero
    if (data.hero_title) setText("dyn-hero-title", data.hero_title);
    if (data.hero_subtitle) setText("dyn-hero-subtitle", data.hero_subtitle);
    const hero = document.querySelector(".hero");
    if (hero && data.hero_image_url) {
      hero.style.backgroundImage = `url("${data.hero_image_url}")`;
      hero.classList.add("has-image");
    }

    // About
    if (data.about_who_we_are) setText("dyn-about-who", data.about_who_we_are);
    if (data.about_mission) setText("dyn-about-mission", data.about_mission);
    if (data.about_vision) setText("dyn-about-vision", data.about_vision);

    // Headmaster
    if (data.headmaster_message) setText("dyn-headmaster-message", data.headmaster_message);
    if (data.headmaster_name) setText("dyn-headmaster-name", data.headmaster_name);
    if (data.headmaster_image_url) {
      const img = document.getElementById("dyn-headmaster-img");
      if (img) { img.src = data.headmaster_image_url; img.style.display = "block"; }
    }

    // Schedule
    if (data.schedule_data && data.schedule_data.length > 0) {
      const tbody = document.getElementById("dyn-schedule-body");
      if (tbody) {
        tbody.innerHTML = data.schedule_data.map(row => `
          <tr>
            <td>${escapeHtml(row.activity)}</td>
            <td>${escapeHtml(row.start)}</td>
            <td>${escapeHtml(row.end)}</td>
          </tr>
        `).join("");
      }
    }

    // Contact & Map
    if (data.address) {
      setText("dyn-address", data.address);
      setText("dyn-footer-address", data.address);
      setText("dyn-quick-location", data.address);
    }
    if (data.phone_number) {
      setText("dyn-footer-phone", "Phone: " + data.phone_number);
      setText("dyn-quick-phone", data.phone_number);
      const phoneLink = document.getElementById("dyn-footer-phone-link");
      if (phoneLink) phoneLink.href = `tel:${data.phone_number.replace(/\s+/g, '')}`;
    }
    if (data.school_name) setText("dyn-quick-name", data.school_name);
    
    if (data.map_embed_url) {
      const iframe = document.getElementById("dyn-map");
      if (iframe) iframe.src = data.map_embed_url;
    }

    // Socials
    if (data.tiktok_url) {
      const tiktok = document.getElementById("dyn-tiktok-link");
      if (tiktok) { tiktok.href = data.tiktok_url; tiktok.style.display = "inline-flex"; }
    }

  } catch (err) {
    console.warn("Theme load failed.", err);
  }
}

// 3. HOME GALLERY
async function loadHomeGallery() {
  const grid = document.getElementById("gallery-grid");
  if (!grid) return;

  const { data, error } = await supabaseClient.from("gallery").select("*").order("created_at", { ascending: false });
  if (error) {
    grid.innerHTML = '<p class="empty-state">Photos could not be loaded right now.</p>';
    return;
  }
  if (!data || data.length === 0) {
    grid.innerHTML = '<p class="empty-state">No photos yet. Check back soon.</p>';
    return;
  }

  grid.innerHTML = data.map((img) => `
    <button class="gallery-item" type="button" data-src="${escapeHtml(img.image_url)}" aria-label="View photo larger">
      <img src="${escapeHtml(img.image_url)}" alt="School photo" loading="lazy">
    </button>
  `).join("");
}

function setupLightbox() {
  const grid = document.getElementById("gallery-grid");
  const box = document.getElementById("lightbox");
  const boxImg = document.getElementById("lightbox-img");
  const closeBtn = document.getElementById("lightbox-close");
  if (!grid || !box) return;

  const close = () => { box.hidden = true; boxImg.src = ""; };

  grid.addEventListener("click", (e) => {
    const item = e.target.closest(".gallery-item");
    if (!item) return;
    boxImg.src = item.dataset.src;
    box.hidden = false;
  });
  closeBtn.addEventListener("click", close);
  box.addEventListener("click", (e) => { if (e.target === box) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
}

// 4. NOTIFICATION BADGE
async function updateNoticeBadge() {
  const badge = document.getElementById("notice-badge");
  if (!badge) return;
  try {
    const { data, error } = await supabaseClient.from("notices").select("created_at").order("created_at", { ascending: false }).limit(1);
    if (error || !data || data.length === 0) { badge.hidden = true; return; }
    const latest = new Date(data[0].created_at).getTime();
    const seen = Number(localStorage.getItem("noticeLastSeen") || 0);
    badge.hidden = latest <= seen;
  } catch (err) {}
}

// 5. CONTACT FORM
function setupContactForm() {
  const form = document.getElementById("contact-form");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("contact-submit-btn");
    const ok = document.getElementById("contact-success");
    const fail = document.getElementById("contact-error");
    btn.textContent = "Sending...";
    btn.disabled = true;
    ok.hidden = true;
    fail.hidden = true;

    try {
      const res = await fetch(form.action, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) });
      const result = await res.json();
      if (result.success) { ok.hidden = false; form.reset(); } 
      else { fail.textContent = result.message || "Something went wrong."; fail.hidden = false; }
    } catch (err) {
      fail.textContent = "Something went wrong."; fail.hidden = false;
    } finally {
      btn.textContent = "Send Message";
      btn.disabled = false;
    }
  });
}

// 6. RUN
document.addEventListener("DOMContentLoaded", () => {
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  applySiteTheme();
  loadHomeGallery();
  setupLightbox();
  setupContactForm();
  updateNoticeBadge();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) updateNoticeBadge(); });
  setInterval(updateNoticeBadge, 60000);
});

// 7. PWA
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch((err) => console.warn("SW failed", err));
  });
}