/* App Compatibility Registry · nguồn duy nhất cho URL scheme.
 * status: VERIFIED (đã xác nhận đúng app đó) · CHECK (chưa xác nhận riêng)
 *         FAIL · SKIP (chưa cài trên máy, tự đánh dấu) · UNSUPPORTED
 * Chỉ đổi VERIFIED/FAIL khi có kết quả trên thiết bị thật. */
window.MIMI_REGISTRY = (function () {
  const GROUP = { social: 'Liên lạc & mạng xã hội', media: 'Giải trí', work: 'Công việc & tiện ích', shop: 'Mua sắm & di chuyển', apple: 'Ứng dụng Apple' };
  const H4 = 'Chưa có xác nhận riêng cho app này.';
  const rows = [
    // id, tên, scheme, nhóm, ký hiệu, trạng thái, ghi chú
    ['chatgpt', 'ChatGPT', 'chatgpt', 'work', 'AI', 'VERIFIED', 'Đã xác nhận trên thiết bị.'],
    ['gmail', 'Gmail', 'googlegmail', 'work', 'Gm', 'VERIFIED', 'Đã xác nhận trên thiết bị.'],
    ['zalo', 'Zalo', 'zalo', 'social', 'Za', 'FAIL', 'Màn hình trắng khi thử.'],
    ['facebook', 'Facebook', 'fb', 'social', 'Fb', 'CHECK', H4],
    ['messenger', 'Messenger', 'fb-messenger', 'social', 'Ms', 'CHECK', H4],
    ['instagram', 'Instagram', 'instagram', 'social', 'Ig', 'CHECK', H4],
    ['tiktok', 'TikTok', 'snssdk1233', 'social', 'Tk', 'CHECK', H4],
    ['telegram', 'Telegram', 'tg', 'social', 'Tg', 'CHECK', H4],
    ['whatsapp', 'WhatsApp', 'whatsapp', 'social', 'Wa', 'CHECK', H4],
    ['youtube', 'YouTube', 'youtube', 'media', 'YT', 'CHECK', H4],
    ['spotify', 'Spotify', 'spotify', 'media', 'Sp', 'CHECK', H4],
    ['netflix', 'Netflix', 'nflx', 'media', 'Nf', 'CHECK', H4],
    ['capcut', 'CapCut', 'capcut', 'media', 'Cc', 'CHECK', 'Chưa thử. Căn cứ yếu.'],
    ['gmaps', 'Google Maps', 'comgooglemaps', 'work', 'GM', 'CHECK', H4],
    ['chrome', 'Chrome', 'googlechrome', 'work', 'Cr', 'CHECK', H4],
    ['drive', 'Drive', 'googledrive', 'work', 'Dr', 'CHECK', H4],
    ['shopee', 'Shopee', 'shopeevn', 'shop', 'Sh', 'CHECK', H4],
    ['lazada', 'Lazada', 'lazada', 'shop', 'Lz', 'CHECK', 'Chưa thử. Căn cứ yếu.'],
    ['grab', 'Grab', 'grab', 'shop', 'Gr', 'CHECK', 'Chưa thử. Căn cứ yếu.'],
    ['photos', 'Ảnh', 'photos-redirect', 'apple', 'An', 'CHECK', H4],
    ['messages', 'Tin nhắn', 'messages', 'apple', 'Tn', 'CHECK', H4],
    ['mail', 'Mail', 'message', 'apple', 'Ma', 'CHECK', H4],
    ['maps', 'Bản đồ', 'maps', 'apple', 'Bđ', 'CHECK', H4],
    ['music', 'Nhạc', 'music', 'apple', 'Nh', 'CHECK', H4],
    ['calendar', 'Lịch', 'calshow', 'apple', 'Li', 'CHECK', H4],
    ['notes', 'Ghi chú', 'mobilenotes', 'apple', 'Gc', 'CHECK', H4],
    ['reminders', 'Lời nhắc', 'x-apple-reminderkit', 'apple', 'Ln', 'CHECK', H4],
    ['files', 'Tệp', 'shareddocuments', 'apple', 'Te', 'CHECK', H4],
    ['appstore', 'App Store', 'itms-apps', 'apple', 'AS', 'FAIL', 'Mở app nhưng sai trang đích.'],
    ['shortcuts', 'Phím tắt', 'shortcuts', 'apple', 'Pt', 'CHECK', H4],
    ['weather', 'Thời tiết', 'weather', 'apple', 'Tt', 'CHECK', H4],
    ['clock', 'Đồng hồ', 'clock-worldclock', 'apple', 'Dh', 'CHECK', H4],
    ['books', 'Sách', 'ibooks', 'apple', 'Sa', 'CHECK', H4],
    ['podcasts', 'Podcast', 'podcasts', 'apple', 'Pc', 'CHECK', H4],
    ['findmy', 'Tìm', 'findmy', 'apple', 'Ti', 'CHECK', H4],
    ['health', 'Sức khỏe', 'x-apple-health', 'apple', 'Sk', 'CHECK', H4],
    ['wallet', 'Ví', 'shoebox', 'apple', 'Vi', 'CHECK', H4 + ' Chỉ iPhone.'],
    ['settings', 'Cài đặt', null, 'apple', 'Cđ', 'UNSUPPORTED', 'Chỉ có scheme riêng tư.'],
    ['camera', 'Camera', null, 'apple', 'Cm', 'UNSUPPORTED', 'Chỉ có scheme không công bố.'],
    ['safari', 'Safari', null, 'apple', 'Sf', 'UNSUPPORTED', 'Không tìm được scheme mở app.'],
    ['phone', 'Điện thoại', null, 'apple', 'Đt', 'UNSUPPORTED', 'Scheme công bố dùng để gọi.'],
    ['facetime', 'FaceTime', null, 'apple', 'Ft', 'UNSUPPORTED', 'Scheme công bố dùng để gọi.']
  ];
  return {
    groups: GROUP,
    apps: rows.map(([id, name, scheme, group, glyph, status, note]) => ({ id, name, url: scheme ? scheme + '://' : null, group, glyph, status, note }))
  };
})();
