// ShortThumb — background.js
// Handles OAuth token management

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'GET_TOKEN') {
    getToken(msg.interactive).then(sendResponse).catch(err => {
      sendResponse({ error: err.message });
    });
    return true; // async
  }

  if (msg.type === 'REVOKE_TOKEN') {
    revokeToken().then(sendResponse);
    return true;
  }

  if (msg.type === 'SET_THUMBNAIL') {
    setThumbnail(msg.videoId, msg.blob).then(sendResponse).catch(err => {
      sendResponse({ error: err.message });
    });
    return true;
  }
});

async function getToken(interactive = false) {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive }, token => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve({ token });
      }
    });
  });
}

async function revokeToken() {
  return new Promise(resolve => {
    chrome.identity.getAuthToken({ interactive: false }, token => {
      if (token) {
        chrome.identity.removeCachedAuthToken({ token }, () => {
          fetch(`https://accounts.google.com/o/oauth2/revoke?token=${token}`);
          resolve({ success: true });
        });
      } else {
        resolve({ success: true });
      }
    });
  });
}

async function setThumbnail(videoId, blobDataUrl) {
  const { token, error } = await getToken(false);
  if (error) throw new Error('Not authenticated');

  // Convert dataURL to blob
  const res = await fetch(blobDataUrl);
  const blob = await res.blob();

  const response = await fetch(
    `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${videoId}&uploadType=media`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'image/png',
        'Content-Length': blob.size
      },
      body: blob
    }
  );

  if (response.status === 401) {
    // Token expired — remove and retry
    await new Promise(r => chrome.identity.removeCachedAuthToken({ token }, r));
    throw new Error('Token expired. Please sign in again.');
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.error?.message || `API error ${response.status}`);
  }

  return { success: true };
}
