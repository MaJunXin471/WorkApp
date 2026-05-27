// ═══════════════════════════════════════════
//  星空背景
// ═══════════════════════════════════════════
(function initStarfield() {
  const canvas = document.getElementById('starfield');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let stars = [];
  let width, height;

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    initStars();
  }

  function initStars() {
    const count = Math.floor((width * height) / 3000);
    stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.2 + 0.3,
        alpha: Math.random(),
        speed: Math.random() * 0.008 + 0.003,
        twinkleSpeed: Math.random() * 0.02 + 0.005,
        twinkleDir: Math.random() > 0.5 ? 1 : -1
      });
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    // 绘制星星
    for (const s of stars) {
      s.alpha += s.twinkleSpeed * s.twinkleDir;
      if (s.alpha >= 1 || s.alpha <= 0.2) s.twinkleDir *= -1;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${s.alpha})`;
      ctx.fill();
    }
    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  resize();
  draw();
})();

// ── 工具函数 ──
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function formatSize(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (bytes >= 1024 && i < units.length - 1) { bytes /= 1024; i++; }
  return `${bytes.toFixed(1)} ${units[i]}`;
}

function getFileIcon(name) {
  const ext = name.split('.').pop().toLowerCase();
  const map = {
    pdf: '📄', doc: '📝', docx: '📝', xls: '📊', xlsx: '📊',
    ppt: '📽️', pptx: '📽️', txt: '📃', md: '📃', json: '⚙️',
    js: '⚙️', py: '🐍', html: '🌐', css: '🎨', zip: '📦',
    rar: '📦', '7z': '📦', tar: '📦', gz: '📦', mp4: '🎬',
    mov: '🎬', avi: '🎬', mp3: '🎵', wav: '🎵', jpg: '🖼️',
    jpeg: '🖼️', png: '🖼️', gif: '🖼️', svg: '🖼️', exe: '💿',
    dmg: '💿', apk: '📱', ipa: '📱'
  };
  return map[ext] || '📎';
}

function getUsername() {
  return localStorage.getItem('share_username') || '';
}
function setUsername(name) {
  localStorage.setItem('share_username', name.trim());
}

// ── Toast 通知 ──
function showToast(message, type) {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }, 3000);
}

// ── Tab 切换 ──
$$('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    $$('.tab-btn').forEach(b => b.classList.remove('active'));
    $$('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    $(`#${tab}-tab`).classList.add('active');

    if (tab === 'download') loadFileList();
    if (tab === 'history') loadHistory();
  });
});

// ═══════════════════════════════════════════
//  上传弹窗
// ═══════════════════════════════════════════
const uploadModal = $('#uploadModal');
const usernameInput = $('#usernameInput');
let pendingFiles = null;

function showUploadModal(files) {
  pendingFiles = files;
  usernameInput.value = getUsername();
  uploadModal.classList.add('show');
  usernameInput.focus();
  usernameInput.select();
}

function hideUploadModal() {
  uploadModal.classList.remove('show');
  pendingFiles = null;
}

$('#modalCancel').addEventListener('click', hideUploadModal);

uploadModal.addEventListener('click', (e) => {
  if (e.target === uploadModal) hideUploadModal();
});

usernameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('#modalConfirm').click();
  if (e.key === 'Escape') hideUploadModal();
});

$('#modalConfirm').addEventListener('click', () => {
  const name = usernameInput.value.trim();
  if (!name) {
    usernameInput.style.borderColor = 'var(--danger)';
    setTimeout(() => { usernameInput.style.borderColor = ''; }, 800);
    return;
  }
  setUsername(name);
  const files = pendingFiles;
  hideUploadModal();
  if (files) {
    doUpload(files, name);
  }
});

// ═══════════════════════════════════════════
//  上传功能
// ═══════════════════════════════════════════
const dropZone = $('#dropZone');
const fileInput = $('#fileInput');

['dragenter', 'dragover', 'dragleave', 'drop'].forEach(e => {
  dropZone.addEventListener(e, (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
  });
});

['dragenter', 'dragover'].forEach(e => {
  dropZone.addEventListener(e, () => dropZone.classList.add('dragover'));
});

