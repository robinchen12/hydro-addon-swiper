# 首页轮播图

> swiper 0.0.2 · HydroOJ 插件

首页轮播图（QLUOJ 版）。已二次开发：配置页从「一整块 JSON」改为逐项卡片（上传图片 / 填链接、标题、跳转，可上移下移删除）

## 演示视频

> [观看中文配音介绍视频](https://github.com/robinchen12/hydro-addon-swiper/releases/tag/video)（1280×720，约 1 分钟）

## 功能

- 首页轮播图（QLUOJ 版）
- 已二次开发：配置页从「一整块 JSON」改为逐项卡片（上传图片 / 填链接、标题、跳转，可上移下移删除）

## 路由

`/domain/swiper`、首页模块 `swiper`

## 安装

```bash
# 1. 放进 Hydro 的 addons 目录
git clone https://github.com/robinchen12/hydro-addon-swiper.git /root/.hydro/addons/swiper

# 2. 登记到 /root/.hydro/addon.json 的 addons 数组
#    形如 "/root/.hydro/addons/swiper"

# 3. 重启
pm2 restart hydrooj
```

## 配置

安装后在「控制面板 → 系统设置」中搜索 `swiper` 对应的配置项。部分插件需要先安装同站点的其他插件（如宠物/课程依赖硬币系统），请按「功能」一节说明准备。

## 兼容

- HydroOJ 5.x Community
- Node.js 18+

## License

MIT，详见 [LICENSE](./LICENSE)

## 致谢

本项目基于 QLUOJ 社区插件 二次开发，原作品版权归原作者所有。
