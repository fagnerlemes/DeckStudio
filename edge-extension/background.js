let port;
function connect() {
  if (port) return;
  port = chrome.runtime.connectNative('com.deckstudio.tabs');
  port.onMessage.addListener(async message => {
    const response = { id: message.id, ok: false };
    try {
      const url = new URL(message.url);
      if (!['http:', 'https:'].includes(url.protocol)) throw Error('Endereço não permitido');
      const tabs = await chrome.tabs.query({});
      const match = tabs.find(tab => tab.url === url.href);
      if (match) {
        await chrome.tabs.update(match.id, { active: true });
        await chrome.windows.update(match.windowId, { focused: true });
      } else {
        const tab = await chrome.tabs.create({ url: url.href, active: true });
        await chrome.windows.update(tab.windowId, { focused: true });
      }
      response.ok = true;
    } catch (error) { response.error = String(error); }
    port?.postMessage(response);
  });
  port.onDisconnect.addListener(() => { void chrome.runtime.lastError; port = null; });
}
chrome.runtime.onStartup.addListener(connect);
chrome.runtime.onInstalled.addListener(connect);
chrome.action.onClicked.addListener(connect);
connect();