['dragleave', 'drop'].forEach(e => {
  dropZone.addEventListener(e, () => dropZone.classList.remove('dragover'));
});

dropZone.addEventListener('drop', (e) => {
  const files = e.dataTransfer.files;
  if (files.length) showUploadModal(Array.from(files));
});

fileInput.addEventListener('change', (e) => {
  if (e.target.files.length) {
    showUploadModal(Array.from(e.target.files));
  }
  e.target.value = '';
});

function doUpload(files, username) {
  const container = $('#uploadResults');
  const items = [];

  Array.from(files).forEach((file, idx) => {
    const el = document.createElement('div');
    el.className = 'upload-item';
    el.innerHTML = `
      <div class="upload-icon">${getFileIcon(file.name)}</div>
      <div class="upload-info">
        <div class="upload-name">${file.name}</div>
        <div class="upload-meta">${formatSize(file.size)} · 上传人：${username}</div>
        <div class="upload-progress"><div class="upload-progress-bar" id="pb-${idx}"></div></div>
      </div>
      <div class="upload-status status-uploading" id="st-${idx}">上传中...</div>
    `;
    container.prepend(el);
    items.push({ file, pb: $(`#pb-${idx}`), st: $(`#st-${idx}`), el });
  });

  const formData = new FormData();
  formData.append('username', username);
  Array.from(files).forEach(f => formData.append('files', f));

  const xhr = new XMLHttpRequest();

  xhr.upload.addEventListener('progress', (e) => {
    if (!e.lengthComputable) return;
    const pct = Math.round((e.loaded / e.total) * 100);
    items.forEach(it => { it.pb.style.width = pct + '%'; });
  });

  xhr.addEventListener('load', () => {
    try {
      const data = JSON.parse(xhr.responseText);
      if (data.success) {
        items.forEach(it => {
          it.pb.style.width = '100%';
          it.st.className = 'upload-status status-success';
          it.st.textContent = '✓ 上传成功';
        });
        showToast(`上传成功：${files.map(f => f.name).join(', ')}`, 'success');
      } else {
        items.forEach(it => {
          it.st.className = 'upload-status status-error';
          it.st.textContent = '✗ ' + (data.error || '失败');
        });
        showToast('文件上传失败：' + (data.error || '未知错误'), 'error');
      }
    } catch {
      items.forEach(it => {
        it.st.className = 'upload-status status-error';
        it.st.textContent = '✗ 失败';
      });
      showToast('文件上传失败：服务器响应异常', 'error');
    }
  });

  xhr.addEventListener('error', () => {
    items.forEach(it => {
      it.st.className = 'upload-status status-error';
      it.st.textContent = '✗ 网络错误';
    });
    showToast('文件上传失败：网络连接异常', 'error');
  });

  xhr.open('POST', '/api/upload');
  xhr.send(formData);
}

// ═══════════════════════════════════════════
//  下载功能
// ═══════════════════════════════════════════
let fileData = [];

function loadFileList() {
  fetch('/api/files')
    .then(r => r.json())
    .then(data => {
      fileData = data.files || [];
      renderFileList();
    })
    .catch(() => {
      $('#fileList').innerHTML = `<tr class="empty-row"><td colspan="4"><div class="empty">加载失败，请检查网络</div></td></tr>`;
    });
}

