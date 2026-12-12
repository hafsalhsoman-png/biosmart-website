// Finds the newest installer on GitHub, so publishing a new release needs no website change.
// The Download buttons open download.html; that page asks for contact details and then starts this file.
window.biosmartInstaller = (async () => {
  try {
    const response = await fetch('https://api.github.com/repos/hafsalhsoman-png/biosmart-releases/releases/latest');
    if (!response.ok) return null;
    const release = await response.json();
    const installer = (release.assets || []).find((a) => /^BioSMART-Setup-[\d.]+\.exe$/.test(a.name));
    if (!installer) return null;
    return { url: installer.browser_download_url, version: release.tag_name.replace(/^v/, ''), mb: Math.round(installer.size / 1048576) };
  } catch {
    return null; // Offline or blocked: the page falls back to the releases link.
  }
})();
window.biosmartInstaller.then((info) => {
  const note = document.getElementById('version');
  if (!info || !note) return;
  note.textContent = document.documentElement.lang === 'ar' ? ` أحدث إصدار ${info.version}، ${info.mb} ميغابايت.` : ` Latest version ${info.version}, ${info.mb} MB.`;
});
