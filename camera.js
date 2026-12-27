// كاميرا مسح QR على الويب (27/12): كانت الشاشة سوداء على الآيفون والكاميرا تبقى مفتوحة بعد الخروج.
// مكتبة mobile_scanner لا تضع playsinline/muted، وتقرأ حجم الصورة قبل أول إطار (2×2)، وتشغّل الفيديو قبل وضعه في الصفحة.
(function () {
  if (!window.HTMLVideoElement || !navigator.mediaDevices) return;
  var play = HTMLVideoElement.prototype.play;

  function active(v) { return v.srcObject && v.srcObject.active; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // الفيديو خارج الصفحة لا يعمل على iOS: يوضع مخفيًا مؤقتًا، ثم ينقله Flutter إلى مكانه
  function park(v) {
    if (v.isConnected) return;
    var root = v;
    while (root.parentNode) root = root.parentNode;
    var holder = document.createElement('div');
    holder.className = 'camera-holder';
    holder.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:.01;pointer-events:none';
    holder.appendChild(root);
    document.body.appendChild(holder);
    var t = setInterval(function () { if (!holder.contains(v)) { clearInterval(t); holder.remove(); } }, 500);
  }

  // النقل بين مكانين يوقف الفيديو على iOS فيُستأنف؛ والخروج من الشاشة يغلق الكاميرا نفسها مهما حدث
  function watch(v) {
    if (v.__watched) return;
    v.__watched = true;
    var stream = v.srcObject, gone = 0, shown = false;
    var t = setInterval(function () {
      if (!stream.active) { clearInterval(t); v.__watched = false; return; }
      var placed = v.isConnected && !v.closest('.camera-holder');
      if (placed) { shown = true; gone = 0; if (v.paused) play.call(v).catch(function () {}); return; }
      if (++gone >= (shown ? 3 : 20)) stream.getTracks().forEach(function (x) { x.stop(); });
    }, 500);
  }

  HTMLVideoElement.prototype.play = function () {
    var v = this;
    if (!(v.srcObject instanceof MediaStream)) return play.apply(v, arguments);
    v.muted = true;
    v.setAttribute('muted', '');
    v.setAttribute('autoplay', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.style.display = 'block';
    park(v);
    watch(v);
    var started = play.apply(v, arguments).catch(function (e) { if (!active(v)) throw e; });
    return Promise.race([started, wait(1500)]).then(async function () {
      for (var i = 0; i < 60 && active(v) && v.videoWidth <= 2; i++) await wait(50);
    });
  };
})();
