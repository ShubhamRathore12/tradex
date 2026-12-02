# TradeX — AI trading app (Expo SDK 58)

A paper-trading app with live simulated markets, interactive charts, an AI copilot and 3D animations.

## Run

```bash
npm install
npx expo start        # press i (iOS), a (Android) or w (web), or scan the QR code with Expo Go
```

## AI (optional)

Without a key, the AI tab uses a built-in offline analyst (technical signals, portfolio health, trade ideas).
For full answers from Claude (`claude-opus-5-5`), either:

- paste your key in **Profile → Settings → Claude API key** (stored on the device only), or
- create `.env` with `EXPO_PUBLIC_ANTHROPIC_API_KEY=sk-ant-...`

> `EXPO_PUBLIC_*` values are bundled into the app. That's fine for personal or dev builds; for a production
> release, put AI calls behind your own backend.

## Features

- **Markets**: 38 instruments (US and Indian stocks, crypto, forex, indices, ETFs, commodities), search, filters, sorting by gainers/losers/AI signal, and a heatmap
- **Charts**: area, line and candlestick; 1D–5Y; draw-in animation; drag-to-scrub crosshair; Volume, SMA, EMA, Bollinger, VWAP, RSI and MACD
- **Trading**: market, limit and stop orders; buy by quantity or USD; 25/50/75/MAX sizing; stop-loss and take-profit with a risk and R:R preview; swipe to confirm; fees
- **Engine**: ticks every second, fills limit and stop orders, triggers SL/TP, fires price alerts, runs SIPs, and records equity snapshots
- **Portfolio**: allocation donut, AI health score, expandable positions (edit SL/TP, close), orders with cancel, transaction history, realised and unrealised P&L
- **AI**: Claude chat with live portfolio and market context, 3D flip cards of trade signals, per-asset AI insight with a score gauge
- **More**: order book and depth chart, news sentiment, economic calendar, price alerts, SIP/DCA, funds, notifications, position-size, R:R and compounding calculators, haptics, privacy mode, account reset
- **Animation**: 3D tilt cards with a moving shine, a spinning 3D coin, 3D press effects on every button, flip cards, tab icons that spin on select, spring transitions, number tweens with price flashes

## Real market data

All prices are simulated (`src/store/prices.ts`). To go live, replace `tick()` and `generateCandles()` with your
broker or data-vendor feed (WebSocket for ticks, REST for candles). The rest of the app reads from these two places.

## Structure

```
src/app/            routes (tabs: index, markets, ai, portfolio, profile; asset/[symbol], trade/[symbol], ...)
src/components/     charts/, ui/ (3D press, tilt, flip, toasts), TabBar, MarketEngine
src/lib/            market.ts (simulation and indicators), ai.ts (Claude and offline analyst)
src/store/          app.ts (persisted account and trading engine), prices.ts, toast.ts
```
