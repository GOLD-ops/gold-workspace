
/* ============================================================
   唐诗三百首 · 清雅版
   数据：js/data.js（window.TANG_DATA / TANG_POETS）
   维度：form（7 种体裁）+ theme（15 种题材）
   ============================================================ */
(function () {
  'use strict';
  var pendingAssets = {};
  function loadAsset(url) {
    if (pendingAssets[url]) return pendingAssets[url];
    pendingAssets[url] = new Promise(function(resolve, reject) {
      var script = document.createElement('script'); script.src = url;
      script.onload = resolve;
      script.onerror = function() { delete pendingAssets[url]; script.remove(); reject(new Error('资源加载失败，请重试')); };
      document.head.appendChild(script);
    });
    return pendingAssets[url];
  }


  var DATA = Array.isArray(window.TANG_DATA) ? window.TANG_DATA : [];
  var POETS = (window.TANG_POETS && typeof window.TANG_POETS === 'object') ? window.TANG_POETS : {};
  var DICT = (window.XINHUA_DICT && typeof window.XINHUA_DICT === 'object') ? window.XINHUA_DICT : {};
  var LINES = Array.isArray(window.TANG_LINES) ? window.TANG_LINES : [];
  var GUIDE = (window.TANG_GUIDE && typeof window.TANG_GUIDE === 'object') ? window.TANG_GUIDE : null;
  var app = document.getElementById('app');
  var headerStat = document.getElementById('headerStat');

  var STATUS_KEY = 't300.status.v1';
  var FAV_KEY = 't300.fav.v1';
  var PAGE_SIZE = 20;
  var LINE_WALL = 15;

  var FORMS = ['五言古诗', '七言古诗', '五言律诗', '七言律诗', '五言绝句', '七言绝句', '乐府'];
  var THEMES = ['写景', '抒情', '咏物', '送别', '思乡', '边塞', '怀古', '山水田园',
                '哲理', '闺怨', '爱情', '友情', '讽喻', '叙事', '其他'];
  var HUB_POETS = ['李白', '杜甫', '王维', '王昌龄', '白居易', '孟浩然', '李商隐', '杜牧',
                   '高适', '岑参', '刘禹锡', '柳宗元', '元稹'];
  var PREFACE_IDS = { 168: 1, 214: 1, 249: 1, 251: 1, 266: 1, 314: 1 };

  var STATUS = {
    none: { label: '未背', cls: 'none' },
    learning: { label: '在背', cls: 'learning' },
    known: { label: '已会背', cls: 'known' }
  };

  var AUTHOR_LIST = (function () {
    var m = {};
    DATA.forEach(function (p) { m[p.author] = (m[p.author] || 0) + 1; });
    return Object.keys(m).map(function (k) { return { name: k, count: m[k] }; })
      .sort(function (a, b) { return b.count - a.count || a.name.localeCompare(b.name, 'zh'); });
  })();

  var state = {
    q: '',
    scope: 'all',
    form: '',
    theme: '',
    author: '',
    status: 'all',
    favOnly: false,
    limit: PAGE_SIZE,
    showAllAuthors: false,
    panel: '',
    cloze: false,
    mode: 'poem',
    poetTab: 'intro',
    hubName: '李白',
    hubTab: 'timeline',
    poemOrder: []
  };

  var statusMap = readJSON(STATUS_KEY, {}) || {};
  var favSet = new Set((readJSON(FAV_KEY, []) || []).map(Number));
  var storageOK = (function () {
    try {
      var k = '__t300_storage_test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  })();

  /* ---------------- storage ---------------- */
  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function getStatus(id) {
    var s = statusMap[id];
    return STATUS[s] ? s : 'none';
  }
  function setStatus(id, s) {
    if (s === 'none') delete statusMap[id];
    else statusMap[id] = s;
    writeJSON(STATUS_KEY, statusMap);
  }
  function isFav(id) { return favSet.has(Number(id)); }
  function toggleFav(id) {
    id = Number(id);
    if (favSet.has(id)) favSet.delete(id);
    else favSet.add(id);
    writeJSON(FAV_KEY, Array.from(favSet));
    updateFavCount();
    return favSet.has(id);
  }
  function updateFavCount() {
    var el = document.querySelector('.fav-count');
    if (el) el.textContent = '已收藏 ' + favSet.size + ' 首';
  }
  function exportFavorites() {
    var ids = Array.from(favSet).filter(function (id) { return !!findPoem(id); }).sort(function (a, b) { return a - b; });
    var payload = {
      app: 'tang300',
      version: 1,
      exportedAt: new Date().toISOString(),
      favorites: ids
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '唐诗三百首-收藏.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }
  function exportParagraphs(text) {
    var paras = String(text || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    return paras.map(function (x) { return '<p>' + escapeHtml(x) + '</p>'; }).join('');
  }
  function buildExportHTML(p, opts) {
    var css = [
      '@page{size:A4;margin:0}',
      '*{box-sizing:border-box}',
      'html,body{margin:0;padding:0;background:#e9e5dc}',
      'body{font-family:"Songti SC","STSong","SimSun","宋体",serif;color:#25211b}',
      '.page{--s:1;width:210mm;min-height:297mm;padding:15mm 16mm 12mm;background:#fff;margin:10mm auto;position:relative;display:flex;flex-direction:column;box-shadow:0 8px 30px rgba(0,0,0,.12)}',
      '.page::before{content:"十堰二中语文整本书阅读学习工具";position:absolute;left:50%;top:47%;transform:translate(-50%,-50%) rotate(-30deg);font-family:"PingFang SC","Microsoft YaHei",sans-serif;font-size:5mm;letter-spacing:.12em;color:rgba(155,59,44,.08);white-space:nowrap;pointer-events:none;z-index:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
      '.content{position:relative;z-index:1;flex:0 0 auto;font-size:calc(10.5pt * var(--s));line-height:1.78}',
      '.doc-head{text-align:center;border-bottom:1px solid #d8ccb8;padding-bottom:4mm;margin-bottom:4mm}',
      '.kicker{font-family:"PingFang SC","Microsoft YaHei",sans-serif;font-size:.72em;color:#9b3b2c;letter-spacing:.28em;margin-bottom:2mm}',
      'h1{font-size:2.25em;line-height:1.25;margin:0 0 2mm;letter-spacing:.12em;font-weight:700}',
      '.doc-meta{font-family:"PingFang SC","Microsoft YaHei",sans-serif;font-size:.8em;color:#6b6153;letter-spacing:.06em}',
      '.sec{margin-top:4.2mm;break-inside:avoid}',
      '.sec h2{font-family:"PingFang SC","Microsoft YaHei",sans-serif;font-size:.78em;font-weight:600;color:#9b3b2c;letter-spacing:.18em;margin:0 0 1.6mm;padding-left:2.2mm;border-left:2px solid #9b3b2c}',
      '.poem{font-family:"Kaiti SC",STKaiti,"KaiTi","楷体",serif;font-size:1.48em;line-height:2.05;text-align:center;letter-spacing:.08em;margin:1mm 0 0}',
      '.poem .line{display:block;white-space:pre-wrap}',
      '.line-note{display:block;font-family:"PingFang SC","Microsoft YaHei",sans-serif;font-size:.55em;color:#8f8372;letter-spacing:0;margin:.2mm 0 0;text-align:center}',
      '.ex-preface{font-family:"Songti SC","STSong","SimSun",serif;font-size:.8em;line-height:1.9;color:#5f5344;text-align:justify;text-indent:2em;background:#faf6ed;padding:2.2mm 3mm;border-left:2px solid #d8c8ae}',
      '.ex-preface-trans{font-family:"PingFang SC","Microsoft YaHei",sans-serif;font-size:.9em;line-height:1.75;color:#8a7a64;margin-top:1.2mm;text-indent:0;border-top:1px dashed #e2d5c0;padding-top:1.2mm}',
      '.notes{font-size:.82em;line-height:1.75}',
      '.note{margin:0 0 1.2mm;padding-left:2.4mm;text-indent:-2.4mm}',
      '.note b{color:#8a5a2b;font-weight:600}',
      '.tr{margin:0 0 1.8mm;break-inside:avoid}',
      '.tr .src{font-family:"Kaiti SC",STKaiti,"KaiTi","楷体",serif;font-size:1.03em;line-height:1.7;color:#25211b}',
      '.tr .dst{font-size:.8em;line-height:1.65;color:#6b4d35;margin-top:.2mm}',
      '.appr{font-size:.84em;line-height:1.82;text-align:justify}',
      '.appr p{margin:0 0 1.4mm;text-indent:2em}',
      '.appr p:first-child{text-indent:0}',
      '.empty{font-family:"PingFang SC","Microsoft YaHei",sans-serif;font-size:.78em;color:#9a9081}',
      '.page-footer{position:static;margin-top:auto;border-top:1px solid #e3dacb;padding-top:2mm;display:flex;justify-content:space-between;font-family:"PingFang SC","Microsoft YaHei",sans-serif;font-size:.58em;color:#9a9081;letter-spacing:.04em;z-index:1}',
      '.page.multi{min-height:297mm}',
      '@media print{html,body{background:#fff}.page{box-shadow:none;margin:0}.page.multi{height:auto}}'
    ].join('\n');

    var html = '';
    var sp = splitPreface(p);
    html += '<div class="doc-head"><div class="kicker">十堰二中语文 · 整本书阅读学习工具</div><h1>' + escapeHtml(p.title) + '</h1>' +
      '<div class="doc-meta">' + escapeHtml(p.author || '') + ' · ' + escapeHtml(p.dynasty || '唐代') +
      (p.form ? ' · ' + escapeHtml(p.form) : '') + (p.theme ? ' · ' + escapeHtml(p.theme) : '') + '</div></div>';

    if (opts.poem && sp.preface) {
      html += '<section class="sec"><h2>序</h2><div class="ex-preface">' + escapeHtml(sp.preface);
      if (opts.translation && sp.transPreface) html += '<div class="ex-preface-trans">' + escapeHtml(sp.transPreface) + '</div>';
      html += '</div></section>';
    }
    if (opts.poem) {
      var lines = String(sp.poem || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
      html += '<section class="sec"><h2>原 诗</h2><div class="poem">' +
        lines.map(function (line) { return '<span class="line">' + poemLineHTML(line, []) + '</span>'; }).join('') + '</div></section>';
    }
    if (opts.notes) {
      var entries = parseNotes(p.notes);
      html += '<section class="sec"><h2>注 释</h2><div class="notes">';
      if (!entries.length) html += '<div class="empty">暂无注释</div>';
      entries.forEach(function (e) {
        html += '<div class="note">' + (e.key ? '<b>' + escapeHtml(e.key) + '：</b>' : '') + escapeHtml(e.body) + '</div>';
      });
      html += '</div></section>';
    }
    if (opts.translation) {
      var tr = getTranslationPairs(p);
      html += '<section class="sec"><h2>译 文</h2>';
      if (!tr.pairs.length) html += '<div class="empty">暂无译文</div>';
      tr.pairs.forEach(function (pair) {
        html += '<div class="tr"><div class="src">' + escapeHtml(pair.src) + '</div><div class="dst">' + escapeHtml(pair.dst) + '</div></div>';
      });
      if (tr.extra) html += '<div class="tr"><div class="dst">韵译：' + escapeHtml(tr.extra) + '</div></div>';
      html += '</section>';
    }
    if (opts.appreciation) {
      html += '<section class="sec"><h2>赏 析</h2><div class="appr">' + (p.appreciation ? exportParagraphs(p.appreciation) : '<div class="empty">暂无赏析</div>') + '</div></section>';
    }

    html += '<div class="page-footer"><span>十堰二中语文整本书阅读学习工具</span><span>《唐诗三百首》· ' + escapeHtml(p.title) + ' · ' + escapeHtml(p.author || '') + '</span></div>';

    return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
      escapeHtml('十堰二中语文 · ' + p.title) + '</title><style>' + css + '</style></head><body><div class="page"><div class="content">' +
      html + '</div></div></body></html>';
  }
  function closeExportDialog() {
    var m = document.getElementById('exportModal');
    if (m) m.remove();
  }
  function openExportDialog() {
    var p = findPoem(parseHash().id);
    if (!p) return;
    closeExportDialog();
    var hasNotes = !!p.notes, hasTrans = !!cleanTransText(p.translation), hasAppr = !!p.appreciation;
    var modal = document.createElement('div');
    modal.className = 'export-modal';
    modal.id = 'exportModal';
    modal.innerHTML = '<div class="export-card" role="dialog" aria-modal="true" aria-labelledby="exportTitle">' +
      '<div class="export-title" id="exportTitle">十堰二中语文 · A4 诵读笺</div>' +
      '<div class="export-sub">' + escapeHtml(p.title) + ' · ' + escapeHtml(p.author) + '</div>' +
      '<div class="export-options">' +
      '<label><input type="checkbox" id="expPoem" checked> 原诗</label>' +
      '<label><input type="checkbox" id="expNotes"' + (hasNotes ? ' checked' : ' disabled') + '> 注释' + (!hasNotes ? '（暂无）' : '') + '</label>' +
      '<label><input type="checkbox" id="expTrans"' + (hasTrans ? ' checked' : ' disabled') + '> 译文' + (!hasTrans ? '（暂无）' : '') + '</label>' +
      '<label><input type="checkbox" id="expAppr"' + (hasAppr ? '' : ' disabled') + '> 赏析' + (!hasAppr ? '（暂无）' : '（较长）') + '</label>' +
      '</div>' +
      '<div class="export-tip">默认勾选原诗、注释、译文，通常可排成一页 A4；赏析较长，勾选后可能续页。下载后打开 HTML，按 Ctrl/Cmd + P 可另存为 PDF。</div>' +
      '<div class="export-actions"><button type="button" class="text-btn ghost" data-export-cancel>取消</button>' +
      '<button type="button" class="text-btn" data-export-preview>打印预览</button>' +
      '<button type="button" class="text-btn" data-export-download>下载 A4 打印稿</button></div></div>';
    document.body.appendChild(modal);
    function opts() {
      return {
        poem: document.getElementById('expPoem').checked,
        notes: document.getElementById('expNotes').checked,
        translation: document.getElementById('expTrans').checked,
        appreciation: document.getElementById('expAppr').checked
      };
    }
    function any(o) { return o.poem || o.notes || o.translation || o.appreciation; }
    modal.querySelector('[data-export-cancel]').addEventListener('click', closeExportDialog);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeExportDialog(); });
    modal.querySelector('[data-export-download]').addEventListener('click', function () {
      var o = opts();
      if (!any(o)) { alert('请至少勾选一项内容。'); return; }
      var html = buildExportHTML(p, o);
      var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = '十堰二中语文-' + String(p.title).replace(/[\\/:*?"<>|]/g, '_') + '-诵读笺.html';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      closeExportDialog();
    });
    modal.querySelector('[data-export-preview]').addEventListener('click', function () {
      var o = opts();
      if (!any(o)) { alert('请至少勾选一项内容。'); return; }
      var html = buildExportHTML(p, o);
      var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var w = window.open(url, '_blank');
      if (!w) alert('浏览器拦截了新窗口，请改用“下载 A4 打印稿”。');
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    });
  }
  function importFavorites(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(String(reader.result || ''));
        var list = Array.isArray(obj) ? obj : (obj.favorites || obj.ids || []);
        var valid = [];
        list.forEach(function (x) {
          var id = Number(x);
          if (findPoem(id)) valid.push(id);
        });
        valid.forEach(function (id) { favSet.add(id); });
        writeJSON(FAV_KEY, Array.from(favSet));
        updateFavCount();
        if (parseHash().name === 'list') renderList();
        alert('已导入 ' + valid.length + ' 首收藏' + (valid.length ? '。' : '，文件里没有可识别的诗作 ID。'));
      } catch (e) {
        alert('收藏文件读取失败，请确认是本页导出的 JSON 文件。');
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  /* ---------------- text ---------------- */
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function escapeRegExp(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function getTerms() { return String(state.q || '').trim().split(/\s+/).filter(Boolean); }
  function highlight(text, terms) {
    var out = escapeHtml(text);
    if (!terms || !terms.length) return out;
    var parts = terms.slice().sort(function (a, b) { return b.length - a.length; }).map(escapeRegExp);
    return out.replace(new RegExp('(' + parts.join('|') + ')', 'gi'), '<mark>$1</mark>');
  }
  function poemLineHTML(line, terms) {
    var s = String(line).trim();
    var notes = s.match(/[（(][^）)]*(?:一作|通|：)[^）)]*[）)]/g) || [];
    if (notes.length) {
      var main = s.replace(/[（(][^）)]*(?:一作|通|：)[^）)]*[）)]/g, '').replace(/\s+/g, ' ').trim();
      if (main) {
        return highlight(main, terms) + notes.map(function (n) {
          return '<span class="line-note">' + highlight(n, terms) + '</span>';
        }).join('');
      }
    }
    return highlight(s, terms);
  }
  function splitPoemUnits(text) {
    var lines = String(text || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (lines.length <= 1 && /[。！？；]/.test(text || '')) {
      lines = splitSentences(text || '').map(function (x) { return x.trim(); }).filter(Boolean);
    }
    var out = [];
    lines.forEach(function (u) {
      if (/^[（(][^）)]*(?:一作|通|：)[^）)]*[）)]$/.test(u) && out.length) {
        out[out.length - 1] += u;
      } else {
        out.push(u);
      }
    });
    return out;
  }
  function scopeFields(p, scope) {
    if (scope === 'content') return [p.content || ''];
    return [p.title || '', p.author || '', p.content || '', p.notes || '', p.translation || '', p.appreciation || ''];
  }
  function lineWithTerm(p, terms) {
    var lines = String(p.content || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    for (var i = 0; i < lines.length; i++) {
      for (var j = 0; j < terms.length; j++) {
        if (lines[i].toLowerCase().indexOf(terms[j].toLowerCase()) !== -1) return lines[i];
      }
    }
    return '';
  }
  function snippetFrom(text, terms) {
    var src = String(text || '').replace(/\s+/g, ' ');
    for (var i = 0; i < terms.length; i++) {
      var idx = src.toLowerCase().indexOf(terms[i].toLowerCase());
      if (idx !== -1) {
        var start = Math.max(0, idx - 10);
        var end = Math.min(src.length, idx + terms[i].length + 10);
        return (start > 0 ? '…' : '') + src.slice(start, end) + (end < src.length ? '…' : '');
      }
    }
    return '';
  }
  function searchPoem(p, terms, scope) {
    if (!terms.length) return { hit: true, line: '', note: '' };
    var fields = scopeFields(p, scope);
    var joined = fields.join('\n').toLowerCase();
    for (var i = 0; i < terms.length; i++) {
      if (joined.indexOf(terms[i].toLowerCase()) === -1) return { hit: false, line: '', note: '' };
    }
    var line = lineWithTerm(p, terms);
    var note = '';
    if (line) {
      var missing = terms.filter(function (t) { return line.toLowerCase().indexOf(t.toLowerCase()) === -1; });
      if (missing.length) note = '其余关键词见正文：' + missing.join('、');
    }
    if (!line) {
      if (terms.some(function (t) { return (p.title || '').toLowerCase().indexOf(t.toLowerCase()) !== -1; })) {
        note = '题目命中';
      } else if (terms.some(function (t) { return (p.author || '').toLowerCase().indexOf(t.toLowerCase()) !== -1; })) {
        note = '作者命中';
      } else if (scope !== 'content' && p.notes && terms.some(function (t) { return p.notes.toLowerCase().indexOf(t.toLowerCase()) !== -1; })) {
        note = '注释命中：' + snippetFrom(p.notes, terms);
      } else if (scope !== 'content' && p.translation && terms.some(function (t) { return p.translation.toLowerCase().indexOf(t.toLowerCase()) !== -1; })) {
        note = '译文命中：' + snippetFrom(p.translation, terms);
      } else if (scope !== 'content' && p.appreciation && terms.some(function (t) { return p.appreciation.toLowerCase().indexOf(t.toLowerCase()) !== -1; })) {
        note = '赏析命中：' + snippetFrom(p.appreciation, terms);
      } else {
        note = '正文命中：' + snippetFrom(p.content, terms);
      }
    }
    return { hit: true, line: line, note: note };
  }
  function splitSentences(text) {
    var arr = String(text).match(/[^。！？；\n]+[。！？；]?|\n+/g);
    return (arr && arr.length) ? arr : [String(text)];
  }
  function auxParagraphs(text, terms) {
    var lines = String(text || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (!lines.length) return '<p class="empty">暂无内容</p>';
    return lines.map(function (x) { return '<p>' + highlight(x, terms) + '</p>'; }).join('');
  }

  /* ---------------- routing ---------------- */
  function parseHash() {
    var raw = (location.hash || '').replace(/^#/, '') || '/list';
    var qi = raw.indexOf('?');
    var path = qi === -1 ? raw : raw.slice(0, qi);
    var params = new URLSearchParams(qi === -1 ? '' : raw.slice(qi + 1));
    var q = params.get('q') || '';
    var m = path.match(/^\/poem\/(\d+)$/);
    if (m) {
      return {
        name: 'detail', id: Number(m[1]), q: q,
        panel: params.get('panel') || '',
        cloze: params.get('cloze') === '1',
        poetTab: params.get('poetTab') || ''
      };
    }
    if (path === '/poets') {
      return {
        name: 'poets',
        poetName: params.get('name') || '李白',
        poetTab: params.get('tab') === 'travel' ? 'travel' : (params.get('tab') === 'intro' ? 'intro' : 'timeline')
      };
    }
    if (path === '/guide') return { name: 'guide' };
    return { name: 'list', q: q, mode: params.get('mode') === 'line' ? 'line' : '' };
  }
  function route() {
    var r = parseHash();
    state.q = r.q || '';
    if (r.name === 'guide') {
      renderGuidePage();
      return;
    }
    if (r.name === 'poets') {
      state.hubName = HUB_POETS.indexOf(r.poetName) !== -1 ? r.poetName : '李白';
      state.hubTab = r.poetTab || 'timeline';
      renderPoetPage();
      return;
    }
    if (r.name === 'detail') {
      state.cloze = !!r.cloze;
      state.panel = ['translation', 'notes', 'appreciation'].indexOf(r.panel) !== -1 ? r.panel : '';
      state.poetTab = ['intro', 'timeline', 'travel'].indexOf(r.poetTab) !== -1 ? r.poetTab : 'intro';
      renderDetail(r.id);
    } else {
      state.mode = r.mode || 'poem';
      state.panel = '';
      state.cloze = false;
      state.limit = state.mode === 'line' ? (r.q ? PAGE_SIZE : LINE_WALL) : PAGE_SIZE;
      if (state.mode === 'poem' && !r.q) shufflePoems();
      renderList();
    }
  }
  function listHash() {
    var p = [];
    if (state.q) p.push('q=' + encodeURIComponent(state.q));
    if (state.mode === 'line') p.push('mode=line');
    return '#/list' + (p.length ? '?' + p.join('&') : '');
  }
  function poemHash(id) { return '#/poem/' + id + (state.q ? '?q=' + encodeURIComponent(state.q) : ''); }

  /* ---------------- data ---------------- */
  function shufflePoems() {
    var order = DATA.map(function (p) { return p.id; });
    for (var i = order.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = order[i]; order[i] = order[j]; order[j] = t;
    }
    state.poemOrder = order;
  }
  function filteredPoems() {
    var terms = getTerms();
    var arr = DATA.filter(function (p) {
      if (state.form && p.form !== state.form) return false;
      if (state.theme && p.theme !== state.theme) return false;
      if (state.author && p.author !== state.author) return false;
      if (state.status !== 'all' && getStatus(p.id) !== state.status) return false;
      if (state.favOnly && !isFav(p.id)) return false;
      return true;
    });
    if (!terms.length) {
      var rank = {};
      state.poemOrder.forEach(function (id, i) { rank[id] = i; });
      arr.sort(function (a, b) {
        var ai = rank[a.id] === undefined ? 9999 : rank[a.id];
        var bi = rank[b.id] === undefined ? 9999 : rank[b.id];
        return ai - bi;
      });
      return arr.map(function (p) { return { p: p, line: '', note: '' }; });
    }
    var out = [];
    arr.forEach(function (p) {
      var r = searchPoem(p, terms, state.scope);
      if (r.hit) out.push({ p: p, line: r.line, note: r.note });
    });
    out.sort(function (a, b) {
      var al = a.line ? 1 : 0, bl = b.line ? 1 : 0;
      return bl - al || a.p.id - b.p.id;
    });
    return out;
  }
  function findPoem(id) {
    for (var i = 0; i < DATA.length; i++) if (Number(DATA[i].id) === Number(id)) return DATA[i];
    return null;
  }
  function filteredLines() {
    var terms = getTerms();
    var arr = LINES.filter(function (l) {
      if (state.theme && l.theme !== state.theme) return false;
      if (state.author && l.author !== state.author) return false;
      if (terms.length) {
        for (var i = 0; i < terms.length; i++) {
          if (l.line.toLowerCase().indexOf(terms[i].toLowerCase()) === -1) return false;
        }
      }
      return true;
    });
    return arr;
  }
  function resetLimit() {
    state.limit = (state.mode === 'line' && !getTerms().length) ? LINE_WALL : PAGE_SIZE;
  }

  /* ---------------- list ---------------- */
  function filterRow(kind, label, values, current) {
    var html = '<div class="filter-row"><span class="filter-key">' + label + '</span>';
    html += '<button type="button" class="filter-link' + (!current ? ' active' : '') + '" data-action="filter-' + kind + '" data-value="">全部</button>';
    values.forEach(function (v) {
      html += '<span class="filter-sep">|</span>';
      html += '<button type="button" class="filter-link' + (current === v ? ' active' : '') + '" data-action="filter-' + kind + '" data-value="' + escapeHtml(v) + '">' + escapeHtml(v) + '</button>';
    });
    return html + '</div>';
  }

  function authorRow() {
    var names = AUTHOR_LIST.map(function (x) { return x.name; });
    var shown = state.showAllAuthors ? names : names.slice(0, 12);
    if (state.author && shown.indexOf(state.author) === -1) shown = shown.concat([state.author]);
    var html = '<div class="filter-row"><span class="filter-key">作者</span>';
    html += '<button type="button" class="filter-link' + (!state.author ? ' active' : '') + '" data-action="filter-author" data-value="">全部</button>';
    shown.forEach(function (v) {
      html += '<span class="filter-sep">|</span><button type="button" class="filter-link' + (state.author === v ? ' active' : '') + '" data-action="filter-author" data-value="' + escapeHtml(v) + '">' + escapeHtml(v) + '</button>';
    });
    html += '<span class="filter-sep">|</span><button type="button" class="filter-link" data-action="toggle-authors">' + (state.showAllAuthors ? '收起作者' : '更多作者') + '</button>';
    return html + '</div>';
  }

  function lineCardHTML(l, terms) {
    var href = '#/poem/' + l.poemId + (state.q ? '?q=' + encodeURIComponent(state.q) : '');
    return '<a class="line-card" href="' + href + '">' +
      '<div class="line-text">' + highlight(l.line, terms) + '</div>' +
      '<div class="line-source">出自《' + escapeHtml(l.title) + '》 · ' + escapeHtml(l.author) + ' · ' + escapeHtml(l.theme) + '</div>' +
      '</a>';
  }

  function renderList() {
    var terms = getTerms();
    var lineMode = state.mode === 'line';
    var all = lineMode ? filteredLines() : filteredPoems();
    var shown = all.slice(0, state.limit);
    if (lineMode && !terms.length) {
      all = all.slice().sort(function () { return Math.random() - 0.5; });
      shown = all.slice(0, LINE_WALL);
    }

    var html = '';
    html += '<section class="page-head"><h1>唐诗三百首</h1><p>' +
      (lineMode ? '名 句 检 索 · 作 文 素 材 库' : '离 线 检 索 · 注 释 · 译 文 · 赏 析 · 背 诵') + '</p></section>';

    html += '<section class="search-panel"><form id="searchForm" role="search">';
    html += '<div class="search-row"><div class="search-box"><span class="icon" aria-hidden="true">⌕</span>';
    html += '<input id="q" name="q" type="search" autocomplete="off" placeholder="' +
      (lineMode ? '搜索名句，如“明月”“长安”' : '搜索诗题、作者、诗句、注释、译文、赏析') +
      '" value="' + escapeHtml(state.q) + '" aria-label="搜索关键词"></div>';
    html += '<button class="search-btn" type="submit">检索</button></div>';
    html += '<div class="mode-switch"><button type="button" class="mode-btn' + (!lineMode ? ' active' : '') + '" data-action="mode" data-value="poem">全诗检索</button>' +
      '<button type="button" class="mode-btn' + (lineMode ? ' active' : '') + '" data-action="mode" data-value="line">名句检索</button>' +
      '<span class="mode-sep"></span><button type="button" class="mode-btn tool-btn" data-action="open-poets">诗人介绍</button>' +
      '<button type="button" class="mode-btn tool-btn" data-action="open-guide">名著介绍</button></div>';
    html += '<div class="search-sub"><div class="scope-links">';
    if (lineMode) {
      html += '<span class="scope-label">范围：名句库</span>';
    } else {
      html += '范围：';
      html += '<button type="button" data-action="scope" data-value="all" class="' + (state.scope === 'all' ? 'active' : '') + '">全部字段</button>';
      html += '<span class="scope-sep">|</span>';
      html += '<button type="button" data-action="scope" data-value="content" class="' + (state.scope === 'content' ? 'active' : '') + '">仅正文</button>';
    }
    html += '</div><div class="hot-links">';
    ['月', '明月', '长安', '春', '山', '江南'].forEach(function (w) {
      html += '<button type="button" data-action="hot" data-value="' + w + '">' + w + '</button>';
    });
    html += '</div></div></form></section>';

    html += '<section class="filters" aria-label="筛选">';
    if (!lineMode) html += filterRow('form', '体裁', FORMS, state.form);
    html += filterRow('theme', '题材', THEMES, state.theme);
    html += authorRow();
    if (!lineMode) {
      html += '<div class="filter-row"><span class="filter-key">背诵</span>';
      [['all', '全部'], ['none', '未背'], ['learning', '在背'], ['known', '已会背']].forEach(function (x, i) {
        if (i) html += '<span class="filter-sep">|</span>';
        html += '<button type="button" class="filter-link' + (state.status === x[0] ? ' active' : '') + '" data-action="filter-status" data-value="' + x[0] + '">' + x[1] + '</button>';
      });
      html += '<span class="filter-sep">|</span><button type="button" class="filter-link' + (state.favOnly ? ' active' : '') + '" data-action="toggle-fav-only">只看收藏</button>';
      html += '<span class="fav-count">已收藏 ' + favSet.size + ' 首</span>';
      html += '<button type="button" class="filter-link fav-tool" data-action="export-fav">导出</button>';
      html += '<button type="button" class="filter-link fav-tool" data-action="import-fav">导入</button>';
      html += '<input type="file" id="favFile" accept=".json,application/json" hidden>';
      html += '</div>';
      html += '<div class="fav-note">' + (storageOK
        ? '收藏只保存在当前浏览器；换电脑或换浏览器，可用“导出 / 导入”迁移。'
        : '当前浏览器禁用了本地存储，收藏不会自动保存；可先导出备份。') + '</div>';
    }
    html += '</section>';

    html += '<div class="result-bar"><div>';
    if (terms.length) html += '找到 <strong>' + all.length + '</strong> ' + (lineMode ? '条含 ' : '首含 ') + '“' + terms.map(escapeHtml).join(' ') + '” 的' + (lineMode ? '名句' : '诗');
    else html += '共 <strong>' + all.length + '</strong> ' + (lineMode ? '条名句' : '首诗');
    if (state.form || state.theme || state.author || state.status !== 'all' || state.favOnly) {
      html += ' <button type="button" class="clear-link" data-action="clear-filters">清除筛选</button>';
    }
    html += '</div><div>当前显示 ' + shown.length + ' ' + (lineMode ? '条' : '首') +
      (!lineMode && !terms.length ? ' · 随机排序 · <button type="button" class="clear-link" data-action="shuffle-poems">换一批</button>' : '') + '</div></div>';

    if (lineMode) {
      html += '<div class="search-tip">' + (terms.length
        ? '注：名句检索直接匹配名句库；同一首诗可能有多条名句。'
        : '注：随机展示 15 条名句，供日常背诵积累；点卡片进入原诗。') + '</div>';
      if (!all.length) {
        html += '<div class="empty-state"><strong>没有匹配的名句</strong>换一个关键词，或清除题材/作者筛选。</div>';
      } else {
        html += '<div class="line-wall">' + shown.map(function (l) { return lineCardHTML(l, terms); }).join('') + '</div>';
        if (!terms.length) {
          html += '<div class="load-more-wrap"><button type="button" class="load-more" data-action="line-shuffle">换一批名句</button></div>';
        } else if (shown.length < all.length) {
          html += '<div class="load-more-wrap"><button type="button" class="load-more" data-action="more">加载更多（还有 ' + (all.length - shown.length) + ' 条）</button></div>';
        }
      }
      app.innerHTML = html;
      return;
    }

    if (terms.length) {
      html += '<div class="search-tip">注：同一首诗只显示一次，仅展示含关键词的诗句。全部字段会包含注释/译文/赏析命中；只想看诗句，请切换到“仅正文”。</div>';
    }

    if (!all.length) {
      html += '<div class="empty-state"><strong>没有匹配的诗</strong>换一个关键词，或清除体裁/题材筛选。</div>';
    } else {
      html += '<div class="poem-list">' + shown.map(function (x) { return cardHTML(x, terms); }).join('') + '</div>';
      if (shown.length < all.length) {
        html += '<div class="load-more-wrap"><button type="button" class="load-more" data-action="more">加载更多（还有 ' + (all.length - shown.length) + ' 首）</button></div>';
      }
    }
    app.innerHTML = html;
  }

  function previewLines(p, max) {
    var raw = String(splitPreface(p).poem || '');
    var lines = raw.split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (lines.length <= 1) {
      var parts = raw.replace(/\s+/g, '').match(/[^。！？；]+[。！？；]?/g) || [raw];
      lines = [];
      for (var i = 0; i < parts.length; i += 2) lines.push(parts.slice(i, i + 2).join(''));
    }
    return { lines: lines.slice(0, max), more: lines.length > max };
  }

  function searchCardHTML(x, terms) {
    var p = x.p;
    var favored = isFav(p.id);
    var line = x.line ? '<div class="search-line">' + highlight(x.line, terms) + '</div>' : '';
    var note = x.note ? '<div class="search-note">' + highlight(x.note, terms) + '</div>' : '';
    return '<article class="poem-card search-card">' +
      '<div class="card-title-row"><h2 class="card-title"><a href="' + poemHash(p.id) + '">' + highlight(p.title, terms) + '</a></h2>' +
      '<button type="button" class="fav-btn' + (favored ? ' on' : '') + '" data-action="fav" data-id="' + p.id + '" aria-label="' + (favored ? '取消收藏' : '收藏') + '">' + (favored ? '★' : '☆') + '</button></div>' +
      '<div class="card-meta"><span class="author">' + highlight(p.author, terms) + '</span><span class="dynasty">〔' + escapeHtml(p.dynasty || '唐代') + '〕</span></div>' +
      line + note + '</article>';
  }

  function cardHTML(x, terms) {
    if (terms.length) return searchCardHTML(x, terms);
    var p = x.p;
    var st = STATUS[getStatus(p.id)];
    var favored = isFav(p.id);
    var prev = previewLines(p, 4);
    var body = prev.lines.map(function (line) {
      return '<span class="line">' + poemLineHTML(line, terms) + '</span>';
    }).join('');
    if (prev.more) body += '<span class="more">……</span>';

    return '<article class="poem-card">' +
      '<div class="card-title-row"><h2 class="card-title"><a href="' + poemHash(p.id) + '">' + highlight(p.title, terms) + '</a></h2>' +
      '<button type="button" class="fav-btn' + (favored ? ' on' : '') + '" data-action="fav" data-id="' + p.id + '" aria-label="' + (favored ? '取消收藏' : '收藏') + '">' + (favored ? '★' : '☆') + '</button></div>' +
      '<div class="card-meta"><span class="author">' + highlight(p.author, terms) + '</span><span class="dynasty">〔' + escapeHtml(p.dynasty || '唐代') + '〕</span></div>' +
      '<div class="card-poem">' + body + '</div>' +
      '<div class="card-foot"><span class="tag">' + escapeHtml(p.form || '') + '</span><span class="dot">·</span><span class="tag">' + escapeHtml(p.theme || '其他') + '</span><span class="dot">·</span><span class="status-pill">' + st.label + '</span></div>' +
      '</article>';
  }

  /* ---------------- detail ---------------- */
  function circleBtn(panel, label, active) {
    return '<button type="button" class="circle-btn' + (active ? ' active' : '') + '" data-action="circle" data-panel="' + panel + '" aria-pressed="' + active + '" aria-label="' + label + '">' + label + '</button>';
  }

  function accPanel(name, label, inner, open) {
    return '<div class="acc-panel' + (open ? ' open' : '') + '" data-acc="' + name + '"><div class="acc-inner"><div class="acc-card">' +
      '<div class="acc-label">' + label + '</div>' + inner + '</div></div></div>';
  }

  function cleanNoteKey(key) {
    var k = String(key || '').trim();
    k = k.replace(/^[（(]?[0-9一二三四五六七八九十]{1,2}[）).、:：]\s*/, '');
    k = k.replace(/[“”"‘’]/g, '');
    k = k.replace(/[（(][^）)]*[）)]/g, '');
    k = k.replace(/[，,。；;：:]+$/, '');
    k = k.replace(/句$/, '');
    return k.trim();
  }
  function parseNotes(text) {
    var lines = String(text || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    var entries = [];
    function addLine(line) {
      var starts = [0];
      for (var i = 0; i < line.length; i++) {
        if (line[i] !== '：' && line[i] !== ':') continue;
        var prev = starts[starts.length - 1];
        var before = line.slice(prev, i);
        var boundary = Math.max(before.lastIndexOf('。'), before.lastIndexOf('；'), before.lastIndexOf('！'), before.lastIndexOf('？'));
        var ks = prev + boundary + 1;
        var key = line.slice(ks, i).trim().replace(/^[”’]+/, '');
        if (ks > prev && key && key.length <= 20 && !/[，。；、！？《》“”"'（）()]/.test(key)) {
          starts.push(ks);
        }
      }
      var segs = [];
      for (var s = 0; s < starts.length; s++) {
        var end = s + 1 < starts.length ? starts[s + 1] : line.length;
        var seg = line.slice(starts[s], end).trim();
        if (seg) segs.push(seg);
      }
      segs.forEach(function (seg) {
        var m = seg.match(/^(.{1,20}?)[：:]\s*(.*)$/);
        if (m) {
          var key = cleanNoteKey(m[1]);
          if (key && key.indexOf('一作') === -1) {
            entries.push({ key: key, body: m[2], line: seg });
            return;
          }
        }
        if (entries.length) {
          entries[entries.length - 1].body += seg;
          entries[entries.length - 1].line += seg;
        } else {
          entries.push({ key: '', body: seg, line: seg });
        }
      });
    }
    lines.forEach(addLine);
    return entries;
  }
  function noteKeys(entries) {
    var stop = '之其而以于也乃则者所为与不无有一二三四五六七八九十';
    var out = [];
    entries.forEach(function (e, i) {
      if (!e.key) return;
      var parts = e.key.split(/[、，,；;]/).map(function (x) { return x.trim(); }).filter(Boolean);
      parts.forEach(function (raw) {
        var k = raw.replace(/[\s，。；：、！？]/g, '');
        if (!k || k.length > 12) return;
        if (k.length === 1 && stop.indexOf(k) !== -1) return;
        out.push({ k: k, i: i });
      });
    });
    out.sort(function (a, b) { return b.k.length - a.k.length; });
    return out;
  }
  function notesHTML(p, terms) {
    if (!p.notes) return '<p class="empty">暂无内容</p>';
    var entries = parseNotes(p.notes);
    return entries.map(function (e, i) {
      var head = e.key ? '<span class="note-key">' + highlight(e.key, terms) + '</span>：' : '';
      return '<div class="note-entry" id="note-' + i + '">' + head + highlight(e.body, terms) + '</div>';
    }).join('');
  }
  function cleanTransText(text) {
    var t = String(text || '').replace(/\r/g, '');
    t = t.split(/\n?\s*(?:注\s*[：:]|注解\s*\d*|注\s*\d+\s*[、.．:])/)[0];
    t = t.split(/\n\s*(?:英文|英语|English)\s*[:：]?\s*\n/i)[0];
    t = t.replace(/[（(][^）)]*(?:此句|本句|指|喻|一作|通|即|意为)[^）)]*[）)]/g, '');
    var lines = t.split(/\n+/).filter(function (line) {
      if (/^\s*(?:英文|英语|英译|English)\s*[:：]?\s*$/i.test(line)) return false;
      return !/[A-Za-z]{3,}/.test(line);
    });
    return lines.join('\n').trim();
  }
  function splitPreface(p) {
    var content = String(p.content || '');
    var trans = cleanTransText(p.translation);
    if (!PREFACE_IDS[Number(p.id)]) {
      return { preface: '', poem: content, transPreface: '', transPoem: trans };
    }
    var cLines = content.split(/\n/);
    var first = (cLines.shift() || '').trim();
    var poem = cLines.join('\n').trim();
    if (!poem) return { preface: '', poem: content, transPreface: '', transPoem: trans };
    var tLines = trans.split(/\n/);
    var transFirst = (tLines.shift() || '').trim();
    var transPoem = tLines.join('\n').trim();
    return { preface: first, poem: poem, transPreface: transFirst, transPoem: transPoem };
  }
  function sourceUnits(text) {
    var cleaned = String(text || '').replace(/[（(][^）)]*(?:一作|通|：)[^）)]*[）)]/g, '');
    return splitSentences(cleaned).map(function (x) { return x.trim(); }).filter(function (x) {
      return /[\u4e00-\u9fa5]/.test(x);
    });
  }
  function translationUnits(text) {
    return splitSentences(text || '').map(function (x) { return x.trim(); }).filter(function (x) {
      return /[\u4e00-\u9fa5]/.test(x);
    });
  }
  var ALIGN_STOP = '之其而以于也乃则者所为与不无有一二三四五六七八九十人天日月山水风花春秋夜君我何时来去上下中长白青红金玉此彼是非如若且但更又已未可能应须莫独空相思望行见闻知心身手目口耳头面前后左右东西南北里外间边尽满深浅高低远近多少新旧老少好恶生死别离归出入开合起落飞回流照明暗清浊寒暖冷热香臭声色光影梦魂泪酒诗书剑马车辆舟船楼台城关塞江河湖海云雨雪霜露烟霞林树草叶枝根';
  function charSet(text) {
    var set = {};
    var chars = String(text || '').match(/[\u4e00-\u9fa5]/g) || [];
    chars.forEach(function (ch) {
      if (ALIGN_STOP.indexOf(ch) === -1) set[ch] = 1;
    });
    return set;
  }
  function setOverlap(a, b) {
    var n = 0;
    for (var k in a) if (b[k]) n++;
    var denom = Math.sqrt(Object.keys(a).length * Object.keys(b).length);
    return denom ? n / denom : 0;
  }
  function alignPairs(src, dst) {
    if (!src.length || !dst.length) return [];
    if (dst.length < src.length) {
      var grouped = [];
      for (var j = 0; j < dst.length; j++) {
        var a = Math.round(j * src.length / dst.length);
        var b = Math.round((j + 1) * src.length / dst.length);
        if (b <= a) b = a + 1;
        grouped.push(src.slice(a, b).join(''));
      }
      return grouped.map(function (line, i) { return { src: line, dst: dst[i] }; });
    }
    var S = src.length, T = dst.length;
    var srcSets = src.map(charSet);
    var dstSets = dst.map(charSet);
    var scores = [];
    var pref = [];
    for (var i = 0; i < S; i++) {
      scores[i] = [];
      pref[i] = [0];
      for (var j = 0; j < T; j++) {
        scores[i][j] = setOverlap(srcSets[i], dstSets[j]);
        pref[i][j + 1] = pref[i][j] + scores[i][j];
      }
    }
    var NEG = -1e9;
    var dp = [];
    var back = [];
    for (var d = 0; d <= S; d++) {
      dp[d] = new Array(T + 1).fill(NEG);
      back[d] = new Array(T + 1).fill(0);
    }
    dp[0][0] = 0;
    var avg = T / S;
    for (var line = 1; line <= S; line++) {
      for (var k = line; k <= T; k++) {
        for (var prev = line - 1; prev < k; prev++) {
          if (dp[line - 1][prev] === NEG) continue;
          var groupSize = k - prev;
          var penalty = 0.04 * Math.pow(groupSize - avg, 2);
          var val = dp[line - 1][prev] + (pref[line - 1][k] - pref[line - 1][prev]) - penalty;
          if (val > dp[line][k]) {
            dp[line][k] = val;
            back[line][k] = prev;
          }
        }
      }
    }
    if (dp[S][T] === NEG) {
      var equal = [];
      for (var q = 0; q < S; q++) {
        var s0 = Math.round(q * T / S);
        var e0 = Math.round((q + 1) * T / S);
        if (e0 <= s0) e0 = s0 + 1;
        equal.push({ src: src[q], dst: dst.slice(s0, e0).join('') });
      }
      return equal;
    }
    var cuts = [];
    var cur = T;
    for (var lineNo = S; lineNo >= 1; lineNo--) {
      var p = back[lineNo][cur];
      cuts.push({ a: p, b: cur });
      cur = p;
    }
    cuts.reverse();
    return cuts.map(function (c, i) { return { src: src[i], dst: dst.slice(c.a, c.b).join('') }; });
  }
  function getTranslationPairs(p) {
    var sp = splitPreface(p);
    var trans = sp.transPoem || '';
    if (!trans) return { pairs: [], extra: '' };
    var extra = '';
    var em = trans.split(/\n?\s*韵译\s*\n?/);
    if (em.length > 1) {
      trans = em[0];
      extra = cleanTransText(em.slice(1).join('\n'));
      if (!trans.trim()) {
        trans = extra;
        extra = '';
      }
    }
    trans = trans.replace(/^\s*译文\s*[:：]?\s*/, '');
    var lines = splitPoemUnits(sp.poem);
    var units = translationUnits(trans);
    var pairs = [];
    if (lines.length && units.length) {
      if (units.length < lines.length) {
        for (var g = 0; g < units.length; g++) {
          var a = Math.round(g * lines.length / units.length);
          var b = Math.round((g + 1) * lines.length / units.length);
          if (b <= a) b = a + 1;
          pairs.push({ src: lines.slice(a, b).join(''), dst: units[g] });
        }
      } else {
        var counts = lines.map(function () { return Math.floor(units.length / lines.length); });
        var order = lines.map(function (line, i) {
          return { i: i, len: line.replace(/\s/g, '').length };
        }).sort(function (x, y) { return y.len - x.len || x.i - y.i; });
        var remainder = units.length % lines.length;
        for (var e = 0; e < remainder; e++) counts[order[e].i]++;
        var di = 0;
        lines.forEach(function (line, li) {
          var dst = units.slice(di, di + counts[li]).join('');
          di += counts[li];
          if (dst) pairs.push({ src: line, dst: dst });
        });
      }
    }
    return { pairs: pairs, extra: extra };
  }
  function prefaceHTML(p, terms, showTrans) {
    var sp = splitPreface(p);
    if (!sp.preface) return '';
    var html = '<div class="poem-preface"><span class="preface-label">序</span><p>' + highlight(sp.preface, terms) + '</p>';
    if (showTrans && sp.transPreface) {
      html += '<div class="preface-trans">' + highlight(sp.transPreface, terms) + '</div>';
    }
    return html + '</div>';
  }
  function bilingualHTML(p, terms) {
    var sp0 = splitPreface(p);
    var normal = '<div class="poem-text" id="poemText">' + splitPoemUnits(sp0.poem || '').map(function (s) {
      return '<span class="sentence">' + highlight(s, terms) + '</span>';
    }).join('') + '</div>';
    var tr = getTranslationPairs(p);
    if (!tr.pairs.length) return normal + '<div class="bi-empty">暂无译文</div>';
    var html = '<div class="bilingual" id="poemText"><div class="bi-label">逐 句 译 文</div>';
    tr.pairs.forEach(function (pair) {
      html += '<div class="bi-unit"><div class="bi-src">' + highlight(pair.src, terms) + '</div>' +
        '<div class="bi-dst">' + highlight(pair.dst, terms) + '</div></div>';
    });
    if (tr.extra) {
      html += '<div class="bi-extra"><span>韵译</span>' + highlight(tr.extra, terms) + '</div>';
    }
    return html + '</div>';
  }
  function applyNoteHighlights(entries) {
    var root = document.getElementById('poemText');
    if (!root) return;
    var chars = Array.prototype.slice.call(root.querySelectorAll('.char')).filter(function (el) {
      return !el.closest('.bi-dst') && !el.closest('.bi-label');
    });
    if (!chars.length) return;
    var keys = noteKeys(entries);
    if (!keys.length) return;
    for (var i = 0; i < chars.length; i++) {
      if (chars[i].classList.contains('note-word')) continue;
      for (var k = 0; k < keys.length; k++) {
        var key = keys[k].k;
        if (i + key.length > chars.length) continue;
        var s = '';
        for (var j = 0; j < key.length; j++) s += chars[i + j].textContent;
        if (s === key) {
          for (var m = 0; m < key.length; m++) {
            chars[i + m].classList.add('note-word');
            chars[i + m].setAttribute('data-note', keys[k].i);
          }
          i += key.length - 1;
          break;
        }
      }
    }
  }
  function clearNoteHighlights() {
    var root = document.getElementById('poemText');
    if (!root) return;
    root.querySelectorAll('.note-word').forEach(function (el) {
      el.classList.remove('note-word');
      el.removeAttribute('data-note');
    });
  }
  function applyCharSpans() {
    if (!Object.keys(DICT).length) return;
    var root = document.getElementById('poemText');
    if (!root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var parent = node.parentNode;
      if (!parent || parent.nodeType !== 1) return;
      if (parent.closest('.bi-dst, .bi-label, .bi-extra, .line-note, .char, .note-word, input, textarea')) return;
      var text = node.nodeValue || '';
      if (!/[\u4e00-\u9fa5]/.test(text)) return;
      var frag = document.createDocumentFragment();
      var buf = '';
      for (var i = 0; i < text.length; i++) {
        var ch = text[i];
        if (/[\u4e00-\u9fa5]/.test(ch)) {
          if (buf) { frag.appendChild(document.createTextNode(buf)); buf = ''; }
          var span = document.createElement('span');
          span.className = 'char';
          span.setAttribute('data-char', ch);
          span.textContent = ch;
          frag.appendChild(span);
        } else {
          buf += ch;
        }
      }
      if (buf) frag.appendChild(document.createTextNode(buf));
      parent.replaceChild(frag, node);
    });
    var hint = document.getElementById('dictHint');
    if (hint) {
      hint.hidden = false;
      hint.textContent = '点击或长按任意字可查字典';
    }
  }
  function applyCloze() {
    var root = document.getElementById('poemText');
    if (!root) return;
    var seed = (Number((findPoem(parseHash().id) || {}).id) || 1) * 9301 + 49297;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    var total = 0;
    nodes.forEach(function (node) {
      var parent = node.parentNode;
      if (!parent || (parent.classList && parent.classList.contains('note-word'))) return;
      if (parent.closest && parent.closest('.line-note')) return;
      var text = node.nodeValue || '';
      if (!/[\u4e00-\u9fa5]/.test(text)) return;
      var frag = document.createDocumentFragment();
      var buf = '';
      for (var i = 0; i < text.length; i++) {
        var ch = text[i];
        if (/[\u4e00-\u9fa5]/.test(ch) && rnd() < 0.34) {
          if (buf) { frag.appendChild(document.createTextNode(buf)); buf = ''; }
          var input = document.createElement('input');
          input.className = 'cloze-input';
          input.type = 'text';
          input.maxLength = 1;
          input.setAttribute('data-answer', ch);
          input.setAttribute('aria-label', '填空');
          input.autocomplete = 'off';
          frag.appendChild(input);
          total++;
        } else {
          buf += ch;
        }
      }
      if (buf) frag.appendChild(document.createTextNode(buf));
      parent.replaceChild(frag, node);
    });
    if (total === 0) {
      // fallback: blank every 6th character
      var textNode = root.firstChild;
      if (textNode && textNode.nodeValue) {
        var s = textNode.nodeValue;
        var out = '';
        for (var j = 0; j < s.length; j++) {
          if (j % 6 === 0 && /[\u4e00-\u9fa5]/.test(s[j])) out += '[[[' + s[j] + ']]]';
          else out += s[j];
        }
        root.textContent = out;
      }
    }
    var first = root.querySelector('.cloze-input');
    if (first) first.focus({ preventScroll: true });
  }
  function checkCloze() {
    var inputs = app.querySelectorAll('.cloze-input');
    var right = 0;
    inputs.forEach(function (inp) {
      var ok = inp.value.trim() === inp.getAttribute('data-answer');
      inp.classList.toggle('correct', ok);
      inp.classList.toggle('wrong', !!inp.value.trim() && !ok);
      if (ok) right++;
    });
    var score = document.getElementById('clozeScore');
    if (score) score.textContent = '已填对 ' + right + ' / ' + inputs.length;
  }
  function showCloze() {
    app.querySelectorAll('.cloze-input').forEach(function (inp) {
      inp.value = inp.getAttribute('data-answer');
      inp.classList.add('correct');
      inp.classList.remove('wrong');
    });
    var score = document.getElementById('clozeScore');
    if (score) score.textContent = '已显示全部答案';
  }
  function clearCloze() {
    app.querySelectorAll('.cloze-input').forEach(function (inp) {
      inp.value = '';
      inp.classList.remove('correct', 'wrong');
    });
    var score = document.getElementById('clozeScore');
    if (score) score.textContent = '';
  }
  function toggleCloze() {
    state.cloze = !state.cloze;
    state.panel = '';
    renderDetail(parseHash().id);
  }

  function closeDictPop() {
    var old = document.querySelector('.dict-pop');
    if (old) old.remove();
  }

  function showDictPop(target) {
    var ch = target.getAttribute('data-char');
    var entry = DICT[ch];
    closeDictPop();
    var pinyin = entry ? (entry.p || '') : '';
    var meta = [];
    if (entry && entry.r) meta.push('部首 ' + entry.r);
    if (entry && entry.s) meta.push(entry.s + ' 画');
    if (entry && entry.o) meta.push('旧字 ' + entry.o);
    var def = '<p>暂无释义</p>';
    if (entry && entry.e) {
      var paras = entry.e.split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
      def = paras.length ? paras.map(function (x) { return '<p>' + escapeHtml(x) + '</p>'; }).join('') : def;
    }
    var pop = document.createElement('div');
    pop.className = 'dict-pop';
    pop.innerHTML = '<div class="dict-head"><div class="dict-char">' + escapeHtml(ch) + '</div>' +
      '<div class="dict-headinfo"><div class="dict-pinyin">' + escapeHtml(pinyin) + '</div>' +
      '<div class="dict-meta">' + escapeHtml(meta.join(' · ')) + '</div></div>' +
      '<button type="button" class="dict-x" aria-label="关闭">×</button></div>' +
      '<div class="dict-def">' + def + '</div>' +
      '<div class="dict-close">点击任意处关闭</div>';
    document.body.appendChild(pop);
    var r = target.getBoundingClientRect();
    var width = Math.min(340, window.innerWidth - 20);
    pop.style.width = width + 'px';
    var left = r.left + r.width / 2 - width / 2;
    left = Math.max(10, Math.min(left, window.innerWidth - width - 10));
    pop.style.left = left + 'px';
    var ph = pop.offsetHeight;
    var top = r.bottom + 10;
    if (top + ph > window.innerHeight - 10) top = Math.max(10, r.top - ph - 10);
    pop.style.top = top + 'px';
    pop.addEventListener('click', function () { closeDictPop(); });
  }

  function renderDetail(id) {
    if (!window.XINHUA_DICT) {
      loadAsset('/tools/poem/assets/3-e3afd25ca8cc.js').then(function() { DICT = window.XINHUA_DICT; if (String(parseHash().id) === String(id)) renderDetail(id); }).catch(function() { alert('字典加载失败，请重新打开诗词'); });
    }

    if (travelChart) { travelChart.dispose(); travelChart = null; }
    var p = findPoem(id);
    if (!p) {
      app.innerHTML = '<div class="empty-state"><strong>没有找到这首诗</strong><a href="' + listHash() + '">返回列表</a></div>';
      return;
    }
    var terms = getTerms();
    var st = getStatus(p.id);
    var favored = isFav(p.id);
    var poet = POETS[p.author] || null;
    if (state.poetTab === 'timeline' && !(poet && Array.isArray(poet.timeline) && poet.timeline.length)) state.poetTab = 'intro';
    if (state.poetTab === 'travel' && !(poet && Array.isArray(poet.travel) && poet.travel.length)) state.poetTab = 'intro';

    var notes = notesHTML(p, terms);
    var appr = p.appreciation ? '<div class="aux-text appreciation-text">' + auxParagraphs(p.appreciation, terms) + '</div>' : '<p class="empty">暂无内容</p>';
    if (p.background) {
      appr += '<div class="aux-sub"><div class="aux-sub-title">创作背景</div><div class="aux-text">' + auxParagraphs(p.background, terms) + '</div></div>';
    }
    if (p.era_context) {
      appr += '<div class="aux-sub"><div class="aux-sub-title">时代背景</div><div class="aux-text">' + auxParagraphs(p.era_context, terms) + '</div></div>';
    }

    var sp = splitPreface(p);
    var sentences = splitPoemUnits(sp.poem || '').map(function (s) {
      return '<span class="sentence">' + poemLineHTML(s, terms) + '</span>';
    }).join('');

    var html = '';
    html += '<div class="detail-top"><a class="back-link" href="' + listHash() + '">← 返回列表</a>';
    html += '<div class="detail-status"><button type="button" class="export-btn" data-action="export-poem">⇩ 下载</button><button type="button" class="fav-btn' + (favored ? ' on' : '') + '" data-action="fav" data-id="' + p.id + '" aria-label="' + (favored ? '取消收藏' : '收藏') + '">' + (favored ? '★ 已收藏' : '☆ 收藏') + '</button>';
    html += '<select id="detailStatus" aria-label="背诵状态">';
    html += '<option value="none"' + (st === 'none' ? ' selected' : '') + '>未背</option>';
    html += '<option value="learning"' + (st === 'learning' ? ' selected' : '') + '>在背</option>';
    html += '<option value="known"' + (st === 'known' ? ' selected' : '') + '>已会背</option>';
    html += '</select></div></div>';

    html += '<article class="poem-hero"><h1 class="poem-title">' + highlight(p.title, terms) + '</h1>';
    html += '<div class="poem-meta"><button type="button" class="author-link" data-action="poet">' + highlight(p.author, terms) + '</button>';
    html += '<span>〔' + escapeHtml(p.dynasty || '唐代') + '〕</span><span>·</span><span>' + escapeHtml(p.form || '') + '</span></div>';
    html += '<div class="poem-tags"><span>' + escapeHtml(p.theme || '其他') + '</span><span>共 ' + (sp.poem || '').replace(/\s/g, '').length + ' 字</span></div>';

    html += '<div class="circle-actions">' +
      circleBtn('translation', '译', state.panel === 'translation') +
      circleBtn('notes', '注', state.panel === 'notes') +
      circleBtn('appreciation', '赏', state.panel === 'appreciation') +
      '<button type="button" class="circle-btn' + (state.cloze ? ' active' : '') + '" data-action="cloze" aria-pressed="' + state.cloze + '" aria-label="默写填空">背</button>' +
      '</div>';

    if (state.panel === 'translation' && !state.cloze) {
      html += prefaceHTML(p, terms, true);
      html += bilingualHTML(p, terms);
    } else {
      html += prefaceHTML(p, terms, false);
      html += '<div class="poem-text" id="poemText">' + sentences + '</div>';
    }
    if (Object.keys(DICT).length) html += '<div class="dict-hint" id="dictHint">点击或长按任意字可查字典</div>';

    html += '<div class="cloze-bar"' + (state.cloze ? '' : ' hidden') + '>' +
      '<button type="button" class="text-btn" data-action="cloze-check">检查</button>' +
      '<button type="button" class="text-btn ghost" data-action="cloze-show">显示答案</button>' +
      '<button type="button" class="text-btn ghost" data-action="cloze-clear">清空</button>' +
      '<button type="button" class="text-btn ghost" data-action="cloze">退出默写</button>' +
      '<span id="clozeScore"></span></div>';
    if (state.cloze) html += '<div class="cloze-hint">按原文默写空格中的字，检查后绿色为对、红色为错。</div>';

    html += '</article>';

    html += '<div class="accordions">';
    html += accPanel('notes', '注 释', notes, state.panel === 'notes');
    html += accPanel('appreciation', '赏 析', appr, state.panel === 'appreciation');
    html += '</div>';

    html += '<section class="poet-panel" id="poetPanel"' + (state.poetTab !== 'intro' ? '' : ' hidden') + '><div class="poet-name">' + highlight(p.author, terms) + '</div>' + poetHTML(p, terms) +
      '<div style="margin-top:.8rem"><button type="button" class="text-btn" data-action="author-all" data-author="' + escapeHtml(p.author) + '">查看' + escapeHtml(p.author) + '的全部作品 →</button></div></section>';
    html += '<div class="detail-footer"><span>数据来源：' + escapeHtml(p.source || 'chinese-gushiwen') + '</span><button type="button" class="text-btn ghost" data-action="top">回到顶部</button></div>';
    html += '<div class="source-note">' + (p.notes_source === 'pdf-ocr' || p.appreciation_source === 'pdf-ocr' ? '部分注评来自 PDF 注评本（OCR 校对）' : '') + '</div>';

    app.innerHTML = html;
    if (state.cloze) applyCloze();
    applyCharSpans();
    if (state.panel === 'notes' && p.notes && !state.cloze) applyNoteHighlights(parseNotes(p.notes));
    if (state.poetTab !== 'intro') setPoetTab(state.poetTab);
    if (new URLSearchParams((location.hash.split('?')[1] || '')).get('export') === '1') {
      setTimeout(openExportDialog, 0);
    }
  }

  function workChip(w) {
    var title = '《' + escapeHtml(w.title || '') + '》';
    if (w.inTang300 && w.poemId) {
      return '<a class="work-chip in300" href="' + poemHash(w.poemId) + '" title="唐诗三百首">' + title + '</a>';
    }
    return '<span class="work-chip' + (w.inTang300 ? ' in300' : ' ext') + '" title="' + (w.inTang300 ? '唐诗三百首' : '唐诗三百首之外') + '">' + title + '</span>';
  }
  function worksRail(poet) {
    var works = Array.isArray(poet.works) ? poet.works : [];
    if (!works.length) return '';
    return '<div class="works-rail"><span class="works-label">代表作品</span><span class="works-list">' +
      works.map(workChip).join('') + '</span><span class="works-note">红字为《唐诗三百首》篇目</span></div>';
  }
  function timelineHTML(poet, terms) {
    var list = Array.isArray(poet.timeline) ? poet.timeline : [];
    if (!list.length) return '<div class="poet-empty">暂无年谱数据。</div>';
    var html = '<ol class="timeline">';
    list.forEach(function (t) {
      var rp = t.relatedPoemId ? findPoem(t.relatedPoemId) : null;
      var works = Array.isArray(t.works) ? t.works : [];
      var hasRelatedWork = works.some(function (w) { return String(w.poemId || '') === String(t.relatedPoemId || ''); });
      html += '<li class="timeline-item"><div class="timeline-year">' + escapeHtml(t.year || '') + '</div>' +
        '<div class="timeline-event">' + highlight(t.event || '', terms) + '</div>' +
        '<div class="timeline-meta">' + (t.age ? t.age + ' 岁' : '') +
        (t.location ? ' · ' + highlight(t.location, terms) : '') + '</div>' +
        (rp && !hasRelatedWork ? '<a class="timeline-poem" href="' + poemHash(rp.id) + '">《' + escapeHtml(rp.title) + '》 →</a>' : '') +
        (works.length ? '<div class="timeline-works">' + works.map(workChip).join('') + '</div>' : '') +
        '</li>';
    });
    return html + '</ol>';
  }

  function poetHTML(p, terms) {
    var poet = POETS[p.author];
    if (!poet) return '<p class="empty">暂无内容</p>';
    var simple = poet.simpleIntro ? '<div class="poet-simple">' + highlight(poet.simpleIntro, terms) + '</div>' : '<p class="empty">暂无内容</p>';
    var details = '';
    var di = poet.detailIntro && typeof poet.detailIntro === 'object' ? poet.detailIntro : {};
    Object.keys(di).forEach(function (k) {
      if (!di[k]) return;
      details += '<details><summary>' + escapeHtml(k) + '</summary><div class="aux-text">' + auxParagraphs(String(di[k]), terms) + '</div></details>';
    });
    var hasTimeline = Array.isArray(poet.timeline) && poet.timeline.length > 0;
    var hasTravel = Array.isArray(poet.travel) && poet.travel.length > 0;
    if (!hasTimeline && !hasTravel) return simple + (details ? '<div class="poet-details">' + details + '</div>' : '');

    var tab = ['intro', 'timeline', 'travel'].indexOf(state.poetTab) !== -1 ? state.poetTab : 'intro';
    if (tab === 'timeline' && !hasTimeline) tab = 'intro';
    if (tab === 'travel' && !hasTravel) tab = 'intro';
    var html = '<div class="poet-tabs" role="tablist">';
    html += '<button type="button" class="poet-tab' + (tab === 'intro' ? ' active' : '') + '" data-action="poet-tab" data-tab="intro" role="tab">简 介</button>';
    if (hasTimeline) html += '<button type="button" class="poet-tab' + (tab === 'timeline' ? ' active' : '') + '" data-action="poet-tab" data-tab="timeline" role="tab">年 谱</button>';
    if (hasTravel) html += '<button type="button" class="poet-tab' + (tab === 'travel' ? ' active' : '') + '" data-action="poet-tab" data-tab="travel" role="tab">行 迹 图</button>';
    html += '</div>';
    html += worksRail(poet);
    html += '<div class="poet-tab-panel" data-poet-panel="intro"' + (tab === 'intro' ? '' : ' hidden') + '>' + simple +
      (details ? '<div class="poet-details">' + details + '</div>' : '') + '</div>';
    if (hasTimeline) {
      html += '<div class="poet-tab-panel" data-poet-panel="timeline"' + (tab === 'timeline' ? '' : ' hidden') + '>' + timelineHTML(poet, terms) + '</div>';
    }
    if (hasTravel) {
      html += '<div class="poet-tab-panel" data-poet-panel="travel"' + (tab === 'travel' ? '' : ' hidden') + '>' +
        '<div id="travelMap" class="travel-map" role="img" aria-label="诗人行迹地图"></div>' +
        '<div id="travelInfo" class="travel-info">点击地图上的地点，查看在此地所作的诗篇。</div></div>';
    }
    return html;
  }

  var travelChart = null;

  function showTravelInfo(tr) {
    var info = document.getElementById('travelInfo');
    if (!info) return;
    var html = '<strong>' + escapeHtml(tr.name) + (tr.year ? ' · ' + escapeHtml(tr.year) : '') + '</strong>';
    var ids = Array.isArray(tr.poemIds) ? tr.poemIds : [];
    if (ids.length) {
      html += '<div class="travel-poi-list">';
      ids.forEach(function (id) {
        var poem = findPoem(id);
        if (poem) html += '<a href="' + poemHash(poem.id) + '">《' + escapeHtml(poem.title) + '》</a>';
      });
      html += '</div>';
    } else {
      html += '<div>此地暂无关联诗作。</div>';
    }
    if (Array.isArray(tr.lines) && tr.lines.length) {
      html += '<div>' + tr.lines.map(function (x) { return escapeHtml(x); }).join('<br>') + '</div>';
    }
    var works = Array.isArray(tr.works) ? tr.works : [];
    if (works.length) {
      html += '<div class="travel-works">' + works.map(workChip).join('') + '</div>';
    }
    info.innerHTML = html;
  }

  function renderTravelMap(author) {
    var el = document.getElementById('travelMap');
    if (!el) return;
    var poet = POETS[author] || {};
    var travel = Array.isArray(poet.travel) ? poet.travel.slice().sort(function (a, b) {
      return Number(a.order || 0) - Number(b.order || 0);
    }) : [];
    if (!travel.length) {
      el.innerHTML = '<div class="travel-empty">暂无行迹数据。</div>';
      return;
    }
    if (!window.echarts || !window.CHINA_GEOJSON) {
      el.textContent = '正在加载行迹地图…';
      Promise.all([loadAsset('/tools/poem/assets/0-c336c1b4cac2.js'), loadAsset('/tools/poem/assets/1-f806d16bccb0.js')]).then(function() { if (document.getElementById('travelMap') === el) renderTravelMap(author); }).catch(function() { el.textContent = '地图加载失败，点击重试'; el.onclick = function() { el.onclick = null; renderTravelMap(author); }; });
      return;
    }
    if (travelChart) { travelChart.dispose(); travelChart = null; }
    if (!window.__chinaMapRegistered) {
      echarts.registerMap('china', window.CHINA_GEOJSON);
      window.__chinaMapRegistered = true;
    }
    travelChart = echarts.init(el);
    var points = [];
    var segments = [];
    travel.forEach(function (tr, i) {
      points.push({ name: tr.name, value: [Number(tr.lng), Number(tr.lat)], tr: tr });
      if (i > 0) {
        var prev = travel[i - 1];
        segments.push({ coords: [[Number(prev.lng), Number(prev.lat)], [Number(tr.lng), Number(tr.lat)]] });
      }
    });
    travelChart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: '#fffefb',
        borderColor: '#e4dac6',
        textStyle: { color: '#3f3a33', fontSize: 12 },
        formatter: function (params) {
          var tr = params.data && params.data.tr;
          if (!tr) return params.name || '';
          return '<strong>' + escapeHtml(tr.name) + (tr.year ? ' · ' + escapeHtml(tr.year) : '') + '</strong>';
        }
      },
      geo: {
        map: 'china',
        roam: true,
        zoom: 1.5,
        center: [109.5, 33.2],
        itemStyle: { areaColor: '#f7f1e4', borderColor: '#d8cbb5', borderWidth: 0.8 },
        emphasis: { itemStyle: { areaColor: '#efe4cf' }, label: { show: false } },
        label: { show: false }
      },
      series: [
        {
          type: 'lines',
          coordinateSystem: 'geo',
          zlevel: 1,
          effect: { show: true, period: 4, trailLength: 0.25, symbol: 'circle', symbolSize: 2 },
          lineStyle: { color: '#b24b3d', width: 1.2, opacity: 0.55, curveness: 0.16 },
          data: segments
        },
        {
          type: 'effectScatter',
          coordinateSystem: 'geo',
          zlevel: 2,
          rippleEffect: { brushType: 'stroke', scale: 2.2 },
          symbolSize: 8,
          itemStyle: { color: '#9e3d32' },
          label: {
            show: false, position: 'right', formatter: '{b}',
            fontFamily: 'sans-serif', fontSize: 10, color: '#6b5e4e'
          },
          emphasis: {
            label: { show: true, position: 'right', formatter: '{b}', fontSize: 11, color: '#6b5e4e' }
          },
          data: points
        }
      ]
    });
    travelChart.on('click', function (params) {
      if (params && params.data && params.data.tr) showTravelInfo(params.data.tr);
    });
  }

  function renderGuidePage() {
    if (travelChart) { travelChart.dispose(); travelChart = null; }
    if (!GUIDE) {
      app.innerHTML = '<div class="empty-state"><strong>名著介绍数据未加载</strong>请确认 data/guide.json 已生成到 js/data.js。</div>';
      return;
    }
    var g = GUIDE;
    var html = '<section class="page-head"><h1>名著介绍</h1><p>唐 诗 三 百 首 · 给 初 中 生 的 阅 读 地 图</p></section>';
    html += '<div class="guide-hero"><div class="guide-hero-text"><div class="guide-kicker">一部流传两百六十余年的唐诗选本</div>' +
      '<h2>' + escapeHtml(g.title) + '</h2><p>' + escapeHtml(g.lead) + '</p></div>' +
      '<div class="guide-meta">';
    (g.meta || []).forEach(function (m) {
      html += '<div class="guide-meta-item"><span>' + escapeHtml(m.label) + '</span><strong>' + escapeHtml(m.value) + '</strong></div>';
    });
    html += '</div></div>';

    html += '<div class="guide-toc" role="navigation" aria-label="名著介绍目录">';
    (g.sections || []).forEach(function (s) {
      html += '<button type="button" data-action="guide-scroll" data-target="guide-' + escapeHtml(s.id) + '">' + escapeHtml(s.title) + '</button>';
    });
    html += '<button type="button" data-action="guide-scroll" data-target="guide-faq">常见问题</button></div>';

    html += '<article class="guide-article">';
    (g.sections || []).forEach(function (s) {
      html += '<section class="guide-section" id="guide-' + escapeHtml(s.id) + '"><h3>' + escapeHtml(s.title) + '</h3>';
      (s.paragraphs || []).forEach(function (p) { html += '<p>' + escapeHtml(p) + '</p>'; });
      if (s.kind === 'tags' && s.tags) {
        html += '<div class="guide-tags">' + s.tags.map(function (t) { return '<span>' + escapeHtml(t) + '</span>'; }).join('') + '</div>';
      }
      (s.paragraphs2 || []).forEach(function (p) { html += '<p>' + escapeHtml(p) + '</p>'; });
      if (s.kind === 'steps' && s.steps) {
        html += '<div class="guide-steps">';
        s.steps.forEach(function (st, i) {
          html += '<div class="guide-step"><span class="guide-num">' + (i + 1) + '</span><h4>' + escapeHtml(st.title) + '</h4><p>' + escapeHtml(st.body) + '</p></div>';
        });
        html += '</div>';
      }
      if (s.kind === 'plan' && s.plan) {
        html += '<div class="guide-table-wrap"><table class="guide-table"><thead><tr><th>周次</th><th>重点</th><th>精读</th><th>任务</th></tr></thead><tbody>';
        s.plan.forEach(function (r) {
          html += '<tr><td>' + escapeHtml(r.week) + '</td><td>' + escapeHtml(r.focus) + '</td><td>' + escapeHtml(r.count) + '</td><td>' + escapeHtml(r.task) + '</td></tr>';
        });
        html += '</tbody></table></div>';
      }
      if (s.kind === 'toolcards' && s.tools) {
        html += '<div class="guide-tools">';
        s.tools.forEach(function (t) {
          html += '<div class="guide-tool"><h4>' + escapeHtml(t.title) + '</h4><p>' + escapeHtml(t.body) + '</p></div>';
        });
        html += '</div>';
      }
      if (s.kind === 'links' && s.links) {
        html += '<div class="guide-links">';
        s.links.forEach(function (l) {
          html += '<a href="' + escapeHtml(l.href) + '"><strong>' + escapeHtml(l.label) + '</strong><span>' + escapeHtml(l.note) + '</span></a>';
        });
        html += '</div>';
      }
      html += '</section>';
    });

    html += '<section class="guide-section" id="guide-faq"><h3>常见问题</h3><div class="guide-faq-list">';
    (g.faq || []).forEach(function (f) {
      html += '<details class="guide-faq"><summary>' + escapeHtml(f.q) + '</summary><p>' + escapeHtml(f.a) + '</p></details>';
    });
    html += '</div></section>';
    html += '</article>';
    html += '<div class="guide-back"><a class="back-link" href="#/list">← 返回检索</a></div>';
    app.innerHTML = html;
  }

  function setPoetTab(tab) {
    state.poetTab = tab;
    app.querySelectorAll('.poet-tab').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === tab);
    });
    app.querySelectorAll('.poet-tab-panel').forEach(function (el) {
      el.hidden = el.getAttribute('data-poet-panel') !== tab;
    });
    if (tab === 'travel') {
      var poem = findPoem(parseHash().id);
      if (poem) {
        setTimeout(function () {
          renderTravelMap(poem.author);
          if (travelChart) travelChart.resize();
        }, 0);
      }
    }
  }

  function poetsHash(name, tab) {
    return '#/poets?name=' + encodeURIComponent(name) + '&tab=' + encodeURIComponent(tab || 'timeline');
  }

  function renderPoetPage() {
    if (travelChart) { travelChart.dispose(); travelChart = null; }
    var name = HUB_POETS.indexOf(state.hubName) !== -1 ? state.hubName : '李白';
    var tab = ['intro', 'timeline', 'travel'].indexOf(state.hubTab) !== -1 ? state.hubTab : 'timeline';
    var poet = POETS[name] || {};
    var terms = [];
    var simple = poet.simpleIntro ? '<div class="poet-simple">' + highlight(poet.simpleIntro, terms) + '</div>' : '<p class="empty">暂无简介</p>';
    var details = '';
    var di = poet.detailIntro && typeof poet.detailIntro === 'object' ? poet.detailIntro : {};
    Object.keys(di).forEach(function (k) {
      if (!di[k]) return;
      details += '<details><summary>' + escapeHtml(k) + '</summary><div class="aux-text">' + auxParagraphs(String(di[k]), terms) + '</div></details>';
    });

    var html = '<section class="page-head"><h1>诗人介绍</h1><p>十 三 位 唐 代 诗 人 · 年 谱 · 行 迹 · 代 表 作</p></section>';
    html += '<div class="poet-hub">';
    html += '<aside class="hub-side"><div class="hub-side-title">十三位诗人</div>';
    HUB_POETS.forEach(function (n) {
      var p = POETS[n] || {};
      html += '<button type="button" class="hub-poet' + (n === name ? ' active' : '') + '" data-action="hub-poet" data-name="' + escapeHtml(n) + '">' +
        '<span class="hub-poet-name">' + escapeHtml(n) + '</span>' +
        '<span class="hub-poet-meta">' + (p.works ? p.works.length : 0) + ' 部代表作</span></button>';
    });
    html += '</aside>';
    html += '<main class="hub-main">';
    html += '<div class="hub-main-head"><div><h2>' + escapeHtml(name) + '</h2>' +
      '<div class="hub-main-sub">年谱 · 行迹 · 代表作品</div></div>' +
      '<a class="back-link" href="#/list">← 返回检索</a></div>';
    html += '<div class="poet-tabs">' +
      '<button type="button" class="poet-tab' + (tab === 'intro' ? ' active' : '') + '" data-action="hub-tab" data-tab="intro">简 介</button>' +
      '<button type="button" class="poet-tab' + (tab === 'timeline' ? ' active' : '') + '" data-action="hub-tab" data-tab="timeline">年 谱</button>' +
      '<button type="button" class="poet-tab' + (tab === 'travel' ? ' active' : '') + '" data-action="hub-tab" data-tab="travel">行 迹 图</button>' +
      '</div>';
    html += worksRail(poet);
    html += '<div class="hub-panel" data-hub-panel="intro"' + (tab === 'intro' ? '' : ' hidden') + '>' + simple +
      (details ? '<div class="poet-details">' + details + '</div>' : '') + '</div>';
    html += '<div class="hub-panel" data-hub-panel="timeline"' + (tab === 'timeline' ? '' : ' hidden') + '>' + timelineHTML(poet, terms) + '</div>';
    html += '<div class="hub-panel" data-hub-panel="travel"' + (tab === 'travel' ? '' : ' hidden') + '>' +
      '<div id="travelMap" class="travel-map" role="img" aria-label="诗人行迹地图"></div>' +
      '<div id="travelInfo" class="travel-info">点击地图上的地点，查看在此地所作的诗篇。</div></div>';
    html += '</main></div>';
    app.innerHTML = html;
    if (tab === 'travel') {
      setTimeout(function () {
        renderTravelMap(name);
        if (travelChart) travelChart.resize();
      }, 0);
    }
  }

  /* ---------------- interactions ---------------- */
  var suppressClick = false;
  var pressTimer = null;
  var pressTarget = null;
  var pressStartX = 0;
  var pressStartY = 0;
  var pressMoved = false;

  app.addEventListener('pointerdown', function (e) {
    var ch = e.target.closest ? e.target.closest('.char') : null;
    if (!ch || ch.closest('.note-word') || ch.closest('input,textarea')) return;
    if (e.button !== undefined && e.button !== 0) return;
    pressTarget = ch;
    pressMoved = false;
    pressStartX = e.clientX;
    pressStartY = e.clientY;
    clearTimeout(pressTimer);
    pressTimer = setTimeout(function () {
      if (pressMoved || !pressTarget) return;
      suppressClick = true;
      showDictPop(pressTarget);
      setTimeout(function () { suppressClick = false; }, 900);
    }, 480);
  });

  app.addEventListener('pointermove', function (e) {
    if (!pressTimer || !pressTarget) return;
    if (Math.abs(e.clientX - pressStartX) > 8 || Math.abs(e.clientY - pressStartY) > 8) {
      pressMoved = true;
      clearTimeout(pressTimer);
      pressTimer = null;
      pressTarget = null;
    }
  });

  app.addEventListener('pointerup', function () {
    clearTimeout(pressTimer);
    pressTimer = null;
    pressTarget = null;
  });
  app.addEventListener('pointercancel', function () {
    clearTimeout(pressTimer);
    pressTimer = null;
    pressTarget = null;
  });
  app.addEventListener('contextmenu', function (e) {
    if (e.target.closest && e.target.closest('.char')) e.preventDefault();
  });

  function setPanel(panel) {
    if (state.cloze) {
      state.cloze = false;
      state.panel = state.panel === panel ? '' : panel;
      renderDetail(parseHash().id);
      return;
    }
    var wasTranslation = state.panel === 'translation';
    state.panel = state.panel === panel ? '' : panel;
    if (panel === 'translation' || wasTranslation) {
      renderDetail(parseHash().id);
      return;
    }
    app.querySelectorAll('.circle-btn[data-panel]').forEach(function (b) {
      var on = b.getAttribute('data-panel') === state.panel;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on);
    });
    app.querySelectorAll('.acc-panel').forEach(function (el) {
      el.classList.toggle('open', el.getAttribute('data-acc') === state.panel);
    });
    clearNoteHighlights();
    applyCharSpans();
    if (state.panel === 'notes') {
      var poem = findPoem(parseHash().id);
      if (poem && poem.notes) applyNoteHighlights(parseNotes(poem.notes));
    }
  }

  app.addEventListener('submit', function (e) {
    if (e.target && e.target.id === 'searchForm') {
      e.preventDefault();
      var input = document.getElementById('q');
      var q = input ? input.value.trim() : '';
      state.q = q;
      resetLimit();
      var h = listHash();
      if (location.hash !== h) location.hash = h;
      if (parseHash().name === 'list') renderList();
    }
  });

  app.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'detailStatus') {
      var r = parseHash();
      if (r.name === 'detail') setStatus(r.id, e.target.value);
    } else if (e.target && e.target.id === 'favFile') {
      importFavorites(e.target.files && e.target.files[0]);
      e.target.value = '';
    }
  });

  app.addEventListener('click', function (e) {
    var noteWord = e.target.closest('.note-word');
    if (noteWord) {
      var idx = Number(noteWord.getAttribute('data-note'));
      if (state.panel !== 'notes') setPanel('notes');
      var entry = document.getElementById('note-' + idx);
      if (entry) {
        app.querySelectorAll('.note-entry.focus').forEach(function (x) { x.classList.remove('focus'); });
        entry.classList.add('focus');
        entry.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    var ch = e.target.closest ? e.target.closest('.char') : null;
    if (ch) {
      e.stopPropagation();
      if (suppressClick || pressMoved) {
        suppressClick = false;
        pressMoved = false;
        return;
      }
      showDictPop(ch);
      return;
    }
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var action = el.getAttribute('data-action');
    if (action === 'scope') {
      state.scope = el.getAttribute('data-value');
      resetLimit();
      renderList();
    } else if (action === 'hot') {
      state.q = el.getAttribute('data-value');
      resetLimit();
      location.hash = listHash();
      if (parseHash().name === 'list') renderList();
    } else if (action === 'mode') {
      state.mode = el.getAttribute('data-value') === 'line' ? 'line' : 'poem';
      resetLimit();
      var mh = listHash();
      if (location.hash !== mh) location.hash = mh;
      else renderList();
    } else if (action === 'open-poets') {
      location.hash = poetsHash(state.hubName || '李白', state.hubTab || 'timeline');
    } else if (action === 'open-guide') {
      location.hash = '#/guide';
    } else if (action === 'guide-scroll') {
      var target = document.getElementById(el.getAttribute('data-target'));
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (action === 'hub-tab') {
      state.hubTab = el.getAttribute('data-tab') || 'timeline';
      location.hash = poetsHash(state.hubName, state.hubTab);
    } else if (action === 'hub-poet') {
      state.hubName = el.getAttribute('data-name') || '李白';
      location.hash = poetsHash(state.hubName, state.hubTab);
    } else if (action === 'filter-form') {
      state.form = el.getAttribute('data-value') || '';
      resetLimit();
      renderList();
    } else if (action === 'filter-theme') {
      state.theme = el.getAttribute('data-value') || '';
      resetLimit();
      renderList();
    } else if (action === 'filter-author') {
      state.author = el.getAttribute('data-value') || '';
      resetLimit();
      renderList();
    } else if (action === 'toggle-authors') {
      state.showAllAuthors = !state.showAllAuthors;
      renderList();
    } else if (action === 'filter-status') {
      state.status = el.getAttribute('data-value') || 'all';
      resetLimit();
      renderList();
    } else if (action === 'toggle-fav-only') {
      state.favOnly = !state.favOnly;
      resetLimit();
      renderList();
    } else if (action === 'export-fav') {
      exportFavorites();
    } else if (action === 'import-fav') {
      var favFile = document.getElementById('favFile');
      if (favFile) favFile.click();
    } else if (action === 'clear-filters') {
      state.form = '';
      state.theme = '';
      state.author = '';
      state.status = 'all';
      state.favOnly = false;
      resetLimit();
      renderList();
    } else if (action === 'line-shuffle') {
      state.limit = LINE_WALL;
      renderList();
    } else if (action === 'shuffle-poems') {
      shufflePoems();
      state.limit = PAGE_SIZE;
      renderList();
    } else if (action === 'more') {
      state.limit += PAGE_SIZE;
      renderList();
    } else if (action === 'fav') {
      var favId = Number(el.getAttribute('data-id'));
      var on = toggleFav(favId);
      if (state.favOnly && parseHash().name === 'list') {
        renderList();
      } else {
        el.classList.toggle('on', on);
        if (el.closest('.detail-status')) el.textContent = on ? '★ 已收藏' : '☆ 收藏';
        else el.textContent = on ? '★' : '☆';
      }
    } else if (action === 'export-poem') {
      openExportDialog();
    } else if (action === 'circle') {
      setPanel(el.getAttribute('data-panel'));
    } else if (action === 'cloze') {
      toggleCloze();
    } else if (action === 'cloze-check') {
      checkCloze();
    } else if (action === 'cloze-show') {
      showCloze();
    } else if (action === 'cloze-clear') {
      clearCloze();
    } else if (action === 'poet') {
      var panel = document.getElementById('poetPanel');
      if (panel) {
        panel.hidden = !panel.hidden;
        if (!panel.hidden) {
          state.poetTab = 'intro';
          setPoetTab('intro');
          panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    } else if (action === 'poet-tab') {
      setPoetTab(el.getAttribute('data-tab') || 'intro');
    } else if (action === 'author-all') {
      state.author = el.getAttribute('data-author') || '';
      state.mode = 'poem';
      resetLimit();
      location.hash = listHash();
      if (parseHash().name === 'list') renderList();
    } else if (action === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  app.addEventListener('input', function (e) {
    if (e.target && e.target.classList && e.target.classList.contains('cloze-input')) {
      e.target.classList.remove('correct', 'wrong');
      var score = document.getElementById('clozeScore');
      if (score) score.textContent = '';
    }
  });

  app.addEventListener('keydown', function (e) {
    if (e.target && e.target.classList && e.target.classList.contains('cloze-input')) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var inputs = Array.prototype.slice.call(app.querySelectorAll('.cloze-input'));
        var idx = inputs.indexOf(e.target);
        if (idx > -1 && inputs[idx + 1]) inputs[idx + 1].focus();
        else checkCloze();
      }
    }
  });

  document.addEventListener('click', function (e) {
    if (!e.target.closest('.char') && !e.target.closest('.dict-pop')) closeDictPop();
  });

  window.addEventListener('resize', function () {
    if (travelChart) travelChart.resize();
  });
  window.addEventListener('hashchange', closeExportDialog);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeExportDialog();
  });
  window.addEventListener('hashchange', route);

  /* ---------------- boot ---------------- */
  if (!DATA.length) {
    app.innerHTML = '<div class="empty-state"><strong>数据未加载</strong>请确认 js/data.js 存在。</div>';
    return;
  }
  if (headerStat) headerStat.textContent = DATA.length + ' 首 · ' + Object.keys(POETS).length + ' 位诗人';
  if (!location.hash) location.hash = '#/list';
  route();
})();

