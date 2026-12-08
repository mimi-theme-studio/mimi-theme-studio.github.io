/* Tạo profile theo cơ chế đã nghiệm thu. KHÔNG đổi bộ khóa,
 * FullScreen=true hay dạng URL nếu chưa có phép thử mới trên thiết bị. */
window.MimiProfile = (function () {
  const esc = s => String(s)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const uuid = () => ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c =>
    (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)).toUpperCase();
  const str = (k, v) => `<key>${k}</key><string>${esc(v)}</string>`;
  const URL_RE = /^[a-z][a-z0-9+.-]*:\/\/[A-Za-z0-9._\/-]*$/;

  /* clips: [{id, label, url, iconBase64}] */
  function build({ identifier, name, clips }) {
    if (!clips.length) throw new Error('Chưa chọn ứng dụng nào.');
    const payloads = clips.map(c => {
      if (!URL_RE.test(c.url) || /^(https?|data|javascript|file|prefs|app-prefs):/i.test(c.url)) throw new Error('URL không hợp lệ: ' + c.url);
      return '<dict>' +
        str('PayloadType', 'com.apple.webClip.managed') +
        '<key>PayloadVersion</key><integer>1</integer>' +
        str('PayloadIdentifier', identifier + '.' + c.id) +
        str('PayloadUUID', uuid()) +
        str('PayloadDisplayName', c.label) +
        str('Label', c.label) +
        str('URL', c.url) +
        `<key>Icon</key><data>${c.iconBase64}</data>` +
        '<key>FullScreen</key><true/><key>IsRemovable</key><true/><key>Precomposed</key><true/>' +
        '</dict>';
    });
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n' +
      '<plist version="1.0"><dict>\n' +
      str('PayloadType', 'Configuration') +
      '<key>PayloadVersion</key><integer>1</integer>' +
      str('PayloadIdentifier', identifier) +
      str('PayloadUUID', uuid()) +
      str('PayloadDisplayName', name) +
      str('PayloadDescription', `${clips.length} biểu tượng Web Clip do Mimi Theme Studio tạo. Chỉ chứa Web Clip, gỡ được.`) +
      '<key>PayloadRemovalDisallowed</key><false/>\n<key>PayloadContent</key><array>\n' +
      payloads.join('\n') +
      '\n</array></dict></plist>\n';
  }
  return { build, uuid };
})();
