(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const loader = $('#loader');
  const navbar = $('#navbar');
  const navToggle = $('#navToggle');
  const navLinks = $('.nav-links');
  const timeline = $('#timeline');
  const galleryGrid = $('#galleryGrid');
  const addStepBtn = $('#addStepBtn');
  const stepModal = $('#stepModal');
  const closeStepModal = $('#closeStepModal');
  const cancelStep = $('#cancelStep');
  const stepForm = $('#stepForm');
  const addLinkBtn = $('#addLinkBtn');
  const fileUploadZone = $('#fileUploadZone');
  const stepImages = $('#stepImages');
  const imagePreviewList = $('#imagePreviewList');
  const viewerModal = $('#viewer3dModal');
  const closeViewer = $('#closeViewer');
  const viewerCanvas = $('#viewer3dCanvas');
  const additionalLinks = $('#additionalLinks');
  const statSteps = $('#statSteps');
  const statPhotos = $('#statPhotos');
  const statDays = $('#statDays');

  let stepsData = [];
  let pendingFiles = [];
  let keepImageIds = [];
  let viewer3d = null;

  // ── Init ────────────────────────────────────────────────

  const aboutImageUpload = $('#aboutImageUpload');
  const aboutImageInput = $('#aboutImageInput');
  const aboutImagePreview = $('#aboutImagePreview');
  const aboutPlaceholder = $('#aboutPlaceholder');
  const aboutImgOverlay = $('#aboutImgOverlay');

  window.addEventListener('load', async () => {
    setTimeout(() => loader.classList.add('hidden'), 800);
    await loadSteps();
    await loadSettings();
    initAboutImageUpload();
    initScrollAnimations();
    initParticles();
  });

  async function loadSettings() {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      if (data.about_image) {
        aboutImagePreview.src = data.about_image;
        aboutImagePreview.style.display = 'block';
        aboutPlaceholder.style.display = 'none';
      }
    } catch (_) { /* ignore */ }
  }

  function initAboutImageUpload() {
    aboutImageUpload.addEventListener('click', () => aboutImageInput.click());
    aboutImageInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file || !file.type.startsWith('image/')) return;

      const formData = new FormData();
      formData.append('image', file);

      aboutImageUpload.style.opacity = '0.6';
      try {
        const res = await fetch('/api/settings/about-image', { method: 'POST', body: formData });
        const data = await res.json();
        if (data.about_image) {
          aboutImagePreview.src = data.about_image;
          aboutImagePreview.style.display = 'block';
          aboutPlaceholder.style.display = 'none';
        }
      } catch (_) {
        alert('Error uploading image. Please try again.');
      } finally {
        aboutImageUpload.style.opacity = '1';
      }
    });
  }

  async function loadSteps() {
    try {
      const res = await fetch('/api/steps');
      stepsData = await res.json();
    } catch (_) {
      stepsData = [];
    }
    renderTimeline();
    renderGallery();
    updateStats();
  }

  // ── Nav ─────────────────────────────────────────────────

  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 50);
  });

  navToggle.addEventListener('click', () => {
    navLinks.classList.toggle('active');
    navToggle.classList.toggle('active');
  });

  document.addEventListener('click', (e) => {
    if (!navbar.contains(e.target)) {
      navLinks.classList.remove('active');
      navToggle.classList.remove('active');
    }
  });

  $$('.nav-links a').forEach(link => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('active');
      navToggle.classList.remove('active');
    });
  });

  // ── Stats ───────────────────────────────────────────────

  function updateStats() {
    const steps = stepsData.length;
    let photos = 0;
    stepsData.forEach(s => { photos += (s.images || []).length; });

    let days = 0;
    const dates = stepsData
      .filter(s => s.date)
      .map(s => new Date(s.date).getTime())
      .filter(d => !isNaN(d));
    if (dates.length >= 2) {
      days = Math.ceil((Math.max(...dates) - Math.min(...dates)) / (1000 * 60 * 60 * 24));
    } else if (dates.length === 1) {
      days = Math.ceil((Date.now() - Math.min(...dates)) / (1000 * 60 * 60 * 24));
    }

    animateCounter(statSteps, steps);
    animateCounter(statPhotos, photos);
    animateCounter(statDays, days);
  }

  function animateCounter(el, target) {
    let current = 0;
    const step = Math.max(1, Math.ceil(target / 40));
    const interval = setInterval(() => {
      current += step;
      if (current >= target) { current = target; clearInterval(interval); }
      el.textContent = current;
    }, 30);
  }

  // ── Render Timeline ─────────────────────────────────────

  function renderTimeline() {
    if (stepsData.length === 0) {
      timeline.innerHTML = `
        <div class="empty-timeline">
          <i class="fas fa-road"></i>
          <h3>No Build Steps Yet</h3>
          <p>Click "Add New Step" to start documenting your camper build journey.</p>
        </div>`;
      return;
    }

    timeline.innerHTML = stepsData.map((step) => {
      const dateStr = step.date
        ? new Date(step.date + 'T00:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
        : '';
      const images = step.images || [];
      const links = step.links || [];
      const videoUrl = step.video_url || '';

      let imageHtml = '';
      if (images.length === 1) {
        const src = images[0].url;
        imageHtml = `
          <div class="step-card-images">
            <img src="${src}" alt="${esc(step.title)}" onclick="window.appOpen3D('${src}')">
            <span class="view3d-badge"><i class="fas fa-cube"></i> 3D View</span>
          </div>`;
      } else if (images.length > 1) {
        imageHtml = `
          <div class="step-card-images image-carousel" data-index="0">
            <div class="image-carousel-inner">
              ${images.map(img => `<img src="${img.url}" alt="${esc(step.title)}" onclick="window.appOpen3D('${img.url}')">`).join('')}
            </div>
            <button class="carousel-nav prev" onclick="window.appCarousel(this,-1)"><i class="fas fa-chevron-left"></i></button>
            <button class="carousel-nav next" onclick="window.appCarousel(this,1)"><i class="fas fa-chevron-right"></i></button>
            <span class="view3d-badge"><i class="fas fa-cube"></i> 3D View</span>
          </div>`;
      }

      let videoHtml = '';
      if (videoUrl) {
        const embed = getEmbedUrl(videoUrl);
        videoHtml = embed
          ? `<div class="video-embed"><iframe src="${embed}" allowfullscreen></iframe></div>`
          : `<div class="step-card-links" style="margin-top:.5rem"><a href="${videoUrl}" target="_blank"><i class="fas fa-external-link-alt"></i> Watch Video</a></div>`;
      }

      let linksHtml = '';
      if (links.length > 0) {
        linksHtml = `<div class="step-card-links">
          ${links.map(l => `<a href="${l.url}" target="_blank"><i class="fas fa-link"></i> ${esc(l.label || 'Link')}</a>`).join('')}
        </div>`;
      }

      return `
        <div class="timeline-step" data-id="${step.id}">
          <div class="step-card">
            ${imageHtml}
            <div class="step-card-body">
              ${dateStr ? `<div class="step-card-date">${dateStr}</div>` : ''}
              <h3 class="step-card-title">${esc(step.title)}</h3>
              ${step.description ? `<p class="step-card-desc">${esc(step.description)}</p>` : ''}
              ${videoHtml}
              ${linksHtml}
              <div class="step-card-actions">
                <button class="btn btn-sm" onclick="window.appEditStep('${step.id}')"><i class="fas fa-edit"></i> Edit</button>
                <button class="btn btn-sm btn-danger" onclick="window.appDeleteStep('${step.id}')"><i class="fas fa-trash"></i> Delete</button>
              </div>
            </div>
          </div>
        </div>`;
    }).join('');

    observeTimeline();
  }

  function observeTimeline() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) entry.target.classList.add('visible');
      });
    }, { threshold: 0.15 });
    $$('.timeline-step').forEach(el => observer.observe(el));
  }

  // ── Render Gallery ──────────────────────────────────────

  function renderGallery() {
    const allImages = [];
    stepsData.forEach(step => {
      (step.images || []).forEach(img => {
        allImages.push({ src: img.url, stepTitle: step.title });
      });
    });

    if (allImages.length === 0) {
      galleryGrid.innerHTML = `
        <div class="gallery-empty">
          <i class="fas fa-images"></i>
          <p>No images yet. Add photos to your build steps to see them here in the interactive 3D gallery.</p>
        </div>`;
      return;
    }

    galleryGrid.innerHTML = allImages.map(img => `
      <div class="gallery-item" onclick="window.appOpen3D('${img.src}')">
        <img src="${img.src}" alt="${esc(img.stepTitle)}" loading="lazy">
        <div class="gallery-item-overlay">
          <span>${esc(img.stepTitle)}</span>
          <small><i class="fas fa-cube"></i> Click for 3D view</small>
        </div>
        <div class="view3d-icon"><i class="fas fa-cube"></i></div>
      </div>
    `).join('');
  }

  // ── Image Carousel ──────────────────────────────────────

  window.appCarousel = function (btn, dir) {
    const carousel = btn.closest('.image-carousel');
    const inner = carousel.querySelector('.image-carousel-inner');
    const imgs = inner.querySelectorAll('img');
    let index = parseInt(carousel.dataset.index) || 0;
    index += dir;
    if (index < 0) index = imgs.length - 1;
    if (index >= imgs.length) index = 0;
    carousel.dataset.index = index;
    inner.style.transform = `translateX(-${index * 100}%)`;
  };

  // ── 3D Image Viewer ────────────────────────────────────

  window.appOpen3D = function (imageSrc) {
    viewerModal.classList.add('active');
    document.body.style.overflow = 'hidden';
    init3DViewer(imageSrc);
  };

  closeViewer.addEventListener('click', close3DViewer);
  viewerModal.querySelector('.modal-overlay').addEventListener('click', close3DViewer);

  function close3DViewer() {
    viewerModal.classList.remove('active');
    document.body.style.overflow = '';
    if (viewer3d) { viewer3d.dispose(); viewer3d = null; }
  }

  function init3DViewer(imageSrc) {
    if (viewer3d) viewer3d.dispose();

    const canvas = viewerCanvas;
    const rect = canvas.parentElement.getBoundingClientRect();
    const width = rect.width - 32;
    const height = rect.height - 60;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x1a1a0e, 1);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    camera.position.set(0, 0, 3);

    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.6);
    dirLight.position.set(2, 3, 4);
    scene.add(dirLight);

    const textureLoader = new THREE.TextureLoader();
    textureLoader.crossOrigin = 'anonymous';

    textureLoader.load(imageSrc, (texture) => {
      const imgAspect = texture.image.width / texture.image.height;
      const boxW = 2, boxH = boxW / imgAspect, boxD = Math.min(boxW, boxH) * 0.3;
      const geometry = new THREE.BoxGeometry(boxW, boxH, boxD);

      const frontMat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.3, metalness: 0.1 });
      const sideMat = new THREE.MeshStandardMaterial({ color: 0x3e7a55, roughness: 0.5, metalness: 0.2 });
      const backMat = new THREE.MeshStandardMaterial({ color: 0x2d2b1e, roughness: 0.6 });
      const materials = [sideMat, sideMat, sideMat, sideMat, frontMat, backMat];

      const mesh = new THREE.Mesh(geometry, materials);
      scene.add(mesh);

      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry),
        new THREE.LineBasicMaterial({ color: 0x52a06e })
      );
      mesh.add(edges);

      let isDragging = false, prevMouse = { x: 0, y: 0 }, vel = { x: 0, y: 0 }, autoRotate = true;

      canvas.addEventListener('mousedown', (e) => { isDragging = true; autoRotate = false; prevMouse = { x: e.clientX, y: e.clientY }; });
      canvas.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        vel.x = (e.clientY - prevMouse.y) * 0.005; vel.y = (e.clientX - prevMouse.x) * 0.005;
        mesh.rotation.x += vel.x; mesh.rotation.y += vel.y;
        prevMouse = { x: e.clientX, y: e.clientY };
      });
      canvas.addEventListener('mouseup', () => { isDragging = false; });
      canvas.addEventListener('mouseleave', () => { isDragging = false; });

      canvas.addEventListener('touchstart', (e) => { isDragging = true; autoRotate = false; prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true });
      canvas.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        vel.x = (e.touches[0].clientY - prevMouse.y) * 0.005; vel.y = (e.touches[0].clientX - prevMouse.x) * 0.005;
        mesh.rotation.x += vel.x; mesh.rotation.y += vel.y;
        prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }, { passive: true });
      canvas.addEventListener('touchend', () => { isDragging = false; });

      canvas.addEventListener('wheel', (e) => { e.preventDefault(); camera.position.z = Math.max(1.5, Math.min(8, camera.position.z + e.deltaY * 0.005)); }, { passive: false });

      function animate() {
        if (!viewerModal.classList.contains('active')) return;
        requestAnimationFrame(animate);
        if (autoRotate) { mesh.rotation.y += 0.008; }
        else if (!isDragging) { vel.x *= 0.95; vel.y *= 0.95; mesh.rotation.x += vel.x; mesh.rotation.y += vel.y; }
        renderer.render(scene, camera);
      }
      animate();
    });

    viewer3d = {
      dispose: () => {
        renderer.dispose();
        scene.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
            else obj.material.dispose();
          }
        });
      }
    };
  }

  // ── Add / Edit Step Modal ──────────────────────────────

  addStepBtn.addEventListener('click', () => openStepModal());
  closeStepModal.addEventListener('click', closeStepForm);
  cancelStep.addEventListener('click', closeStepForm);
  stepModal.querySelector('.modal-overlay').addEventListener('click', closeStepForm);

  function openStepModal(stepId) {
    stepForm.reset();
    imagePreviewList.innerHTML = '';
    pendingFiles = [];
    keepImageIds = [];
    additionalLinks.innerHTML = createLinkRow();
    $('#stepEditId').value = '';
    $('#stepModalTitle').innerHTML = '<i class="fas fa-plus-circle"></i> Add Build Step';

    if (stepId) {
      const step = stepsData.find(s => s.id === stepId);
      if (step) {
        $('#stepEditId').value = step.id;
        $('#stepTitle').value = step.title;
        $('#stepDate').value = step.date || '';
        $('#stepDescription').value = step.description || '';
        $('#stepVideoUrl').value = step.video_url || '';
        $('#stepModalTitle').innerHTML = '<i class="fas fa-edit"></i> Edit Build Step';

        keepImageIds = (step.images || []).map(img => img.id);
        (step.images || []).forEach(img => {
          addServerImagePreview(img.id, img.url);
        });

        additionalLinks.innerHTML = '';
        const links = step.links || [];
        if (links.length === 0) {
          additionalLinks.innerHTML = createLinkRow();
        } else {
          links.forEach(l => { additionalLinks.innerHTML += createLinkRow(l.label, l.url); });
        }
      }
    }

    stepModal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeStepForm() {
    stepModal.classList.remove('active');
    document.body.style.overflow = '';
  }

  window.appEditStep = function (id) { openStepModal(id); };

  window.appDeleteStep = async function (id) {
    if (!confirm('Delete this build step? This cannot be undone.')) return;
    await fetch(`/api/steps/${id}`, { method: 'DELETE' });
    await loadSteps();
  };

  // ── Image Upload Handling ─────────────────────────────

  stepImages.addEventListener('change', handleImageFiles);

  fileUploadZone.addEventListener('dragover', (e) => { e.preventDefault(); fileUploadZone.classList.add('dragover'); });
  fileUploadZone.addEventListener('dragleave', () => { fileUploadZone.classList.remove('dragover'); });
  fileUploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    fileUploadZone.classList.remove('dragover');
    handleImageFiles({ target: { files: e.dataTransfer.files } });
  });

  function handleImageFiles(e) {
    Array.from(e.target.files).forEach(file => {
      if (!file.type.startsWith('image/')) return;
      pendingFiles.push(file);
      const reader = new FileReader();
      reader.onload = (ev) => addLocalImagePreview(ev.target.result, pendingFiles.length - 1);
      reader.readAsDataURL(file);
    });
  }

  function addLocalImagePreview(dataUrl, fileIndex) {
    const div = document.createElement('div');
    div.className = 'image-preview-item';
    div.dataset.fileIndex = fileIndex;
    div.innerHTML = `<img src="${dataUrl}" alt="Preview"><button class="remove-preview" type="button"><i class="fas fa-times"></i></button>`;
    div.querySelector('.remove-preview').addEventListener('click', () => {
      pendingFiles[fileIndex] = null;
      div.remove();
    });
    imagePreviewList.appendChild(div);
  }

  function addServerImagePreview(imgId, imgUrl) {
    const div = document.createElement('div');
    div.className = 'image-preview-item';
    div.dataset.imgId = imgId;
    div.innerHTML = `<img src="${imgUrl}" alt="Preview"><button class="remove-preview" type="button"><i class="fas fa-times"></i></button>`;
    div.querySelector('.remove-preview').addEventListener('click', () => {
      keepImageIds = keepImageIds.filter(id => id !== imgId);
      div.remove();
    });
    imagePreviewList.appendChild(div);
  }

  // ── Additional Links ──────────────────────────────────

  function createLinkRow(label, url) {
    return `<div class="link-row">
      <input type="text" placeholder="Link label" class="link-label-input" value="${label || ''}">
      <input type="url" placeholder="https://..." class="link-url-input" value="${url || ''}">
      <button type="button" class="btn-icon remove-link" onclick="this.closest('.link-row').remove()"><i class="fas fa-trash"></i></button>
    </div>`;
  }

  addLinkBtn.addEventListener('click', () => { additionalLinks.innerHTML += createLinkRow(); });

  // ── Save Step ─────────────────────────────────────────

  stepForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = $('#stepEditId').value;
    const title = $('#stepTitle').value.trim();
    if (!title) return;

    const saveBtn = $('#saveStepBtn');
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';

    const formData = new FormData();
    formData.append('title', title);
    formData.append('date', $('#stepDate').value);
    formData.append('description', $('#stepDescription').value.trim());
    formData.append('video_url', $('#stepVideoUrl').value.trim());

    const links = [];
    additionalLinks.querySelectorAll('.link-row').forEach(row => {
      const label = row.querySelector('.link-label-input').value.trim();
      const url = row.querySelector('.link-url-input').value.trim();
      if (url) links.push({ label: label || 'Link', url });
    });
    formData.append('links', JSON.stringify(links));

    if (editId) {
      formData.append('keep_images', JSON.stringify(keepImageIds));
    }

    pendingFiles.forEach(file => {
      if (file) formData.append('images', file);
    });

    const url = editId ? `/api/steps/${editId}` : '/api/steps';
    const method = editId ? 'PUT' : 'POST';

    try {
      await fetch(url, { method, body: formData });
      closeStepForm();
      await loadSteps();
    } catch (err) {
      alert('Error saving step. Please try again.');
    } finally {
      saveBtn.disabled = false;
      saveBtn.innerHTML = '<i class="fas fa-save"></i> Save Step';
    }
  });

  // ── Helpers ────────────────────────────────────────────

  function getEmbedUrl(url) {
    if (!url) return null;
    const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
    if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
    const vim = url.match(/vimeo\.com\/(\d+)/);
    if (vim) return `https://player.vimeo.com/video/${vim[1]}`;
    return null;
  }

  function esc(str) {
    if (!str) return '';
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  // ── Scroll Animations ──────────────────────────────────

  function initScrollAnimations() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => { if (entry.isIntersecting) entry.target.classList.add('visible'); });
    }, { threshold: 0.1 });
    $$('.fade-in').forEach(el => observer.observe(el));
  }

  // ── Hero Particles ─────────────────────────────────────

  function initParticles() {
    const container = $('#particles');
    if (!container) return;
    for (let i = 0; i < 30; i++) {
      const p = document.createElement('div');
      p.style.cssText = `
        position:absolute;
        width:${Math.random()*4+1}px; height:${Math.random()*4+1}px;
        background:rgba(124,196,148,${Math.random()*0.3+0.05});
        border-radius:50%;
        top:${Math.random()*100}%; left:${Math.random()*100}%;
        animation:float ${Math.random()*8+6}s ease-in-out infinite;
        animation-delay:${Math.random()*5}s;
      `;
      container.appendChild(p);
    }
    const r = () => Math.floor(Math.random() * 60 - 30);
    const s = document.createElement('style');
    s.textContent = `@keyframes float {
      0%,100%{transform:translate(0,0) scale(1);opacity:.3}
      25%{transform:translate(${r()}px,${r()}px) scale(1.2);opacity:.6}
      50%{transform:translate(${r()}px,${r()}px) scale(.8);opacity:.4}
      75%{transform:translate(${r()}px,${r()}px) scale(1.1);opacity:.5}
    }`;
    document.head.appendChild(s);
  }

})();
