# SkyHelper

Live market tools and player stats for Hypixel SkyBlock: **[skyhelp.vercel.app](https://skyhelp.vercel.app)**

[![CI](https://github.com/Luppole/skyhelp/actions/workflows/ci.yml/badge.svg)](https://github.com/Luppole/skyhelp/actions/workflows/ci.yml)

![Dashboard with the best Bazaar flips right now](docs/screenshots/dashboard.png)

## What it does

**Find profit**
- Bazaar flips by profit, margin and volume, with price history and a watchlist
- Auctions listed well below the usual price
- Craft flips that work out the cost through every step of a recipe
- Shard fusion, dungeon chests, slayers and minions, at live prices

**Know your player**
- Skills, slayers, Catacombs, inventories and auctions for any player
- Net worth with a breakdown, and snapshots over time
- A portfolio of your items with profit and loss

**Plan ahead**
- A shopping list that finds out what to buy and what to craft, adds up the raw materials and can be shared as a link
- Price alerts for any Bazaar item, in the browser or as push notifications
- Skill, farming, reforge and drop chance calculators
- The current mayor and the election

Everything works without an account. Signing in syncs your data between devices. There is also a [Discord bot](backend/discord_bot/bot.py).

| Auctions below market price | Cost of a craft, step by step |
| --- | --- |
| ![Auction sniper](docs/screenshots/sniper.png) | ![Craft flips](docs/screenshots/craft-chain.png) |

![A shopping list with what to buy, what to craft and how much that saves](docs/screenshots/shopping.png)

## Built with

| Part | Technology |
| --- | --- |
| Frontend | React 19, Vite, Recharts |
| Backend | FastAPI, httpx, in-memory or Redis cache |
| Accounts | Supabase (optional) |
| Hosting | Vercel, with the backend as a Python function under `/api` |

## Run it

You need Node.js 20 or newer and Python 3.11 or newer.

```sh
cp .env.example .env
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r backend/requirements-dev.txt
uvicorn backend.main:app --reload
```

In a second terminal:

```sh
npm install
npm run dev
```

Market pages work with no keys. Player pages need a [Hypixel API key](https://developer.hypixel.net) in `HYPIXEL_API_KEY`.

To check changes, run `npm run lint`, `npm test`, `npm run build`, `ruff check backend api` and `pytest`.

## Settings

All settings go in `.env`, or in the Vercel project.

| Name | Needed for |
| --- | --- |
| `HYPIXEL_API_KEY` | Player stats and net worth |
| `REDIS_URL` | A cache that is shared between servers |
| `ALLOWED_ORIGINS` | A frontend on another domain |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Accounts and sync |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Push notifications and linking Discord. Keep the key on the server |
| `VITE_VAPID_PUBLIC_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_EMAIL` | Push notifications. Make keys with `python -m backend.tools.generate_vapid_keys` |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI`, `FRONTEND_URL` | Linking a Discord account |
| `DISCORD_BOT_TOKEN`, `DISCORD_BOT_API_BASE` | The Discord bot, started with `python -m backend.run_bot` |

For accounts, run `supabase/schema.sql` and then `supabase/migrations/002_player_tracking.sql` in the Supabase SQL editor. `supabase/storage.sql` adds a place for item icons, which `python -m backend.tools.icon_importer` can fill.

Push alerts are checked by a server that keeps running. On Vercel there is none, so alerts there work only while the page is open.

---

SkyHelper is not affiliated with Hypixel or Mojang.
