# 第三方資料與授權聲明

`js/data-zi.js`（字占用字表）是由下列兩個 MIT 授權專案的資料整理而成。程式只擷取「字 → 康熙筆畫」與「字 → 古四聲」這兩項對照資料，
並未包含它們的程式碼。

## shunshi-kangxi-core（康熙筆畫）
- 版本 0.1.1　https://www.npmjs.com/package/shunshi-kangxi-core
- Copyright (c) 2026 Shunshi.AI (https://shunshi.ai)
- MIT License
- 本專案更正了「萬」（15 畫）與「凶」（4 畫）兩字，其餘照用。

## tshet-uinh（廣韻聲調）
- 版本 0.15.4　https://www.npmjs.com/package/tshet-uinh
- Copyright (c) 2024 Project NK2028
- MIT License
- 取自其內含的《廣韻》資料，只保留每字的聲調（平上去入）。

> MIT License：特此免費授權任何取得本軟體及相關文件檔案（以下簡稱「軟體」）副本之人，不受限制地處理本軟體，
> 包括使用、複製、修改、合併、發佈、散布、再授權及／或銷售軟體副本的權利，並允許獲得軟體之人如此行事，
> 但須符合下列條件：上述版權聲明及本許可聲明應包含於軟體的所有副本或重要部分之中。
> 本軟體依「現狀」提供，不附任何明示或默示之擔保。（以上為意譯，具法律效力的是各專案內附的英文原文。）

## hanzi-writer-data（一字占的左右筆畫）
- 版本 2.0.1　https://www.npmjs.com/package/hanzi-writer-data
- 源自 Make Me a Hanzi 與文鼎科技（Arphic Technology Co., Ltd., 1999）的字型，Arphic Public License。
- `js/data-zi-extra.js` 只有由筆順位置計算出來的左半筆畫數，不含任何字形或筆順資料。

## to-jyutping（常用聲調）
- 版本 3.1.1　https://www.npmjs.com/package/to-jyutping
- Copyright (c) CanCLID，BSD 2-Clause License
- 只取每字常用粵語讀音對應的平上去入。

## 古文經典
《周易》經傳原文、邵雍《梅花易數》原文為公有領域；本專案引用時的出處見 `js/data-zhouyi.js` 與 `js/data-meihua.js` 檔頭。
邵雍《伊川擊壤集》原文為公有領域；文字與標點取自維基文庫「伊川擊壤集」（https://zh.wikisource.org/wiki/伊川擊壤集 ，內容以 CC BY-SA 4.0 釋出），經本專案對校修改，見 `js/data-shi.js`。

## 皇極經世書
邵雍《皇極經世書》原文為公有領域；年表與觀物內外篇的文字、標點參考維基文庫「皇極經世」與「皇極經世書 (四庫全書本)」（https://zh.wikisource.org/wiki/皇極經世 、https://zh.wikisource.org/wiki/皇極經世書_(四庫全書本) ，內容以 CC BY-SA 4.0 釋出），再與紙本對讀修改，見 `js/data-huangji.js`。
