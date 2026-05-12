console.log("PickPrompt loaded");

chrome.action.onClicked.addListener(async (tab) => {
  await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ["src/content.css"] });
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["src/content.js"] });
});
