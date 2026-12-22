# LocoMan

Project page for **LocoMan: A Large-Scale Dataset and Benchmark for Whole-Body Humanoid Loco-Manipulation**.

- Website: https://zhutengjie.github.io/LocoMan_page/
- Code: https://github.com/LocoManBench/LocoMan
- Project video: https://youtu.be/-v33VeUnTGE

This repository contains the static website and the media it uses. GitHub Pages serves the repository root on the `main` branch.

Videos use H.264. Large publication copies are compressed; the full project video is also available on YouTube. The Noto Sans font license is included in `assets/fonts/OFL.txt`.

## LocoMan-Base leaderboard

Edit the two tables under `#benchmark` in `index.html`. Each renderer has its own `<tbody>`. To add a model, copy a row in the relevant table and update the rank, model link, and percentages in header order. Keep the columns in the same order for both renderers. The mobile labels, sorting, and CSV export use these tables directly.

Link each model name to its official project or model page. Use the same URL in the leaderboard and video captions, with `target="_blank" rel="noopener noreferrer"`.

Use mean progress for Long-Horizon Execution and full-task success rates for the other five categories. Enter the reported Overall separately, since averaging the displayed percentages can introduce rounding errors. Each category has equal weight.

## Author links

Author links are maintained directly in the `.authors` section of `index.html`. Names with verified personal or university faculty pages open those pages in a new tab. Names without a confirmed matching homepage use `href="#top"`, returning to this project page in the same tab. Keep affiliation and contribution superscripts outside the name link.

Linked pages (checked December 10, 2026): [Tengjie Zhu](https://zhutengjie.github.io/), [Tianshuo Yang](https://tianshuoy.github.io/), [Ping Luo](https://datascience.hku.hk/people/ping-luo/), [Xiaokang Yang](https://english.seiee.sjtu.edu.cn/english/detail/842_802.htm), [Liang Xu](https://liangxuy.github.io/), [Yichao Yan](https://daodaofr.github.io/), and [Yao Mu](https://yaomarkmu.github.io/).

The remaining authors currently link to `#top`; replace their `href` values when their personal homepages are confirmed. Ping Luo uses his official HKU profile because his personal domain's HTTPS certificate could not be verified.
