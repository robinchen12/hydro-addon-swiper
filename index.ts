import {
    db, PERM, Handler, Context, Types, param, ValidationError, StorageModel, mime,
} from 'hydrooj';

const coll = db.collection('swiper');

/** 允许上传的图片后缀（同时决定 Content-Type） */
const IMAGE_EXT = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg', '.ico'];
const MAX_IMAGE_SIZE = 8 * 1024 * 1024;

async function getSwiper(domainId: string) {
    const data = await coll.findOne({ domainId });
    if (!data) return [null, null];
    const sdocs = Array.isArray(data.config) ? data.config : [];
    const ssdict = {
        loop: data.loop,
        autoplay: data.autoplay,
        interval: data.interval,
    };
    return [sdocs, ssdict];
}

async function setSwiper(domainId: string, sdocs: any[], ssdict: any) {
    await coll.updateOne({ domainId }, {
        $set: {
            loop: ssdict.loop, autoplay: ssdict.autoplay, interval: ssdict.interval, config: sdocs,
        },
    }, { upsert: true });
}

/** 表单里同名字段：一个值 / 多个值都要能取成数组 */
function asArray(v: any): string[] {
    if (v === undefined || v === null || v === '') return [];
    return (Array.isArray(v) ? v : [v]).map((i) => String(i ?? ''));
}

function imageStoragePath(domainId: string, name: string) {
    return `swiper/${domainId}/${name}`;
}

/** 生成一个安全的文件名（只保留白名单后缀，前缀用时间戳避免覆盖） */
function safeImageName(original: string) {
    const extMatch = String(original || '').toLowerCase().match(/\.[a-z0-9]+$/);
    const ext = extMatch && IMAGE_EXT.includes(extMatch[0]) ? extMatch[0] : '.png';
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
}

class DomainSwiperHandler extends Handler {
    async prepare({ domainId }) {
        this.checkPerm(PERM.PERM_EDIT_DOMAIN);
        this.domain = domainId;
    }

    async get() {
        const [sdocs, ssdict] = await getSwiper(this.domain);
        this.response.template = 'domain_swiper.html';
        this.response.body = {
            initialize: !sdocs,
            domainId: this.domain,
            ssdict: ssdict || {},
            // 逐项编辑用的数据
            slides: (sdocs || []).map((s: any) => ({
                img: (s && s.img) || '',
                title: (s && s.title) || '',
                url: (s && s.url) || '',
            })),
            imageUrlPrefix: '/domain/swiper/image/',
            uploadUrl: this.url('domain_swiper_upload'),
        };
    }

    @param('loop', Types.Boolean, true)
    @param('autoplay', Types.Boolean, true)
    @param('interval', Types.Int, true)
    async post(domainId: string, loop?: boolean, autoplay?: boolean, interval?: number) {
        const body: any = (this.request as any).body || {};
        const imgs = asArray(body.img);
        const titles = asArray(body.title);
        const urls = asArray(body.url);
        let sdocs: any[] = [];

        if (imgs.length || titles.length || urls.length) {
            // 新的逐项表单：三个数组按下标一一对应
            const n = Math.max(imgs.length, titles.length, urls.length);
            for (let i = 0; i < n; i++) {
                const img = (imgs[i] || '').trim();
                const title = (titles[i] || '').trim();
                const url = (urls[i] || '').trim();
                // 整行都没填就跳过（前端点了「添加一张」却没填内容）
                if (!img && !title && !url) continue;
                sdocs.push({ title, img, url });
            }
        } else {
            // 兼容：老页面 / 手工调用仍可提交一整段 JSON（value 字段）
            const legacy = typeof body.value === 'string' ? body.value.trim() : '';
            if (legacy) {
                try {
                    sdocs = JSON.parse(legacy);
                    if (!Array.isArray(sdocs)) throw new Error('轮播项必须是数组');
                } catch (e) {
                    throw new ValidationError('config', null, e.message);
                }
            }
        }

        await setSwiper(domainId, sdocs, {
            loop: !!loop,
            autoplay: !!autoplay,
            interval: Number(interval) > 0 ? Number(interval) : 3000,
        });
        this.response.redirect = this.url('domain_swiper', { domainId });
    }
}

