// Ensure the script runs only once
if (typeof window.priceScoutSelectorActive === 'undefined') {
  window.priceScoutSelectorActive = true;

  // --- STATE ---
  let selectionState = 'name'; // 'name' or 'price'
  let nameSelector = null;
  let priceSelector = null;

  // --- UI ELEMENTS ---
  const banner = document.createElement('div');
  banner.id = 'price-scout-banner';

  const bannerText = document.createElement('span');
  bannerText.id = 'price-scout-banner-text';
  banner.appendChild(bannerText);

  const cancelButton = document.createElement('button');
  cancelButton.id = 'price-scout-cancel-btn';
  cancelButton.textContent = 'لغو'; // Cancel
  banner.appendChild(cancelButton);

  const highlightOverlay = document.createElement('div');
  highlightOverlay.id = 'price-scout-highlight-overlay';

  // --- FUNCTIONS ---

  // Generate a CSS selector for a given element
  function generateSelector(el) {
    if (!(el instanceof Element)) return;
    const path = [];
    while (el.nodeType === Node.ELEMENT_NODE) {
      let selector = el.nodeName.toLowerCase();
      if (el.id) {
        selector = `#${el.id}`;
        path.unshift(selector);
        break; // ID is unique, no need to go further
      } else {
        let sib = el, nth = 1;
        while (sib = sib.previousElementSibling) {
          if (sib.nodeName.toLowerCase() == selector) nth++;
        }
        if (nth != 1) selector += `:nth-of-type(${nth})`;
      }
      path.unshift(selector);
      el = el.parentNode;
    }
    return path.join(' > ');
  }

  // Update the instruction banner's text
  function updateBannerText() {
    if (selectionState === 'name') {
      bannerText.textContent = 'لطفا نام محصول را انتخاب کنید'; // Please select the product name
    } else {
      bannerText.textContent = 'عالی! حالا قیمت محصول را انتخاب کنید'; // Great! Now select the product price
    }
  }

  // Cleanup function to remove all UI and listeners
  function cleanup() {
    document.removeEventListener('mouseover', handleMouseover);
    document.removeEventListener('click', handleClick, true);
    banner.remove();
    highlightOverlay.remove();
    window.priceScoutSelectorActive = undefined; // Allow script to run again
  }

  // --- EVENT HANDLERS ---

  function handleMouseover(e) {
    const target = e.target;
    if (target.id === 'price-scout-banner' || banner.contains(target)) {
        highlightOverlay.style.display = 'none';
        return;
    }
    highlightOverlay.style.display = 'block';
    const rect = target.getBoundingClientRect();
    highlightOverlay.style.top = `${window.scrollY + rect.top}px`;
    highlightOverlay.style.left = `${window.scrollX + rect.left}px`;
    highlightOverlay.style.width = `${rect.width}px`;
    highlightOverlay.style.height = `${rect.height}px`;
  }

  function handleClick(e) {
    // Ignore clicks on the banner
    if (e.target.id === 'price-scout-banner' || banner.contains(e.target)) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const selector = generateSelector(e.target);

    if (selectionState === 'name') {
      nameSelector = selector;
      selectionState = 'price';
      updateBannerText();
    } else {
      priceSelector = selector;

      // Send data to background script
      browser.runtime.sendMessage({
        command: 'selection-complete',
        data: {
          nameSelector: nameSelector,
          priceSelector: priceSelector,
          url: window.location.href,
          name: document.querySelector(nameSelector).innerText,
          price: document.querySelector(priceSelector).innerText,
        }
      }).catch(err => console.error("PriceScout: Error sending message", err));

      cleanup();
    }
  }

  // --- INITIALIZATION ---

  document.body.appendChild(banner);
  document.body.appendChild(highlightOverlay);

  updateBannerText();

  // Add event listeners
  document.addEventListener('mouseover', handleMouseover);
  document.addEventListener('click', handleClick, true); // Use capturing phase
  cancelButton.addEventListener('click', cleanup);
}
