// --- STATE ---
let pendingAddUrlProductId = null;

// Listen for a message from the popup
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.command === 'start-selection' || message.command === 'add-url-to-product') {
    // If adding to an existing product, store its ID
    if (message.command === 'add-url-to-product') {
      pendingAddUrlProductId = message.productId;
    }

    // Find the active tab to inject the scripts
    browser.tabs.query({ active: true, currentWindow: true }).then(tabs => {
      if (tabs.length > 0) {
        const tabId = tabs[0].id;
        browser.scripting.insertCSS({
          target: { tabId: tabId },
          files: ['content/selector.css']
        }).then(() => {
          browser.scripting.executeScript({
            target: { tabId: tabId },
            files: ['content/selector.js']
          });
        }).catch(err => console.error('Failed to inject script:', err));
      }
    });
  } else if (message.command === 'selection-complete') {
    processSelectionComplete(message.data);
  } else if (message.command === 'delete-product') {
    deleteProduct(message.productId);
  }
});

const ALARM_NAME = 'price-check-alarm';

// Schedule the alarm when the extension is installed or updated
browser.runtime.onInstalled.addListener(() => {
  browser.alarms.create(ALARM_NAME, {
    periodInMinutes: 60 // Check prices every hour
  });
});

// --- PRICE CHECKING LOGIC ---

browser.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === ALARM_NAME) {
    console.log("Alarm fired: Time to check prices.");
    checkAllPrices();
  }
});

async function checkAllPrices() {
  const { products } = await browser.storage.local.get({ products: [] });
  if (!products || products.length === 0) {
    console.log("No products to check.");
    return;
  }

  let productsUpdated = false;
  const updatedProducts = [...products]; // Create a mutable copy

  for (let i = 0; i < updatedProducts.length; i++) {
    const product = updatedProducts[i];
    for (let j = 0; j < product.trackedItems.length; j++) {
      const item = product.trackedItems[j];
      try {
        const response = await fetch(item.url, { cache: 'no-store' }); // Avoid cached responses
        if (!response.ok) {
          console.error(`Failed to fetch ${item.url}: ${response.statusText}`);
          continue;
        }
        const htmlText = await response.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlText, "text/html");

        const priceElement = doc.querySelector(item.priceSelector);
        if (!priceElement) {
          console.warn(`Price selector "${item.priceSelector}" not found on ${item.url}`);
          continue;
        }

        const newPriceString = priceElement.innerText;
        const currentNumericPrice = parsePrice(newPriceString);
        const lastNumericPrice = parsePrice(item.lastPrice);

        if (isNaN(currentNumericPrice)) {
            console.warn(`Could not parse price "${newPriceString}" on ${item.url}`);
            continue;
        }

        console.log(`Checked ${product.name}: Last price ${lastNumericPrice}, New price ${currentNumericPrice}`);

        if (currentNumericPrice < lastNumericPrice) {
          sendNotification(product, item, newPriceString);
          // Update the item in our copy
          updatedProducts[i].trackedItems[j].lastPrice = newPriceString;
          updatedProducts[i].trackedItems[j].lastCheck = new Date().toISOString();
          productsUpdated = true;
        }
      } catch (error) {
        console.error(`Error checking price for ${item.url}:`, error);
      }
    }
  }

  if (productsUpdated) {
    console.log("Updating products in storage with new prices.");
    await browser.storage.local.set({ products: updatedProducts });
  }
}

function parsePrice(priceStr) {
  if (typeof priceStr !== 'string') return NaN;
  const normalizedStr = priceStr
    .replace(/[\u0660-\u0669]/g, c => c.charCodeAt(0) - 0x0660) // Arabic
    .replace(/[\u06F0-\u06F9]/g, c => c.charCodeAt(0) - 0x06F0); // Persian

  const cleanedStr = normalizedStr.replace(/[^0-9.,]/g, '').replace(',', '.');
  return parseFloat(cleanedStr);
}

const notificationListeners = {};

function sendNotification(product, item, newPriceString) {
  const notificationId = `price-drop-${product.id}-${Date.now()}`;
  browser.notifications.create(notificationId, {
    type: 'basic',
    iconUrl: browser.runtime.getURL('assets/icons/icon-48.png'),
    title: browser.i18n.getMessage('notificationTitle') || 'Price Drop!',
    message: `${product.name}\n${browser.i18n.getMessage('notificationMessage') || 'is now'} ${newPriceString}!`
  });

  // Store the URL for the click handler
  notificationListeners[notificationId] = item.url;
}

browser.notifications.onClicked.addListener((id) => {
  if (notificationListeners[id]) {
    browser.tabs.create({ url: notificationListeners[id] });
    browser.notifications.clear(id);
    // The onClosed listener will handle deleting the key
  }
});

browser.notifications.onClosed.addListener((id) => {
    if (notificationListeners[id]) {
        delete notificationListeners[id];
        console.log(`Cleaned up listener for notification: ${id}`);
    }
});

// --- DATA MANAGEMENT FUNCTIONS ---

function deleteProduct(productId) {
  browser.storage.local.get({ products: [] }).then(storage => {
    const updatedProducts = storage.products.filter(p => p.id !== productId);
    browser.storage.local.set({ products: updatedProducts });
  });
}

function processSelectionComplete(data) {
  if (pendingAddUrlProductId) {
    addUrlToExistingProduct(pendingAddUrlProductId, data);
    pendingAddUrlProductId = null; // Reset state
  } else {
    createNewProduct(data);
  }
}

function addUrlToExistingProduct(productId, data) {
  browser.storage.local.get({ products: [] }).then(storage => {
    const products = storage.products;
    const productIndex = products.findIndex(p => p.id === productId);

    if (productIndex > -1) {
      const newTrackedItem = {
        url: data.url,
        nameSelector: data.nameSelector,
        priceSelector: data.priceSelector,
        lastPrice: data.price.trim(),
        lastCheck: new Date().toISOString()
      };
      products[productIndex].trackedItems.push(newTrackedItem);
      browser.storage.local.set({ products: products });
    } else {
      console.error("Could not find product to add URL to. Creating new product instead.");
      createNewProduct(data);
    }
  });
}

function createNewProduct(data) {
  browser.storage.local.get({ products: [] }).then(storage => {
    const products = storage.products;
    const newProduct = {
      id: self.crypto.randomUUID(),
      name: data.name.trim().substring(0, 100),
      trackedItems: [{
        url: data.url,
        nameSelector: data.nameSelector,
        priceSelector: data.priceSelector,
        lastPrice: data.price.trim(),
        lastCheck: new Date().toISOString()
      }]
    };
    products.push(newProduct);
    browser.storage.local.set({ products: products });
  });
}
