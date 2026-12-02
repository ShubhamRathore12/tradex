export type AssetClass = 'stock' | 'crypto' | 'forex' | 'index' | 'etf' | 'commodity';

export interface Asset {
  symbol: string;
  name: string;
  cls: AssetClass;
  sector: string;
  base: number; // reference price
  vol: number; // daily volatility (fraction)
  cap: number; // market cap in USD (approx, for heatmap sizing)
  color: string;
  about: string;
}

const a = (
  symbol: string,
  name: string,
  cls: AssetClass,
  sector: string,
  base: number,
  vol: number,
  cap: number,
  color: string,
  about: string,
): Asset => ({ symbol, name, cls, sector, base, vol, cap, color, about });

export const ASSETS: Asset[] = [
  a('AAPL', 'Apple Inc.', 'stock', 'Technology', 228.4, 0.016, 3.4e12, '#A2AAAD', 'Designs iPhone, Mac, iPad, wearables and a fast-growing services business.'),
  a('MSFT', 'Microsoft Corp.', 'stock', 'Technology', 441.2, 0.014, 3.3e12, '#00A4EF', 'Cloud (Azure), Office, Windows, LinkedIn, gaming and AI platforms.'),
  a('NVDA', 'NVIDIA Corp.', 'stock', 'Semiconductors', 138.6, 0.032, 3.4e12, '#76B900', 'GPUs and accelerated computing platforms powering AI data centers.'),
  a('GOOGL', 'Alphabet Inc.', 'stock', 'Communication', 182.3, 0.018, 2.2e12, '#4285F4', 'Search, YouTube, Android, Google Cloud and Waymo.'),
  a('AMZN', 'Amazon.com Inc.', 'stock', 'Consumer', 205.7, 0.02, 2.1e12, '#FF9900', 'E-commerce, AWS cloud, advertising and devices.'),
  a('META', 'Meta Platforms', 'stock', 'Communication', 588.1, 0.024, 1.5e12, '#0866FF', 'Facebook, Instagram, WhatsApp and Reality Labs.'),
  a('TSLA', 'Tesla Inc.', 'stock', 'Automotive', 342.9, 0.038, 1.1e12, '#E82127', 'Electric vehicles, energy storage, solar and autonomy.'),
  a('AMD', 'Advanced Micro Devices', 'stock', 'Semiconductors', 141.5, 0.03, 2.3e11, '#ED1C24', 'CPUs, GPUs and adaptive SoCs for PCs, servers and AI.'),
  a('NFLX', 'Netflix Inc.', 'stock', 'Communication', 887.4, 0.022, 3.8e11, '#E50914', 'Global streaming entertainment service.'),
  a('JPM', 'JPMorgan Chase', 'stock', 'Financials', 241.6, 0.013, 6.8e11, '#5B7A99', 'Largest US bank: consumer, investment banking and asset management.'),
  a('V', 'Visa Inc.', 'stock', 'Financials', 312.8, 0.011, 6.1e11, '#1A1F71', 'Global card payments network.'),
  a('DIS', 'Walt Disney Co.', 'stock', 'Communication', 114.2, 0.017, 2.1e11, '#113CCF', 'Parks, studios, streaming (Disney+) and media networks.'),
  a('RELIANCE', 'Reliance Industries', 'stock', 'Energy', 15.4, 0.015, 2.1e11, '#C9A227', 'Indian conglomerate: energy, retail and Jio telecom. (USD ADR-equivalent)'),
  a('INFY', 'Infosys Ltd.', 'stock', 'Technology', 22.6, 0.016, 9.4e10, '#007CC3', 'Indian IT services and consulting leader.'),
  a('HDB', 'HDFC Bank', 'stock', 'Financials', 64.1, 0.014, 1.6e11, '#004C8F', "India's largest private sector bank."),
  a('BTC', 'Bitcoin', 'crypto', 'Crypto', 97250, 0.035, 1.9e12, '#F7931A', 'The first decentralized cryptocurrency and digital store of value.'),
  a('ETH', 'Ethereum', 'crypto', 'Crypto', 3640, 0.042, 4.4e11, '#8C8CFF', 'Programmable blockchain for smart contracts and DeFi.'),
  a('SOL', 'Solana', 'crypto', 'Crypto', 236.4, 0.055, 1.1e11, '#14F195', 'High-throughput layer-1 blockchain.'),
  a('BNB', 'BNB', 'crypto', 'Crypto', 652.3, 0.04, 9.4e10, '#F3BA2F', 'Native token of the BNB Chain ecosystem.'),
  a('XRP', 'XRP', 'crypto', 'Crypto', 1.42, 0.06, 8.1e10, '#23292F', 'Payments-focused digital asset.'),
  a('DOGE', 'Dogecoin', 'crypto', 'Crypto', 0.398, 0.07, 5.8e10, '#C2A633', 'Community-driven meme cryptocurrency.'),
  a('ADA', 'Cardano', 'crypto', 'Crypto', 1.04, 0.06, 3.6e10, '#0033AD', 'Proof-of-stake blockchain platform.'),
  a('EURUSD', 'Euro / US Dollar', 'forex', 'FX Major', 1.0562, 0.005, 0, '#2E5BFF', 'Most traded currency pair in the world.'),
  a('GBPUSD', 'British Pound / USD', 'forex', 'FX Major', 1.2715, 0.006, 0, '#C8102E', 'Cable - GBP against USD.'),
  a('USDJPY', 'USD / Japanese Yen', 'forex', 'FX Major', 151.42, 0.006, 0, '#BC002D', 'USD against the Japanese yen.'),
  a('USDINR', 'USD / Indian Rupee', 'forex', 'FX EM', 84.47, 0.003, 0, '#FF9933', 'USD against the Indian rupee.'),
  a('SPX', 'S&P 500', 'index', 'Index', 6032, 0.01, 0, '#7C5CFF', '500 leading US large-cap companies.'),
  a('NDX', 'Nasdaq 100', 'index', 'Index', 21110, 0.013, 0, '#00D4FF', '100 largest non-financial Nasdaq companies.'),
  a('DJI', 'Dow Jones 30', 'index', 'Index', 44910, 0.009, 0, '#5B7A99', '30 blue-chip US companies.'),
  a('NIFTY', 'Nifty 50', 'index', 'Index', 24130, 0.009, 0, '#FF9933', '50 large Indian companies on the NSE.'),
  a('BANKNIFTY', 'Nifty Bank', 'index', 'Index', 51850, 0.011, 0, '#0A6EBD', '12 most liquid Indian banking stocks on the NSE.'),
  a('SENSEX', 'BSE Sensex', 'index', 'Index', 79800, 0.009, 0, '#E4572E', '30 large Indian companies on the BSE.'),
  a('SPY', 'SPDR S&P 500 ETF', 'etf', 'ETF', 602.5, 0.01, 5.9e11, '#7C5CFF', 'Tracks the S&P 500 index.'),
  a('QQQ', 'Invesco QQQ', 'etf', 'ETF', 512.8, 0.013, 3.2e11, '#00D4FF', 'Tracks the Nasdaq 100 index.'),
  a('ARKK', 'ARK Innovation ETF', 'etf', 'ETF', 61.4, 0.03, 6.2e9, '#FF5C8A', 'Actively managed disruptive innovation fund.'),
  a('XAU', 'Gold Spot', 'commodity', 'Metals', 2652, 0.009, 0, '#FFC94D', 'Spot gold price per troy ounce.'),
  a('XAG', 'Silver Spot', 'commodity', 'Metals', 30.6, 0.017, 0, '#C0C0C0', 'Spot silver price per troy ounce.'),
  a('WTI', 'Crude Oil WTI', 'commodity', 'Energy', 68.7, 0.02, 0, '#3B3B3B', 'West Texas Intermediate crude oil futures.'),
  a('NG', 'Natural Gas', 'commodity', 'Energy', 3.32, 0.035, 0, '#4FC3F7', 'Henry Hub natural gas futures.'),
];

