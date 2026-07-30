// ShortThumb popup.js

document.addEventListener('DOMContentLoaded', () => {
  const pill = document.getElementById('status-pill');
  const statusText = document.getElementById('status-text');
  const openBtn = document.getElementById('open-studio-btn');

  // Check if active tab is YouTube Studio
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (tab?.url?.includes('studio.youtube.com')) {
      pill.className = 'status-pill active';
      statusText.textContent = 'Active on Studio';
    } else {
      pill.className = 'status-pill inactive';
      statusText.textContent = 'Not on Studio';
    }
  });

  openBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://studio.youtube.com' });
  });
});
