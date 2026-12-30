// 三種語言的介面文字。選擇順序：網址 ?lang= → 上次的選擇 → 裝置語言 → 英文
const s = (n) => (n === 1 ? '' : 's');
const STR = {
  zh: {
    tag: 'zh-Hant', short: '中', tower: [...'2027新年快樂'],
    title: '點亮 101', loading: '夜景搭建中…', wish: '寫祝福', again: '再放一輪', board: '排行榜', back: '回到夜空', send: '發射',
    sayHint: '寫句話，或輸入 UFO', sayLabel: '跟著煙火飛上天的一句話', mute: '靜音', lang: '切換語言，目前是中文', canvas: '台北 101 夜景，點一下夜空放煙火，空白鍵也可以',
    wishLabel: '寫一句話掛上 101，最多 8 個字', wishHint: '萬事如意平安健康', light: '點亮', copy: '複製連結', close: '收起', music: '舞台音樂',
    nameHint: '暱稱，最多 8 字', nameLabel: '排行榜暱稱，最多 8 個字', join: '上榜',
    start: '點一下夜空放煙火，按住久一點會更大', gift: '有人把一句話藏在 101 裡。點夜空放煙火，把它點亮',
    remain: (n) => `還差 ${n} 節`, orbit: (n, touch) => `還差 ${n} 節。${touch ? '兩指拖曳轉視角，捏合縮放' : '右鍵拖曳轉視角，滾輪縮放'}`,
    more: '點夜空，繼續放煙火', happy: '新年快樂！廣場上那五位，點點看', tryBoard: '輸入「UFO」，挑戰全場排行榜', tryUfo: '輸入「UFO」，挑戰 60 秒打飛碟',
    who: (n) => `${n} 人一起放煙火`, hung: '掛上去了', empty: '先寫幾個字', copied: '連結已複製，朋友打開後要放八發煙火才看得到',
    incoming: 'UFO 來襲！打越多越好', hud: (sec, n) => `剩 ${sec} 秒　擊落 ${n} 台`, timeUp: '時間到！',
    got: (n) => `打下 ${n} 台`, boardTitle: 'UFO 排行榜', best: (n) => `你的最佳紀錄 ${n} 台`, top10: '60 秒內擊落最多的前 10 名', retry: '再玩一次', begin: '開始挑戰',
    askName: '填暱稱就能上榜，現場的人都看得到', offline: '沒有連線，這次不列入排行', tip: '按住越久威力越大，瞄準它前面一點', badName: '這個暱稱不能用，換一個', lost: '連線中斷，沒有送出',
    rank: (r, n) => `目前第 ${r} 名，最佳 ${n} 台`, nobody: '還沒有人上榜，搶第一個', crown: (m, n) => `👑 ${m} 打下 ${n} 台，登上第一！`,
    overtime: '微風南山：還在加班…', offwork: '全員準時下班！',
    gold: '金色 UFO！打下算 2 台', goldHit: '金色 UFO +2！', intrude: 'UFO 亂入！用煙火打下來', nth: (n) => `第 ${n} 台！`, down: (n) => `擊落 UFO ×${n}`,
  },
  en: {
    tag: 'en', short: 'EN', tower: ['20', '27', ...'HAPPY!'],
    title: 'Light Up 101', loading: 'Building the skyline…', wish: 'Wish', again: 'Replay', board: 'Ranking', back: 'Back to the sky', send: 'Launch',
    sayHint: 'Say something, or type UFO', sayLabel: 'A message to launch with your firework', mute: 'Mute', lang: 'Change language, currently English', canvas: 'Taipei 101 at night. Tap the sky, or press Space, to launch a firework',
    wishLabel: 'Your wish on 101 (max 8 characters)', wishHint: 'GOODLUCK', light: 'Light it up', copy: 'Copy link', close: 'Close', music: 'Stage music',
    nameHint: 'Nickname', nameLabel: 'Leaderboard nickname, max 8 characters', join: 'Submit',
    start: 'Tap the sky to launch a firework. Hold for a bigger one', gift: 'A message is hidden in Taipei 101. Launch fireworks to reveal it',
    remain: (n) => `${n} section${s(n)} to go`, orbit: (n, touch) => `${n} section${s(n)} to go. ${touch ? 'Two fingers: drag to look, pinch to zoom' : 'Right-drag to look, scroll to zoom'}`,
    more: 'Tap the sky for more fireworks', happy: 'Happy New Year! Try tapping the five on stage', tryBoard: 'Type "UFO" to take on the leaderboard', tryUfo: 'Type "UFO" for the 60-second challenge',
    who: (n) => `${n} people launching together`, hung: 'Your wish is up!', empty: 'Write something first', copied: 'Link copied. Friends need 8 fireworks to reveal it',
    incoming: 'UFOs incoming! Shoot them down', hud: (sec, n) => `${sec}s left · ${n} down`, timeUp: "Time's up!",
    got: (n) => `${n} UFO${s(n)} down`, boardTitle: 'UFO Ranking', best: (n) => `Your best: ${n}`, top10: 'Top 10 in 60 seconds', retry: 'Play again', begin: 'Start',
    askName: 'Add a nickname to join the board. Everyone can see it', offline: "You're offline, so this one doesn't count", tip: 'Hold longer for more power, and aim ahead of it', badName: 'Please pick another nickname', lost: 'Connection lost. Not submitted',
    rank: (r, n) => `You're #${r}. Best: ${n}`, nobody: 'No one here yet. Be the first', crown: (m, n) => `👑 ${m} takes #1 with ${n} UFO${s(n)}!`,
    overtime: 'Nanshan Plaza: still working…', offwork: 'Everyone goes home on time!',
    gold: 'Golden UFO! Counts as 2', goldHit: 'Golden UFO +2!', intrude: 'A UFO! Shoot it down', nth: (n) => `#${n} down!`, down: (n) => `UFO down ×${n}`,
  },
  ja: {
    tag: 'ja', short: '日', tower: [...'2027謹賀新年'],
    title: '101を灯そう', loading: '夜景を準備中…', wish: '願い事', again: 'もう一度', board: '順位', back: '夜空に戻る', send: '発射',
    sayHint: 'ひとこと、または UFO', sayLabel: '花火と一緒に打ち上げるひとこと', mute: 'ミュート', lang: '言語を切り替え、現在は日本語', canvas: '台北101の夜景。夜空をタップ、またはスペースキーで花火を打ち上げ',
    wishLabel: '101に掲げる願い事（8文字まで）', wishHint: '今年も良い年に！', light: '灯す', copy: 'リンクをコピー', close: '閉じる', music: 'ステージ音楽',
    nameHint: '名前（8文字まで）', nameLabel: 'ランキングに載せる名前、8文字まで', join: '登録',
    start: '夜空をタップして花火を打ち上げよう。長押しで大きくなる', gift: '101にメッセージが隠れています。花火で灯してみよう',
    remain: (n) => `あと ${n} 段`, orbit: (n, touch) => `あと ${n} 段。${touch ? '2本指で視点移動、ピンチで拡大' : '右ドラッグで視点移動、ホイールで拡大'}`,
    more: '夜空をタップして花火を続けよう', happy: 'あけましておめでとう！広場の5人もタップしてみて', tryBoard: '「UFO」と入力してランキングに挑戦', tryUfo: '「UFO」と入力して60秒チャレンジ',
    who: (n) => `${n} 人で打ち上げ中`, hung: '願い事を掲げました', empty: '何か書いてください', copied: 'リンクをコピーしました。花火8発で読めます',
    incoming: 'UFO襲来！たくさん撃ち落とそう', hud: (sec, n) => `残り ${sec} 秒　${n} 機撃墜`, timeUp: '終了！',
    got: (n) => `${n} 機撃墜`, boardTitle: 'UFOランキング', best: (n) => `自己ベスト ${n} 機`, top10: '60秒間の撃墜数トップ10', retry: 'もう一度', begin: '挑戦する',
    askName: '名前を入れるとランキングに載ります（全員に公開）', offline: 'オフラインのため、今回は記録されません', tip: '長押しで威力アップ。少し先を狙おう', badName: 'この名前は使えません。別の名前にしてください', lost: '接続が切れたため、送信できませんでした',
    rank: (r, n) => `現在 ${r} 位、ベスト ${n} 機`, nobody: 'まだ誰もいません。一番乗りしよう', crown: (m, n) => `👑 ${m} が ${n} 機撃墜で1位に！`,
    overtime: '微風南山：まだ残業中…', offwork: '全員、定時退社！',
    gold: '金色のUFO！2機分', goldHit: '金色のUFO +2！', intrude: 'UFO乱入！花火で撃ち落とせ', nth: (n) => `${n} 機目！`, down: (n) => `UFO撃墜 ×${n}`,
  },
};
export const LANGS = Object.keys(STR);
const read = () => { try { return localStorage.getItem('lang'); } catch { return null; } };
const pick = () => {
  const q = new URLSearchParams(location.search).get('lang'), want = [q, read(), ...(navigator.languages || [navigator.language])];
  for (const l of want) { const k = (l || '').toLowerCase().slice(0, 2); if (LANGS.includes(k)) return k; }
  return 'en';
};
let cur = pick();
export const lang = () => cur, tower = () => STR[cur].tower;
export const t = (k, ...a) => { const v = STR[cur][k]; return typeof v === 'function' ? v(...a) : v ?? ''; };
// 記住每個元素目前顯示哪一句，換語言時原地重寫
const shown = new Map();
export function put(id, k, ...a) { shown.set(id, [k, a]); document.getElementById(id).textContent = k ? t(k, ...a) : ''; }
export function apply() {
  document.documentElement.lang = STR[cur].tag; document.title = t('title');
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of document.querySelectorAll('[data-ph]')) e.placeholder = t(e.dataset.ph);
  for (const e of document.querySelectorAll('[data-al]')) e.setAttribute('aria-label', t(e.dataset.al));
  document.getElementById('lang').textContent = t('short');
  for (const [id, [k, a]] of shown) document.getElementById(id).textContent = k ? t(k, ...a) : '';
}
export function next() {
  cur = LANGS[(LANGS.indexOf(cur) + 1) % LANGS.length];
  try { localStorage.setItem('lang', cur); } catch { /* 無痕或沙箱 */ }
  try { const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.set('lang', cur); history.replaceState(null, '', u); } } catch { /* 沙箱限制時略過 */ }
  apply();
}
