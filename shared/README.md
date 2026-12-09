# Shared

公司级设计资产。各个 App 可以复用这里的文件。这里的修改会影响多个产品，未经明确确认不要改动。

预览站点不会发布 `shared/`。某个 App 要使用其中的文件时，把选定的文件复制到该 App 的 `preview/assets/`。

## design-systems

已确认的公司级设计规范。一个规范使用一个独立目录。

规范还没有确认时，不要创建品牌目录，也不要写入色值、字体或其他具体规则。

## components

跨 App 复用的组件。只属于一个 App 的组件放在该 App 的 `preview/components/`。

## templates

可复用的版式或交付模板。新 App 的脚手架是仓库根目录的 `_template/`。

## assets

跨 App 复用的素材：

| 目录 | 内容 |
| --- | --- |
| `icons/` | 图标 |
| `illustrations/` | 插画 |
| `images/` | 照片、纹理和其他位图 |
| `fonts/` | 字体文件 |
| `animations/` | 动画 |
| `sounds/` | 声音 |

保留原始文件。衍生文件使用新的英文文件名，不覆盖原件。
