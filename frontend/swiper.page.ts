import {
    $, addPage, NamedPage, Notification, i18n, request,
} from '@hydrooj/ui-default';

/**
 * 轮播图配置页的交互：
 *  - 每张图一行，可上移 / 下移 / 删除
 *  - 「上传图片」把文件发到 /domain/swiper/upload，成功后自动把地址填进「图片」输入框
 *  - 图片输入框只要变化，左侧缩略图跟着变（填外部链接也能预览）
 *
 * 没有这段 JS 页面也能用（服务端已经把每一行渲染出来了，直接改文字再保存即可），
 * 只是少了上传与排序。
 */
addPage(new NamedPage('domain_swiper', () => {
    const listEl = document.getElementById('swiper-slides');
    if (!listEl) return;

    const $list = $(listEl);
    const uploadUrl = listEl.dataset.uploadUrl || '/domain/swiper/upload';
    const urlTpl = listEl.dataset.imageUrlTpl || '/domain/swiper/image/__NAME__';

    function rows() {
        return $list.children('[data-slide]');
    }

    function renumber() {
        rows().each((i, el) => {
            $(el).find('.swiper-item__no').first().text(String(i + 1));
        });
        const emptyEl = document.getElementById('swiper-empty');
        if (emptyEl) emptyEl.style.display = rows().length ? 'none' : '';
    }

    function bindRow(row: HTMLElement) {
        const $row = $(row);

        // 图片地址变了就刷新缩略图
        $row.on('input', '[data-img]', (ev) => {
            const v = String($(ev.currentTarget).val() || '').trim();
            $row.find('[data-preview]').attr('src', v);
        });

        $row.on('click', '[data-act="del"]', () => {
            $row.remove();
            renumber();
        });
        $row.on('click', '[data-act="up"]', () => {
            const $prev = $row.prev('[data-slide]');
            if ($prev.length) {
                $row.insertBefore($prev);
                renumber();
            }
        });
        $row.on('click', '[data-act="down"]', () => {
            const $next = $row.next('[data-slide]');
            if ($next.length) {
                $row.insertAfter($next);
                renumber();
            }
        });

        $row.on('click', '[data-act="upload"]', () => {
            $row.find('[data-file]').trigger('click');
        });

        $row.on('change', '[data-file]', async (ev) => {
            const input = ev.currentTarget as HTMLInputElement;
            const file = input.files && input.files[0];
            if (!file) return;
            const $hint = $row.find('[data-hint]');
            $hint.text(i18n('swiper_uploading'));
            const form = new FormData();
            form.append('file', file);
            try {
                const res: any = await request.postFile(uploadUrl, form);
                const name = (res && res.name) || '';
                const url = (res && res.url) || (name ? urlTpl.replace('__NAME__', name) : '');
                if (!url) throw new Error('上传成功但没有拿到图片地址');
                $row.find('[data-img]').val(url).trigger('input');
                $hint.text(i18n('swiper_uploaded'));
            } catch (e: any) {
                $hint.text('');
                Notification.error((e && e.message) || '上传失败');
            } finally {
                input.value = '';
            }
        });
    }

    rows().each((_, el) => bindRow(el as HTMLElement));

    const addBtn = document.getElementById('swiper-add');
    if (addBtn) {
        addBtn.addEventListener('click', () => {
            const tpl = document.getElementById('swiper-item-tpl') as HTMLTemplateElement | null;
            const node = tpl && tpl.content ? tpl.content.firstElementChild : null;
            if (!node) return;
            const row = node.cloneNode(true) as HTMLElement;
            listEl.appendChild(row);
            bindRow(row);
            renumber();
            const img = row.querySelector('[data-img]') as HTMLInputElement | null;
            if (img) img.focus();
            listEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
    }

    renumber();
}));
