# 點亮 101

一個人放煙火有點冷清，所以這裡的夜空是大家共用的：你寫的那句話，會跟著煙火飛過每個人的畫面。

這是為 2026 年 Taipei Claude Meetup 跨年派對做的互動網頁，程式由 Claude 撰寫。手機掃碼就能玩：<https://101.happyhacking.ninja>

![臺北 101 旁炸開的 Claude 星芒煙火](docs/screenshot.png)

## 怎麼玩

- 點夜空放煙火，按住越久越大。放八發點亮整座 101，接著倒數跨年。
- 單指（左鍵）發射，兩指（右鍵）拖曳轉視角，捏合（滾輪）縮放。
- 寫一句話，它會變成彈幕，線上的人都看得到。
- 輸入「UFO」開始 60 秒挑戰，每第 5 台是金色，算 2 台。填暱稱就能上全場排行榜。
- 介面有中文、英文、日文，照裝置語言自動選，右上角可以切換。塔身的預設字也會跟著換：「2027新年快樂」「2027 HAPPY!」「2027謹賀新年」。
- 還有幾個彩蛋。提示：這裡是微風南山，而且有人在加班。

## 在自己的電腦跑

需要 Node.js 22 以上，不需要 Cloudflare 帳號。

```bash
git clone https://github.com/kehao-playground/light-up-101.git
cd light-up-101
npm install
npm run dev
```

打開 <http://localhost:8787>，開兩個視窗就能看到彼此的煙火。

要部署到自己的 Cloudflare，先把 `cloudflare.config.ts` 的 `domains` 換成你的網域，再執行 `npm run deploy`。

## 幾個做法

- **方塊只畫看得到的面**：場景全由程式產生，沒有 3D 模型檔。遠方城市用一次 instancing 畫完。
- **煙火不逐格更新**：每顆粒子出生時寫入一次，之後的位置由 shader 依時間推算，手機才跑得動。
- **分數由伺服器數**：一個 Durable Object 負責轉送煙火、計分和存排行榜。擋得住直接灌分，擋不住認真寫外掛的人。
- **換語言不重新載入**：文字集中在 `page/i18n.js`，要加一種語言，補一組字串和 8 節塔身的字就好。
- **shader 的輸入都要夾範圍**：`pow` 收到負數會產生 NaN，經過 bloom 擴散後，iPhone 整片夜空全黑。這是踩過的坑。

## 跟線上版不一樣的地方

有兩個檔案的授權不適合放進來，少了它們一樣能跑：

- **舞曲**：線上版用的是 [INMU KING／YAJU-MC](https://commons.nicovideo.jp/works/nc499430)（やじゅまん）與 [ジュッセン的 MIDI](https://commons.nicovideo.jp/works/nc512234)，僅限非營利使用。這裡換成自己寫的簡單替代曲。條款允許的話，可以自行下載 MIDI 轉檔：

  ```bash
  uv run --no-project --with mido python scripts/midi2score.py "INMU KING.mid"
  ```

- **彩蛋音效**：檔案不在 repo 裡，會改用裝置內建的日語語音。

## 測試

需要 macOS 版 Google Chrome。`game`、`eggs`、`multi`、`board` 要先開著 `npm run dev`。

```bash
mkdir -p output
node scripts/interact.mjs     # 點擊、拖曳、祝福連結
node scripts/i18n.mjs         # 三種語言的文字與版面
node scripts/zoom.mjs         # 雙指與滾輪縮放
node scripts/game.mjs phone   # 自動玩一局 UFO 挑戰
node scripts/board.mjs        # 計分與排行榜，只能對本機跑
```

## 授權

程式碼採 [MIT](LICENSE)。字型 DotGothic16 與 GNU Unifont 採 [SIL OFL 1.1](page/OFL.txt)，這裡放的是子集。

這是一次性的活動作品，不保證後續維護，歡迎拿去改。
