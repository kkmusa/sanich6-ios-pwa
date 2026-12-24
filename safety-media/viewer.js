// Loaded only in the main edition. The build supplies paths for the approved photos.
const safetyImages = /*PHOTO_INDEX*/ {};
function attachSafetyMedia() {
  const article = document.querySelector('.safety-page article');
  if (!article) return;
  const record = safetyRecords.find(r => state.route === 'safety-' + r.id);
  const files = safetyImages[record.id] || [];
  const controls = document.createElement('div');
  controls.className = 'safety-images';
  const launch = (content, label) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.append(content);
    button.onclick = () => showSafetyMedia(content, record.title);
    return button;
  };
  article.querySelector("h1").after(controls);
  files.forEach((file,i) => {
    const image = new Image();
    image.alt = record.title + ' · ' + (i+1);
    image.src = file;
    const button = launch(image, record.number && !i ? 'Увеличить системный урок' : 'Увеличить фото ' + (i+1));
    image.onerror = () => button.remove();
    if (record.number && !i) {
      button.className = 'lesson-original';
      button.textContent = 'Открыть оригинал';
      button.removeAttribute('aria-label');
      article.append(button);
    } else controls.append(button);
  });
}

function showSafetyMedia(source, title) {
  const modal = document.createElement('dialog');
  modal.className = 'safety-view safety-page';
  modal.setAttribute('aria-label', title);
  modal.innerHTML = '<header><b></b><button aria-label="Закрыть">×</button></header><div class="media-scroll"><div></div></div><footer><button aria-label="Уменьшить">−</button><button aria-label="Сбросить масштаб">100%</button><button aria-label="Увеличить">+</button></footer>';
  modal.querySelector('b').textContent = title;
  const viewport = modal.querySelector('.media-scroll');
  const frame = viewport.firstElementChild;
  frame.append(source.cloneNode(true));
  const [close,minus,reset,plus] = modal.querySelectorAll('button');
  let scale = 1;
  function zoom(value) {
    const x = (viewport.scrollLeft + viewport.clientWidth/2) / viewport.scrollWidth;
    const y = (viewport.scrollTop + viewport.clientHeight/2) / viewport.scrollHeight;
    scale = Math.min(6, Math.max(1,value));
    frame.style.width = frame.style.height = scale*100 + '%';
    if (source.tagName === "FIGURE") frame.firstElementChild.style.fontSize = (16*scale) + "px";
    reset.textContent = scale*100 + '%';
    minus.disabled = scale === 1;
    plus.disabled = scale === 6;
    viewport.scrollLeft = viewport.scrollWidth*x - viewport.clientWidth/2;
    viewport.scrollTop = viewport.scrollHeight*y - viewport.clientHeight/2;
  }
  minus.onclick = () => zoom(scale - 0.5);
  plus.onclick = () => zoom(scale + 0.5);
  reset.onclick = () => zoom(1);
  frame.onclick = () => zoom(scale === 1 ? 2 : 1);
  close.onclick = () => modal.close();
  modal.onclose = () => modal.remove();
  document.querySelector('.safety-page article').append(modal);
  modal.showModal();
  zoom(1);
}
