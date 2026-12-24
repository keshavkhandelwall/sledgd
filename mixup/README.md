# Mix-Up

A cricket game of rare answers, on its own domain on Cloudflare, to be folded into Sledgd later.
Name as many right answers as you can before the clock runs out; the obvious answer scores a single,
a deep cut scores six. Play alone any time, or share the five-letter code with up to 19 friends: an answer
two of you share is a mix-up, and both of you are run out.

- 11,855 prompts built from Cricsheet match data (internationals since about 2002, the IPL and 13 other
  leagues) plus Sledgd's 90 Long Shot word lists, which are imported straight from `stumpd-backend`.
- One Cloudflare Worker serves the site and the game. Every game is a `Room` Durable Object, one per code.
- About 2,300 prompts are marked well known; four rounds in five come from those, the fifth can be a deep cut.
- Packs include fun facts (odd moments from scorecards, plus birthplaces, birthdays, families and honours from
  Wikidata) and countries and trophies (89 prompts answered with a country, built by `scripts/team_prompts.py`).
  Cricsheet has no Afghanistan men's matches, so their headline World Cup results are added by hand in that file.
- The answer lists sit in `public/_bank` but the Worker refuses outside requests for them, so the browser
  never holds the answers.

## Run it

    npm install
    npm run dev          # http://localhost:5180
    npm test             # rules, name matching and the question bank
    npm run build

Rebuild the question bank (needs the Cricsheet files in `../ml-pipeline/data/raw/cricsheet/` and the Wikidata file
`../ml-pipeline/data/raw/wikidata/cricketers.json`, neither in git; without the Wikidata file the off-the-field prompts are skipped):

    npm run bank

## Put it on Cloudflare

1. Make a free Cloudflare account, and add your domain to it (Cloudflare shows the two nameservers to set
   at the shop where you bought the domain).
2. In this folder: `npx wrangler login` (opens Cloudflare in the browser), then `npm run deploy`.
   The first deploy prints a `*.workers.dev` address that works straight away.
3. In the Cloudflare dashboard: Workers & Pages, `mixup`, Settings, Domains & Routes, Add, Custom domain,
   and type the domain (or a subdomain such as `play.yourdomain.com`).

The free Workers plan covers 100,000 requests a day, and Durable Objects with SQLite storage are included.

Node: wrangler is pinned to 4.172 and the Vite plugin to 1.72.2, the last releases that run on Node 22.18.
After updating Node to 22.19 or later, both can move to their latest versions. Plugin 2 needs a
`cloudflare.config.ts` instead of `wrangler.jsonc`.

## Credit

Match data from [Cricsheet](https://cricsheet.org), used under the Open Data Commons Attribution License.
The game shows this credit on every page; keep it there. Birthplaces, birthdays, families, marriages, honours and
other careers come from [Wikidata](https://www.wikidata.org) (CC0, no credit required, but we give it anyway).
