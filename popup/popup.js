// Function to handle localization of the UI
function localizeHtmlPage() {
  // Localize by replacing all instances of `data-i18n`
  document.querySelectorAll('[data-i18n]').forEach(element => {
    const messageKey = element.getAttribute('data-i18n');
    if (messageKey) {
      const message = browser.i18n.getMessage(messageKey);
      if (message) {
        element.textContent = message;
      }
    }
  });
}

// Helper function to parse price strings (duplicated from background script)
function parsePrice(priceStr) {
  if (typeof priceStr !== 'string') return NaN;
  const normalizedStr = priceStr
    .replace(/[\u0660-\u0669]/g, c => c.charCodeAt(0) - 0x0660) // Arabic
    .replace(/[\u06F0-\u06F9]/g, c => c.charCodeAt(0) - 0x06F0); // Persian
  const cleanedStr = normalizedStr.replace(/[^0-9.,]/g, '').replace(',', '.');
  return parseFloat(cleanedStr);
}

// Function to render the list of tracked products
function renderProductList(products = []) {
  const productList = document.getElementById('product-list');

  // Clear existing list
  productList.innerHTML = '';

  if (products.length === 0) {
    const emptyMessageLI = document.createElement('li');
    emptyMessageLI.className = 'empty-list-message';
    emptyMessageLI.textContent = browser.i18n.getMessage('emptyListMessage') || 'No products are being tracked yet.';
    productList.appendChild(emptyMessageLI);
  } else {
    products.forEach(product => {
      const itemLI = document.createElement('li');
      itemLI.className = 'product-item';
      itemLI.setAttribute('data-product-id', product.id);

      const nameSpan = document.createElement('span');
      nameSpan.className = 'product-name';
      nameSpan.textContent = product.name;
      nameSpan.title = product.name;

      const priceSpan = document.createElement('span');
      priceSpan.className = 'product-price';

      const prices = product.trackedItems.map(item => parsePrice(item.lastPrice)).filter(p => !isNaN(p));
      const bestPrice = prices.length > 0 ? Math.min(...prices) : NaN;
      const bestPriceItem = product.trackedItems.find(item => parsePrice(item.lastPrice) === bestPrice);

      priceSpan.textContent = bestPriceItem ? bestPriceItem.lastPrice : 'N/A';

      if (product.trackedItems.length > 1) {
        priceSpan.title = product.trackedItems
          .map(item => `${item.lastPrice} (${new URL(item.url).hostname})`)
          .join('\n');
        priceSpan.classList.add('multi-price'); // For styling
      }


      const controlsDiv = document.createElement('div');
      controlsDiv.className = 'product-controls';

      const addUrlBtn = document.createElement('button');
      addUrlBtn.className = 'add-url-btn';
      addUrlBtn.innerHTML = '+';
      addUrlBtn.title = browser.i18n.getMessage('addUrlButtonTitle') || 'Add another store';
      addUrlBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        browser.runtime.sendMessage({ command: 'add-url-to-product', productId: product.id });
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'delete-btn';
      deleteBtn.innerHTML = '&times;'; // A nicer 'x' symbol
      deleteBtn.title = browser.i18n.getMessage('deleteButtonTitle') || 'Delete this product';
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        browser.runtime.sendMessage({ command: 'delete-product', productId: product.id });
      });

      controlsDiv.appendChild(addUrlBtn);
      controlsDiv.appendChild(deleteBtn);

      itemLI.appendChild(nameSpan);
      itemLI.appendChild(priceSpan);
      itemLI.appendChild(controlsDiv);
      productList.appendChild(itemLI);
    });
  }
}


document.addEventListener('DOMContentLoaded', () => {
  // Localize the popup's static text
  localizeHtmlPage();

  // Load products from storage and render them
  browser.storage.local.get({ products: [] }).then(data => {
    renderProductList(data.products || []);
  });

  const addProductBtn = document.getElementById('add-product-btn');

  if (addProductBtn) {
    addProductBtn.addEventListener('click', () => {
      console.log('Add New Product button clicked. This will trigger the selection process.');
      // In the next step, we'll send a message to the background script
      // to inject the content script into the active tab.
      browser.runtime.sendMessage({ command: 'start-selection' });
    });
  }
});

// We can also listen for storage changes to keep the UI updated
browser.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.products) {
    renderProductList(changes.products.newValue);
  }
});
