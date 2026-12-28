'use strict';
'require fs';
'require view';
'require ui';
'require poll';
'require tools.nikki as nikki';

return view.extend({
	title: _('日志'),

	render: function() {
		var which = 'app';
		var follow = true;
		var pre = E('pre', { style: 'max-height:60vh;overflow:auto;font-size:12px;line-height:1.4;background:rgba(0,0,0,.3);color:#ddd;border-radius:6px;padding:10px;white-space:pre-wrap;word-break:break-all' }, '加载中…');

		function tail(text, n) {
			var lines = String(text || '').split('\n');
			return lines.slice(-n).join('\n');
		}

		function refresh() {
			if (!follow) return;
			fs.read_direct('/var/log/nikki/' + which + '.log').then(function(text) {
				var t = tail(text, 200);
				var atBottom = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 40;
				pre.textContent = t || '（空）';
				if (atBottom) pre.scrollTop = pre.scrollHeight;
			}).catch(function(e) { pre.textContent = '（日志读取失败: ' + e + '）'; });
		}

		function tabBtn(name, label) {
			var b = E('button', { class: 'btn ' + (which === name ? 'cbi-button-apply' : 'cbi-button-reset'), style: 'margin-right:6px' }, label);
			b.onclick = function() {
				which = name;
				btns.querySelectorAll('button').forEach(function(x) { x.className = 'btn cbi-button-reset'; });
				b.className = 'btn cbi-button-apply';
				refresh();
			};
			return b;
		}

		var btns = E('div', { style: 'display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:8px 0' }, [
			tabBtn('app', '应用日志'), tabBtn('core', '内核日志'),
			E('button', { class: 'btn cbi-button-reset', onclick: function() {
				follow = !follow; this.textContent = follow ? '暂停跟踪' : '继续跟踪';
				if (follow) refresh();
			} }, '暂停跟踪'),
			E('button', { class: 'btn cbi-button-warning', onclick: function() {
				var p = which === 'app' ? nikki.clearAppLog() : nikki.clearCoreLog();
				Promise.resolve(p).then(refresh);
			} }, '清空'),
			E('button', { class: 'btn cbi-button-action', onclick: function() {
				fs.read_direct('/var/log/nikki/' + which + '.log').then(function(text) {
					var a = document.createElement('a');
					a.href = URL.createObjectURL(new Blob([text || ''], { type: 'text/plain' }));
					a.download = 'nikki-' + which + '.log'; a.click();
				});
			} }, '下载'),
			E('button', { class: 'btn cbi-button-reset', onclick: function() {
				nikki.debug(); ui.showNotice('诊断', '已生成 /var/log/nikki/debug.log，可在下载处改名取回');
			} }, '生成诊断')
		]);

		poll.add(refresh, 5);
		refresh();

		return E('div', [
			E('h2', {}, '日志'),
			E('div', { style: 'font-size:.85em;opacity:.6;margin-bottom:4px' }, '每 5 秒自动跟踪最后 200 行；订阅 URL 与密钥已在诊断导出中脱敏。'),
			btns, pre
		]);
	}
});
