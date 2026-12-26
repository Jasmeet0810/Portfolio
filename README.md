# Jasmeet Kaur: portfolio

React, Vite, TypeScript and three.js. Live at https://jasmeet08.vercel.app

- `src/data.ts`: projects, jobs and links. `src/corpus.ts`: the facts the home page searches. Edit text there.
- `src/embed.ts`: semantic search in the browser. Vectors in `public/embed.bin` and `public/vocab.txt` come from [potion-base-2M](https://huggingface.co/minishlab/potion-base-2M) (MIT), reduced to int8.
- `src/net.ts`, `public/digits.bin`: the digit network (784, 128, 64, 10).
- `src/city/`: one WebGL city shared by every page. `formations.ts` holds the layouts. `sky.ts` keeps Dubai time and sets the page colours for day, sunset, dusk and night.
- `src/film.ts`: the film of my story: scenes, years, words and camera path.
- `src/map.ts`, `public/map.json`, `public/dubai.json`: the maps. Countries are simplified from [Natural Earth](https://www.naturalearthdata.com) (public domain). Dubai's coast, roads and routes are from [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap contributors, ODbL). `src/Journey.tsx` plays a short version from the JK logo.
- `src/city/places.ts`, `src/city/real.ts`, `public/place-*.json`: the real places in the film. Outlines and streets are from OpenStreetMap; The Exchange Tower, Bayswater, Makateb 4, Ansal Bhawan and the Amity blocks are modelled by hand in `real.ts`.
- `public/Jasmeet_Kaur_Resume.pdf`: the resume visitors download. Keep the phone number out of this copy.

`npm install`, then `npm run dev` or `npm run build`.
