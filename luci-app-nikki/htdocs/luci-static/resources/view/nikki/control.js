'use strict';
'require form';
'require rpc';
'require uci';
'require view';
'require poll';
'require ui';
'require tools.nikki as nikki';

var callAPI = rpc.declare({
	object: 'luci.nikki',
	method: 'api',
	params: [ 'method', 'path', 'query', 'body' ]
});

var callInit = rpc.declare({
	object: 'rc',
	method: 'init',
	params: [ 'name', 'action' ]
});

function fmtBytes(n) {
	if (!n || n < 0) return '0';
	var u = ['B', 'KB', 'MB', 'GB', 'TB'], i = 0;
	while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
	return (n < 10 && i > 0 ? n.toFixed(1) : Math.round(n)) + u[i];
}

return view.extend({
	title: _('Nikki 总控台'),

	load: function() {
		return Promise.all([
			uci.load('nikki'),
			nikki.listProfiles(),
			callAPI('GET', '/version', '', ''),
			callAPI('GET', '/connections', '', '')
		]);
	},

	render: function(d) {
		var profiles = d[1] || [], ver = d[2] || {}, conns = d[3] || {};
		var alive = Object.keys(ver).length > 0;
		var enabled = uci.get('nikki', 'config', 'enabled') === '1';
		var runMode = uci.get('nikki', 'config', 'run_mode') || 'transparent';
		var dport = uci.get('nikki', 'config', 'dashboard_port') || '9090';
		var subs = uci.sections('nikki', 'subscription');

		var modeHint = {
			core_only: '裸核透传：profile 文件原样生效，不劫持任何流量 —— 设备需手动连接 7890 或浏览器 PAC。',
			pure: '纯净显式：在 profile 之上强制只开 HTTP/SOCKS 入站，不装 nft、不改路由；注意私网免认证。',
			transparent: '透明劫持：按「高级·代理」页设置接管全屋流量（nft + 策略路由 + fake-ip），影响面最大。'
		}[runMode] || runMode;

		/* ---- 状态卡 ---- */
		var memB = E('b', {}, conns.memory ? fmtBytes(conns.memory) : '—'),
		    dlB = E('b', {}, conns.downloadTotal != null ? fmtBytes(conns.downloadTotal) : '—'),
		    ulB = E('b', {}, conns.uploadTotal != null ? fmtBytes(conns.uploadTotal) : '—'),
		    ccB = E('b', {}, String((conns.connections || []).length));

		var cards = E('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:8px 0' }, [
			E('div', { class: 'nfu-tile', style: 'padding:10px 14px;border-radius:8px;background:rgba(128,128,128,.08)' }, [
				E('div', { style: 'font-size:.78em;opacity:.6' }, '服务'),
				E('div', { style: 'font-size:1.25em;font-weight:600;color:' + (enabled && alive ? '#4caf50' : '#f44336') },
					enabled ? (alive ? '运行中' : '核未响应') : '已停止'),
				E('div', { style: 'font-size:.75em;opacity:.55' }, '%s · %s'.format(ver.version || '—', runMode)) ]),
			E('div', { class: 'nfu-tile', style: 'padding:10px 14px;border-radius:8px;background:rgba(128,128,128,.08)' }, [
				E('div', { style: 'font-size:.78em;opacity:.6' }, '内存'), memB,
				E('div', { style: 'font-size:.75em;opacity:.55' }, '内核占用') ]),
			E('div', { class: 'nfu-tile', style: 'padding:10px 14px;border-radius:8px;background:rgba(128,128,128,.08)' }, [
				E('div', { style: 'font-size:.78em;opacity:.6' }, '累计 ↓ / ↑'),
				E('div', { style: 'font-size:1.05em;font-weight:600' }, [ dlB, ' / ', ulB ]),
				E('div', { style: 'font-size:.75em;opacity:.55' }, '自内核启动起') ]),
			E('div', { class: 'nfu-tile', style: 'padding:10px 14px;border-radius:8px;background:rgba(128,128,128,.08)' }, [
				E('div', { style: 'font-size:.78em;opacity:.6' }, '活动连接'), ccB,
				E('div', { style: 'font-size:.75em;opacity:.55' }, '每 10 秒自动刷新') ])
		]);

		/* ---- 模式提示 + 快捷动作 ---- */
		var bar = E('div', { style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin:10px 0' }, [
			E('div', { style: 'flex:1 1 320px;padding:8px 12px;border-radius:6px;background:rgba(33,150,243,.10);border:1px solid rgba(33,150,243,.35);font-size:.88em' },
				'ℹ ' + modeHint),
			E('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, [
				E('a', { class: 'btn cbi-button cbi-button-apply',
					href: 'http://' + location.hostname + ':' + dport + '/ui/', target: '_blank' }, 'zashboard 面板 ↗'),
				E('button', { class: 'btn cbi-button cbi-button-reset', onclick: function() {
					callInit('nikki', 'restart').then(function() {
						ui.showNotice(null, '已重启，5 秒后刷新页面');
						setTimeout(function() { location.reload(); }, 5000);
					}, function() { ui.showModal('错误', [ E('p', {}, '重启调用失败') ]); });
				} }, '重启服务'),
				E('button', { class: 'btn cbi-button cbi-button-action', onclick: function() {
					if (!subs.length) { ui.showNotice(null, '没有订阅条目（订阅在「订阅与配置」页维护）'); return; }
					subs.forEach(function(sb) { nikki.updateSubscription(sb['.name']); });
					ui.showNotice(null, '已触发 %d 个订阅更新'.format(subs.length));
				} }, '更新订阅')
			])
		]);

		/* ---- 核心开关 ---- */
		var m, s, o;
		m = new form.Map('nikki', _('核心开关'), _('改完记得点右下角「保存并应用」。'));

		s = m.section(form.NamedSection, 'config', 'config');

		o = s.option(form.Flag, 'enabled', _('代理服务'), _('总开关；关闭后 7890 不再受理，设备回落直连。'));
		o.rmempty = false;

		o = s.option(form.ListValue, 'run_mode', _('运行模式'));
		o.value('core_only', '裸核透传（推荐）');
		o.value('pure', '纯净显式');
		o.value('transparent', '透明劫持');
		o.default = 'core_only';

		o = s.option(form.ListValue, 'profile', _('生效配置(profile)'));
		o.optional = true;
		profiles.forEach(function(pf) { o.value('file:' + pf.name, pf.name); });
		subs.forEach(function(sb) { o.value('subscription:' + sb['.name'], '订阅 · ' + (sb.name || sb['.name'])); });
		o.description = _('列表来自 /etc/nikki/profiles/ 与已建订阅；内容编辑请去「配置编辑」页。');

		o = s.option(form.Flag, 'dashboard_enabled', _('Web 面板'), _('在 9090 托管 zashboard 并同源反代内核 API（controller 保持回环，推荐常开）。'));
		o.rmempty = false;

		o = s.option(form.Value, 'dashboard_port', _('面板端口'));
		o.default = '9090';
		o.depends('dashboard_enabled', '1');

		o = s.option(form.Flag, 'pac_enabled', _('内置 PAC'), _('建议保持关闭：若你已有自己的 PAC 方案，避免两个 PAC 打架；开启则用内置简易 PAC。'));
		o.rmempty = false;

		return m.render().then(function(root) {
			root.insertBefore(bar, root.firstChild);
			root.insertBefore(cards, bar);
			return root;
		});
	}
});