export const ASSET_MAP: Record<string, Asset> = Object.fromEntries(ASSETS.map((x) => [x.symbol, x]));

export const CLASS_LABEL: Record<AssetClass | 'all', string> = {
  all: 'All',
  stock: 'Stocks',
  crypto: 'Crypto',
  forex: 'Forex',
  index: 'Indices',
  etf: 'ETFs',
  commodity: 'Commodities',
};

export interface NewsItem {
  id: string;
  title: string;
  source: string;
  minsAgo: number;
  symbols: string[];
  sentiment: 'bullish' | 'bearish' | 'neutral';
  body: string;
}

export const NEWS: NewsItem[] = [
  { id: 'n1', title: 'NVIDIA data-center revenue beats estimates as AI demand stays hot', source: 'MarketWire', minsAgo: 12, symbols: ['NVDA', 'AMD'], sentiment: 'bullish', body: 'Accelerator shipments rose sharply quarter over quarter. Management guided above consensus, citing sovereign AI and hyperscaler orders. Analysts flagged supply constraints on advanced packaging as the main near-term risk.' },
  { id: 'n2', title: 'Bitcoin ETF inflows hit a three-week high', source: 'ChainDesk', minsAgo: 34, symbols: ['BTC', 'ETH'], sentiment: 'bullish', body: 'Spot ETFs recorded their strongest net inflows in three weeks, led by the largest issuers. On-chain data shows long-term holders continuing to accumulate while exchange balances decline.' },
  { id: 'n3', title: 'Fed minutes signal patience on further rate cuts', source: 'Macro Desk', minsAgo: 58, symbols: ['SPX', 'NDX', 'EURUSD', 'XAU'], sentiment: 'neutral', body: 'Officials broadly agreed to move cautiously, citing sticky services inflation. Futures markets trimmed bets on a cut at the next meeting; the dollar firmed modestly.' },
  { id: 'n4', title: 'Tesla recalls vehicles over software issue; shares slip pre-market', source: 'AutoDaily', minsAgo: 75, symbols: ['TSLA'], sentiment: 'bearish', body: 'The recall is being handled via an over-the-air update. Analysts do not expect a material financial impact but note headline risk ahead of delivery numbers.' },
  { id: 'n5', title: 'Nifty hits record as FIIs turn net buyers', source: 'Dalal Street Daily', minsAgo: 96, symbols: ['NIFTY', 'SENSEX', 'HDB', 'RELIANCE', 'INFY'], sentiment: 'bullish', body: 'Foreign institutional investors bought Indian equities for a fifth straight session. Banking and IT led the gains while the rupee held steady against the dollar.' },
  { id: 'n6', title: 'Oil falls as OPEC+ signals higher output', source: 'EnergyWatch', minsAgo: 130, symbols: ['WTI', 'NG'], sentiment: 'bearish', body: 'Crude dropped after delegates indicated the group may unwind voluntary cuts earlier than planned. Inventories data due later this week.' },
  { id: 'n7', title: 'Apple services growth accelerates; buyback expanded', source: 'Tech Markets', minsAgo: 180, symbols: ['AAPL'], sentiment: 'bullish', body: 'Services revenue grew double digits with record paid subscriptions. The board approved an expanded repurchase program.' },
  { id: 'n8', title: 'Gold steadies near highs as central banks keep buying', source: 'Metals Desk', minsAgo: 220, symbols: ['XAU', 'XAG'], sentiment: 'neutral', body: 'Central bank purchases remain robust. Real yields and the dollar remain the key drivers for short-term direction.' },
  { id: 'n9', title: 'Solana DEX volume overtakes rivals for the month', source: 'OnChain Weekly', minsAgo: 260, symbols: ['SOL'], sentiment: 'bullish', body: 'Decentralized exchange activity on Solana surged on memecoin trading and new perpetuals venues.' },
  { id: 'n10', title: 'Meta raises capex outlook on AI infrastructure', source: 'Street Brief', minsAgo: 300, symbols: ['META', 'NVDA'], sentiment: 'neutral', body: 'Investors weigh higher spending against strong ad revenue growth driven by AI-powered recommendations.' },
];

