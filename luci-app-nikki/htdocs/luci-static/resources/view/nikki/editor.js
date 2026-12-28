'use strict';
'require form';
'require view';
'require uci';
'require fs';
'require tools.nikki as nikki';

return view.extend({
	title: _('配置编辑'),

	load: function() {
		return Promise.all([
			uci.load('nikki'),
			nikki.listProfiles(),
			nikki.listRuleProviders(),
			nikki.listProxyProviders()
		]);
	},

	render: function(data) {
		const subscriptions = uci.sections('nikki', 'subscription');
		const profiles = data[1] || [];
		const ruleProviders = data[2] || [];
		const proxyProviders = data[3] || [];

		let m, s, o;

		m = new form.Map('nikki', _('配置编辑'),
			_('选择文件即载入内容；「保存」只写文件，「保存并应用」会同时重启内核。裸核透传模式下，端口、分组、分流全在这里改。'));

		s = m.section(form.NamedSection, 'editor', 'editor', _('文件'));

		o = s.option(form.ListValue, '_file', _('选择文件'));
		o.optional = true;

		for (const profile of profiles) {
			o.value(nikki.profilesDir + '/' + profile.name, 'Profile · ' + profile.name);
		}
		for (const subscription of subscriptions) {
			o.value(nikki.subscriptionsDir + '/' + subscription['.name'] + '.yaml', '订阅 · ' + (subscription.name || subscription['.name']));
		}
		for (const rp of ruleProviders) {
			o.value(nikki.ruleProvidersDir + '/' + rp.name, '规则集 · ' + rp.name);
		}
		for (const pp of proxyProviders) {
			o.value(nikki.proxyProvidersDir + '/' + pp.name, '节点缓存 · ' + pp.name);
		}
		o.value(nikki.mixinFilePath, '混入文件 (mixin.yaml)');
		o.value(nikki.runProfilePath, '当前生效配置 (run/config.yaml，只读参考)');

		o.write = function(section_id, formvalue) {
			return true;
		};
		o.onchange = function(event, section_id, value) {
			return L.resolveDefault(fs.read_direct(value), '').then(function(content) {
				m.lookupOption('_file_content', section_id)[0].getUIElement(section_id).setValue(content);
			});
		};

		o = s.option(form.TextValue, '_file_content');
		o.rows = 26;
		o.wrap = false;
		o.title = _('文件内容');
		o.write = function(section_id, formvalue) {
			const path = m.lookupOption('_file', section_id)[0].formvalue(section_id);
			if (!path)
				return true;
			return nikki.writefile(path, formvalue);
		};
		o.remove = function(section_id) {
			/* 空内容不得截断文件 */
			return true;
		};

		return m.render().then(function(node) {
			node.insertBefore(E('div', { style: 'padding:6px 10px;margin-bottom:8px;border-radius:6px;background:rgba(255,152,0,.1);border:1px solid rgba(255,152,0,.35);font-size:.88em' },
				'⚠ 改错 YAML 会导致内核起不来。稳妥流程：先选文件载入 → 「保存」写盘（不重启）→ 到「日志」页确认内核无恙后再「保存并应用」。'), node.firstChild);
			return node;
		});
	},

	handleSaveApply: function(ev, mode) {
		return this.handleSave(ev).then(function() {
			return mode === '0' ? nikki.reload() : nikki.restart();
		});
	},

	handleReset: null
});
