# Kenoma CellAudit — battery mechanism audit (concept prototype)

**Live demo:** https://s8712027-prog.github.io/kenoma-cellaudit/

Know which battery mechanisms your data really supports — before you spend another week on the cycler.

CellAudit is an audit engine for battery R&D, validation and safety teams. It

- **keeps every explanation your data still allows** instead of collapsing to the top-scoring model, and says which mechanisms are **proven necessary**;
- **tells you when the true mechanism is not in your model library** — a separate answer from "cannot tell them apart" — and, in full audit, does not settle until a test that could expose a missing mechanism has been run;
- **picks the cheapest next test** that settles the open question (expected settling power per cycler-hour);
- issues **prediction sets** on unseen drive cycles and **thermal-envelope certificates that hold for every explanation still standing** — and withholds them when no explanation fits;
- watches routine cycling data for the **onset of the capacity knee** and triggers a fresh audit;
- lets several labs **merge what they know without sharing raw data**.

## Headline results (declared synthetic cells)

| | Engine | Comparison |
|---|---|---|
| Cycler time, quick mode (library assumed complete) | **20 min**, exact mechanism set on in-library cells 100% | lab habit "most comprehensive protocols first": 55 min, 80% |
| Full audit (library check before settling) | **48 min, exact mechanism set 100%**, hidden effects included | comprehensive-first: 55 min, 83% |
| Fresh hidden cells generated after the design was frozen (144 scenarios) | full audit 48 min, **exact 94.4%**, hidden effects caught 24/24 | comprehensive-first 51 min, 78.5%; quick mode caught 11/24 hidden effects |
| Wrong confident calls once the library check is done | **0** of 2,556 audited states; fresh cells 2 of 311 | single best-fit pick: 426 wrong in the same states; fresh cells 43 of 311 |
| Thermal certificate over-claims | **0** of 55,728 cells | best-fit-only certificates: 61 |
| Capacity-knee warning (30-cell fleet) | **20/20 knees**, median 420 cycles before end-of-life, 0/10 healthy cells flagged | fade-rate alarm: 410 cycles, 1/10 healthy flagged |
| Three labs merging knowledge states only | same answer as pooling raw data in 92.5% of 3,024 combinations; true mechanism never dropped | — |

The boundaries — what the engine cannot see, and the small fixed rate at which any adequacy test rejects a true explanation by chance — are stated on the Evidence section of the site.

## What the demo shows

| Section | What you can do |
|---|---|
| Live lab | Audit one of 12 hidden cells at three instrument grades with up to three of nine tests, in full-audit or quick mode; reveal the cell and compare your campaign with the engine's |
| Fleet monitor | 30-cell ageing fleet: knee warning vs a fade-rate alarm, routine signals, test-relevance drift |
| Multi-lab | Three labs, one test each, merged from knowledge states only vs pooling all raw data |
| Evidence | Every headline number, the fresh-cell check, and the boundaries stated up front |
| Real cells | First results on public LG 18650HG2 data at six temperatures, −20 to 40 °C (preliminary): accuracy reached at each temperature, predictions on held-out drive cycles, and what remains unexplained |
| Data check | Drop your own cycler export: sampling, voltage resolution, noise, timing and test content, computed in your browser; the file never leaves your device |

## Evidence level

All results come from the engine running on **declared synthetic cells** (36 hidden-cell scenarios, 4,644 audited knowledge states, a 30-cell ageing fleet), checked again on two batches of fresh hidden cells. The true mechanism of each cell is sealed away from the inference and used only to score. First results on a public real cell (LG 18650HG2, six temperatures from −20 to 40 °C, preliminary) are in the Real cells section of the site.

## What is in this repository

Only the static pages and precomputed results (`data/`). **The engine is not published**; the pages perform no inference — the main page looks up and draws results produced offline, and the data-check page runs generic measurement checks only.

---

# Kenoma CellAudit——電池機制稽核（概念雛形）

在多花一週測試機台時間之前，先知道你的資料真正支持哪些電池機制。

CellAudit 是給電池研發、驗證與安全團隊的稽核引擎：

- **保留資料仍允許的每一種解釋**，不塌縮成分數最高的模型，並指出哪些機制**已被證明必要**；
- **真正的機制不在你的模型庫時直接告訴你**——和「分不出來」是兩種不同的答案；完整稽核在跑過能暴露缺少機制的測試之前不定案；
- **挑出最便宜、能定下問題的下一個測試**（每機台小時的預期效果）；
- 對沒見過的行駛循環發出**預測集合**，並發出**對所有仍成立的解釋都成立的熱包絡證書**——沒有解釋符合時就不發；
- 在日常循環資料上監看**容量膝點的開始**，並觸發新的稽核；
- 讓多個實驗室**不交換原始資料就能合併知識**。

## 主要結果（宣告式合成電芯）

| | 引擎 | 對照 |
|---|---|---|
| 機台時間・快速模式（假設機制庫完整） | **20 分鐘**，庫內電芯說中完整機制組合 100% | 「先跑最完整協定」的實驗室習慣：55 分鐘、80% |
| 完整稽核（定案前做機制庫檢查） | **48 分鐘、說中完整機制組合 100%**，含隱藏效應 | 先跑最完整協定：55 分鐘、83% |
| 設計凍結後才產生的新隱藏電芯（144 個情境） | 完整稽核 48 分鐘、**說中 94.4%**，隱藏效應抓到 24/24 | 先跑最完整協定 51 分鐘、78.5%；快速模式只抓到 11/24 |
| 做完機制庫檢查後的錯誤篤定結論 | 2,556 個稽核狀態中 **0** 次；新電芯 311 個狀態中 2 次 | 單一最佳擬合在同樣狀態錯 426 次；新電芯 43 次 |
| 熱證書過度宣稱 | 55,728 格中 **0** 格 | 只用最佳擬合發證：61 格 |
| 容量膝點警報（30 顆電芯車隊） | **膝點 20/20**，中位數在壽命終點前 420 個循環，健康電芯誤報 0/10 | 衰退率警報：410 個循環、誤報 1/10 |
| 三個實驗室只合併知識狀態 | 3,024 種組合中 92.5% 和集中原始資料結論相同；真實機制從未被丟掉 | — |

引擎看不到什麼、以及任何充分性檢定都有的固定小機率誤拒，都寫在網站的「證據」區。

證據等級：宣告式合成電芯（36 個隱藏電芯情境、4,644 個稽核狀態、30 顆電芯老化車隊），並在兩批新隱藏電芯上重新檢驗；真實機制在推論端封存、只用來評分。公開真實電芯（LG 18650HG2，−20 到 40 °C 六個溫度，初步）的第一批結果在網站的「真實電芯」一節；「資料體檢」頁可以在瀏覽器裡檢查你自己的測試檔，檔案不會離開你的裝置。

本儲存庫只有靜態頁面與預先算好的結果；**引擎未公開**，頁面不做任何推論。

© 2026 Kenoma. All rights reserved. 保留所有權利。
