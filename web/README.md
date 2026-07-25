# Mascot Web — Insurer Console

Next.js + wagmi app for the insurer flow on Arc testnet.

## Run
```bash
cd web
npm install
npm run dev
```
Open http://localhost:3000

## Wallet
Connect MetaMask/Rabby on **Arc Testnet** (chain 5042002). The app prompts to
switch networks if needed.

## Screens
- `/` landing
- `/dashboard` live vault gauge (reserve, deployed %, solvency)
- `/policy` create a named policy → PolicyRegistry
- `/enroll` CSV upload → hash identifiers + caps → enrollBatch
- `/vault` fund reserve (approve + deposit) + set yield rules

## Deployed contracts (Arc testnet)
- PolicyRegistry `0xde803356cae801696b2b3b8882562b889c744522`
- ClaimAnchor    `0xbc11741d0b160987c6d7d130f8cab82dc76da0e0`
- Vault (demo)   `0xafb9ee2c1206f6351b65dacea737d230c3a61c64`

Sample CSV: `public-sample-claimers.csv`
