# Fight Night Arena

Needs Node.js 20 or newer.

    npm install
    npm run dev

Phone on the same Wi-Fi: `npm run dev -- --host`, then open the Network address.
To put it online: `npm run build`, then upload the `dist` folder to a web host.

## Controls
| Move | Player 1 | Player 2 |
|---|---|---|
| Walk | W A S D | Arrows |
| Punch / Kick / Block / Dodge | J / K / L / Space | 1 / 2 / 3 / 4 |
| Grab / Takedown / Special | U / I / O | 5 / 6 / 7 |

K is the flying kick. Back + K is the spinning kick. Esc pauses.

## Online
Play online > Create room, then share the 5-letter code. The host keeps the tab visible.

## Voices
See `public/voices/PUT_YOUR_VOICES_HERE.txt`.

## Credits (keep these if you share the game)
- "Fist Fight A" by adenikinju peace, CC BY 4.0 (motion retargeted and trimmed)
  https://sketchfab.com/3d-models/fist-fight-a-bd4f9f4c09fa4887995e63a231b55816
- "BOXER 3" by PONCHIK, CC BY 4.0 (skeleton added, textures resized)
  https://sketchfab.com/3d-models/boxer-3-bd9ca0c31b90444c9495f3ff3f095217
- Licence: https://creativecommons.org/licenses/by/4.0/
- Ch42 character and Taunt animation: supplied by the project owner (Mixamo)

## Matches and knockdowns
Five rounds; the first to win three takes the match. A KO or TKO ends it at once.
When you are down, tap Space (Player 2: 4) or the Get up button before the count reaches 10.
Testing, in `npm run dev` only: key 9 knocks down Player 2, key 0 knocks down Player 1.

- "Russ - Punch To Elbow Combo" by greyHouse34, CC BY 4.0 (retargeted, trimmed): https://sketchfab.com/marv.lubisi
- "Knocked Out" by user1145, CC BY 4.0 (retargeted, trimmed): https://sketchfab.com/user1145

## Camera
C or the camera button cycles Classic, First person and Shoulder. Knockdown counts and knockouts use Classic.