export interface CalendarEvent {
  id: string;
  day: number; // offset from today
  time: string;
  country: string;
  title: string;
  impact: 1 | 2 | 3;
  forecast?: string;
  previous?: string;
}

export const CALENDAR: CalendarEvent[] = [
  { id: 'c1', day: 0, time: '08:30', country: 'US', title: 'Initial Jobless Claims', impact: 2, forecast: '218K', previous: '213K' },
  { id: 'c2', day: 0, time: '10:00', country: 'US', title: 'ISM Services PMI', impact: 3, forecast: '55.5', previous: '56.0' },
  { id: 'c3', day: 0, time: '14:30', country: 'IN', title: 'RBI Policy Rate Decision', impact: 3, forecast: '6.50%', previous: '6.50%' },
  { id: 'c4', day: 1, time: '08:30', country: 'US', title: 'Non-Farm Payrolls', impact: 3, forecast: '200K', previous: '12K' },
  { id: 'c5', day: 1, time: '08:30', country: 'US', title: 'Unemployment Rate', impact: 3, forecast: '4.2%', previous: '4.1%' },
  { id: 'c6', day: 1, time: '10:00', country: 'EU', title: 'ECB President Speaks', impact: 2 },
  { id: 'c7', day: 2, time: 'AMC', country: 'US', title: 'Earnings: Broadcom (AVGO)', impact: 2, forecast: 'EPS 1.39' },
  { id: 'c8', day: 3, time: '08:30', country: 'US', title: 'CPI m/m', impact: 3, forecast: '0.3%', previous: '0.2%' },
  { id: 'c9', day: 3, time: '17:30', country: 'IN', title: 'India CPI y/y', impact: 2, forecast: '5.5%', previous: '6.2%' },
  { id: 'c10', day: 4, time: '14:00', country: 'US', title: 'FOMC Rate Decision', impact: 3, forecast: '4.50%', previous: '4.75%' },
  { id: 'c11', day: 5, time: '07:00', country: 'UK', title: 'GDP m/m', impact: 2, forecast: '0.1%', previous: '-0.1%' },
];