function renderFileList() {
  const tbody = $('#fileList');
  if (!fileData.length) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="4"><div class="empty">暂无共享文件，请将文件放入「共享文件」文件夹</div></td></tr>`;
    updateDownloadBtn();
    return;
  }

  tbody.innerHTML = fileData.map((f, i) => `
    <tr data-index="${i}">
      <td class="col-check"><input type="checkbox" class="file-check" data-index="${i}"></td>
      <td>
        <div class="file-name">
          <span class="file-name-icon">${getFileIcon(f.name)}</span>
          <span class="file-name-text" title="${f.name}">${f.name}</span>
        </div>
      </td>
      <td class="file-size">${f.size_str}</td>
      <td class="file-time">${f.mtime}</td>
    </tr>
  `).join('');

  tbody.querySelectorAll('tr[data-index]').forEach(tr => {
    tr.addEventListener('click', (e) => {
      if (e.target.tagName === 'INPUT') return;
      const cb = tr.querySelector('.file-check');
      cb.checked = !cb.checked;
      updateSelectAllState();
      updateDownloadBtn();
    });
  });

  tbody.querySelectorAll('.file-check').forEach(cb => {
    cb.addEventListener('change', () => {
      updateSelectAllState();
      updateDownloadBtn();
    });
  });

  $('#selectAll').checked = false;
  updateDownloadBtn();
}

function updateSelectAllState() {
  const checks = $$('.file-check');
  if (!checks.length) { $('#selectAll').checked = false; return; }
  const all = Array.from(checks).every(c => c.checked);
  $('#selectAll').checked = all;
}

function updateDownloadBtn() {
  const checked = $$('.file-check:checked');
  const count = checked.length;
  $('#selectedCount').textContent = count;
  $('#downloadBtn').disabled = count === 0;
}

$('#selectAll').addEventListener('change', (e) => {
  const checked = e.target.checked;
  $$('.file-check').forEach(cb => cb.checked = checked);
  updateDownloadBtn();
});

$('#refreshBtn').addEventListener('click', loadFileList);

$('#downloadBtn').addEventListener('click', () => {
  const checked = $$('.file-check:checked');
  if (!checked.length) return;

  const filenames = Array.from(checked).map(cb => fileData[cb.dataset.index].name);
  const username = getUsername() || '匿名';

  fetch('/api/download', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ files: filenames, username })
  })
  .then(r => {
    if (!r.ok) throw new Error('下载失败');
    // 直接用已知文件名，不依赖后端 Content-Disposition 解析
    const fname = filenames.length > 1
      ? `downloads_${new Date().toISOString().slice(0,10).replace(/-/g,'')}_${String(new Date().getHours()).padStart(2,'0')}${String(new Date().getMinutes()).padStart(2,'0')}.zip`
      : filenames[0];
    return r.blob().then(blob => ({ blob, fname }));
  })
  .then(({ blob, fname }) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  })
  .catch(err => {
    alert('下载失败: ' + err.message);
  });
});

// ═══════════════════════════════════════════
//  历史记录
// ═══════════════════════════════════════════
let historyData = [];

function loadHistory() {
  fetch('/api/history')
    .then(r => r.json())
    .then(data => {
      historyData = data.items || [];
      filterAndRenderHistory();
    })
    .catch(() => {
      $('#historyList').innerHTML = '<div class="empty">加载失败</div>';
    });
}

function filterAndRenderHistory() {
  const keyword = ($('#historySearch').value || '').trim().toLowerCase();
  let items = historyData;
  if (keyword) {
    items = items.filter(item => (item.username || '').toLowerCase().includes(keyword));
  }
  $('#historyInfo').textContent = keyword
    ? `共找到 ${items.length} 条记录（搜索: ${keyword}）`
    : `共 ${items.length} 条记录`;
  renderHistory(items);
}

function renderHistory(items) {
  const container = $('#historyList');
  if (!items.length) {
    container.innerHTML = '<div class="empty">暂无历史记录</div>';
    return;
  }

  container.innerHTML = items.map(item => {
    const isUpload = item.action === 'upload';
    return `
      <div class="history-item">
        <div class="history-icon">${isUpload ? '🚀' : '☄️'}</div>
        <div class="history-info">
          <div class="history-filename" title="${item.filename}">${item.filename}</div>
          <div class="history-meta">${item.timestamp} · ${item.username} · ${item.ip}</div>
        </div>
        <div class="history-size">${item.size_str}</div>
      </div>
    `;
  }).join('');
}

$('#clearHistoryBtn').addEventListener('click', () => {
  if (!confirm('确定要清空所有历史记录吗？')) return;
  fetch('/api/history', { method: 'DELETE' })
    .then(() => loadHistory())
    .catch(() => alert('清空失败'));
});

// 历史记录搜索（防抖）
let searchTimer = null;
$('#historySearch').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(filterAndRenderHistory, 150);
});

// ═══════════════════════════════════════════
//  初始化
// ═══════════════════════════════════════════
loadFileList();