/** 上传一张轮播图：存到 storage 的 swiper/<domainId>/ 下，返回可直接填进表单的 URL */
class DomainSwiperUploadHandler extends Handler {
    async prepare({ domainId }) {
        this.checkPerm(PERM.PERM_EDIT_DOMAIN);
    }

    async post({ domainId }) {
        const file: any = (this.request as any).files?.file;
        if (!file) throw new ValidationError('file', null, '没有收到文件');
        if (file.size > MAX_IMAGE_SIZE) throw new ValidationError('file', null, '图片超过 8MB');

        // 浏览器给的是临时名字，这里重新生成安全文件名
        const name = safeImageName(file.originalFilename || file.newFilename || '');
        const path = imageStoragePath(domainId, name);
        await StorageModel.put(path, file.filepath, this.user._id);

        this.response.body = {
            success: true,
            name,
            url: `/domain/swiper/image/${name}`,
        };
    }
}

/** 读取轮播图（公开，主页要给所有人显示） */
class DomainSwiperImageHandler extends Handler {
    noCheckPermView = true;

    @param('name', Types.String)
    async get(domainId: string, name: string) {
        if (!/^[A-Za-z0-9._-]+$/.test(name)) throw new ValidationError('name');
        const path = imageStoragePath(domainId, name);
        const stream = await StorageModel.get(path);
        if (!stream) throw new ValidationError('name', null, '图片不存在');
        this.response.body = stream;
        this.response.type = mime(path) || 'application/octet-stream';
        this.response.addHeader('Cache-Control', 'public, max-age=86400');
    }
}

export async function apply(ctx: Context) {
    ctx.withHandlerClass('HomeHandler', (HomeHandler) => {
        HomeHandler.prototype.getSwiper = getSwiper;
    });
    ctx.injectUI('DomainManage', 'domain_swiper', { family: 'Properties', icon: 'info' });
    ctx.Route('domain_swiper', '/domain/swiper', DomainSwiperHandler);
    ctx.Route('domain_swiper_upload', '/domain/swiper/upload', DomainSwiperUploadHandler);
    ctx.Route('domain_swiper_image', '/domain/swiper/image/:name', DomainSwiperImageHandler);
    ctx.i18n.load('zh', {
        swiper: '轮播图',
        initialize: '初始化',
        domain_swiper: '轮播图配置',
        swiper_loop: '循环播放',
        swiper_autoplay: '自动播放',
        swiper_interval: '播放间隔',
        swiper_config: '详细配置',
        swiper_slides: '轮播项',
        swiper_add_slide: '添加一张',
        swiper_upload: '上传图片',
        swiper_uploading: '上传中…',
        swiper_uploaded: '已上传',
        swiper_image: '图片',
        swiper_image_hint: '可以直接上传，也可以填外部图片链接',
        swiper_title: '标题',
        swiper_title_hint: '鼠标悬停在图片上时显示的文字',
        swiper_url: '点击跳转',
        swiper_url_hint: '点击这张图要跳到哪里，留空则不跳转',
        swiper_move_up: '上移',
        swiper_move_down: '下移',
        swiper_delete: '删除',
        swiper_empty: '还没有轮播项，点下面的「添加一张」开始吧',
        swiper_saved: '轮播图已保存',
    });
    ctx.i18n.load('en', {
        swiper: 'Swiper',
        initialize: 'Initialize',
        domain_swiper: 'Swiper Configuration',
        swiper_loop: 'Loop',
        swiper_autoplay: 'Autoplay',
        swiper_interval: 'Interval',
        swiper_config: 'Swiper Config',
    });
}
