// Points every Download button at the newest installer, so publishing a new release needs no website change.
// If GitHub does not answer, the buttons keep their normal link to the releases page.
(async () => {
  try {
    const response = await fetch('https://api.github.com/repos/hafsalhsoman-png/biosmart-releases/releases/latest');
    if (!response.ok) return;
    const release = await response.json();
    const installer = (release.assets || []).find((a) => /^BioSMART-Setup-[\d.]+\.exe$/.test(a.name));
    if (!installer) return;
    document.querySelectorAll('a[data-download]').forEach((link) => { link.href = installer.browser_download_url; });
    const note = document.getElementById('version');
    if (note) note.textContent = ` Latest version ${release.tag_name.replace(/^v/, '')}, ${Math.round(installer.size / 1048576)} MB.`;
  } catch {
    // Offline or blocked: the releases page link stays.
  }
})();
