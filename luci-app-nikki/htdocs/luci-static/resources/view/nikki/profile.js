'use strict';
'require form';
'require rpc';
'require uci';
'require view';
'require ui';
'require fs';
'require tools.nikki as nikki';

var callInit = rpc.declare({ object: 'rc', method: 'init', params: [ 'name', 'action' ] });

return view.extend({
	title: _('订阅与配置'),

	load: function() {
		return Promise.all([
			uci.load('nikki'),
			nikki.listProfiles()
		]);
	},

	render: function(d) {
		var files = d[1] || [];
		var m, s, o;

		m = new form.Map('nikki', _('订阅与配置'),
			_('订阅链接等价于账号凭据，勿外泄。更新后点页面底部「保存并应用」。'));

		/* ---- profile 文件一览 ---- */
		var pf = E('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px;margin:6px 0' });
		files.forEach(function(f) {
			pf.appendChild(E('div', { style: 'padding:10px 12px;border-radius:8px;background:rgba(128,128,128,.07);border:1px solid rgba(128,128,128,.15)' }, [
				E('div', { style: 'font-weight:600' }, f.name),
				E('div', { style: 'font-size:.78em;opacity:.55;margin:2px 0 6px' },
					f.size ? '%s · %s'.format(Math.round(f.size / 1024) + 'KB', new Date((f.mtime || 0) * 1000).toLocaleDateString()) : '—'),
				E('button', { class: 'btn cbi-button cbi-button-apply btn-sm', style: 'margin-right:6px', onclick: function() {
					uci.set('nikki', 'config', 'profile', 'file:' + f.name);
					return uci.save().then(function() {
						ui.showNotice(_('已设为生效配置'), _('点页面底部「保存并应用」或总控台「重启服务」后生效。'));
					});
				} }, '设为生效'),
				E('a', { class: 'btn cbi-button-reset btn-sm', href: '#editor:' + f.name }, '编辑')
			]));
		});

		s = m.section(form.NamedSection, 'config', 'config', _('Profile 文件'),
			_('目录 /etc/nikki/profiles/。「配置编辑」页可直接改文件内容。'));
		o = s.option(form.DummyValue, '_files');
		o.rawhtml = true;
		o.default = pf;

		/* ---- 订阅管理 ---- */
		s = m.section(form.TableSection, 'subscription', _('订阅'),
			_('新增：点「添加」填名称与 URL，保存应用后回本页点更新拉取节点。'));
		s.addremove = true;
		s.anonymous = false;
		s.nodesort = true;

		o = s.option(form.Value, 'name', _('名称'));
		o = s.option(form.Value, 'url', _('订阅 URL'));
		o = s.option(form.Value, 'used', _('已用'), _('由机场 userinfo 头自动回写'));
		o.optional = true; o.readonly = true;
		o = s.option(form.Value, 'total', _('总量'));
		o.optional = true; o.readonly = true;
		o = s.option(form.Value, 'expire', _('到期'));
		o.optional = true; o.readonly = true;

		o = s.option(form.Button, '_upd', _('操作'));
		o.inputtitle = _('立即更新');
		o.inputstyle = 'apply important';
		o.onclick = function(sid) {
			return nikki.updateSubscription(sid).then(function(r) {
				if (r && r.success) ui.showNotice(_('订阅更新'), _('已更新，5 秒后刷新'));
				else ui.showNotice(_('订阅更新'), _('更新失败：检查网络或 URL，详见「日志」页'));
				setTimeout(function() { location.reload(); }, 5000);
			});
		};

		var root = m.render().then(function(node) {
			/* 从 profile 卡片「编辑」跳来时带入文件名提示 */
			if (location.hash.indexOf('#editor:') === 0) {
				var name = location.hash.slice(8);
				node.insertBefore(E('div', { style: 'padding:6px 10px;margin-bottom:8px;border-radius:6px;background:rgba(33,150,243,.1);font-size:.9em' },
					'提示：请到「配置编辑」页选择文件 ' + name + ' 进行编辑。'), node.firstChild);
			}
			return node;
		});
		return root;
	}
});
