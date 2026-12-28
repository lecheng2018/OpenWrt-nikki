# Cat 重构 UI（luci-app-nikki r17）

基线：一键包 r10（Rust 编排器版）的已安装文件，**非本仓库 main 的 r1 壳时代**。

## 改动清单（相对 r10 包内文件）

| 文件 | 性质 |
|:--|:--|
| view/nikki/control.js | 新增·总控台（状态卡 10s 自刷 / 模式提示 / 面板·重启·更新订阅 / 核心开关） |
| view/nikki/profile.js | 重写·订阅与配置（profile 卡片墙 + 订阅表格含配额回写） |
| view/nikki/editor.js | 重写·配置编辑（read_direct 载入 + writefile 分块保存 + 保存并应用） |
| view/nikki/log.js | 重写·日志（app/core 页签 + 5s 跟踪 + 清空/下载/诊断） |
| view/nikki/app.js / mixin.js / proxy.js | 注入「仅透明模式生效」横幅 |
| menu.d/luci-app-nikki.json | 菜单信息架构重排（全中文，总控台优先） |

## 配套依赖（未含于本分支，来自 r10 包）

- `tools/nikki.js`、`root/usr/share/rpcd/ucode/luci.nikki`、`acl.d/luci-app-nikki.json` 需为 r10 版本（含 listProfiles / api 四参 / dashboard_* 键）；
- 核心需 nikki-rs r10 + concord（Rust 源码归上游作者，本仓库与 apk 均不含）。

## 打包（无 SDK）

```
apk mkpkg -o out.apk -I name:luci-app-nikki -I version:1.27.0-r17 \
  -I arch:noarch -I "depends:libc luci-base nikki rpcd-mod-ucode" \
  --no-xattrs -F <tree> -s post-install:postinst.sh
```

postinst 必做：`rm -f /tmp/luci-indexcache /tmp/luci-indexcache.*`（本体+通配都要删）+ `rpcd reload`。

## 验证记录（2026-12-28，AN7581 真机）

七页路由注册、HTTP 出口 md5 与源码一致、无头 vm 冒烟 PASS、uhttpd(nobody) 需 644 权限。
