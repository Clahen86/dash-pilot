# Changelog – Dash Pilot

[![Buy me a coffee at ko-fi.com](https://storage.ko-fi.com/cdn/kofi3.png?v=6)](https://ko-fi.com/clahen86)

Like it? A coffee helps me keep making it – thank you! ☕

Newest first. Each version lists what changed since the one before.

## 0.40.0 – 2027-01-02
- Tap a person on the home page to see where they are on a map, and how old that position is
- With EufyNest: see when the cameras and the phone last said something, and a note when the two disagree

## 0.39.0 – 2026-12-29
- New choice under Edit: show only who is home on the home page

## 0.38.2 – 2026-12-29
- Someone whose phone or tablet has no location now shows as home or away when EufyNest's cameras know

## 0.38.1 – 2026-12-29
- Who is home uses EufyNest's home/away (cameras and phone together) when it's there – on the home page and the Cameras page

## 0.38.0 – 2026-12-27
- The Cameras page is new: every camera at the top in a grid with its latest picture and when it last saw motion. Doorbells come first
- Tap a camera to watch it live on the page. Swipe or use the arrows for the next camera. Live stops when you close it, leave the page, switch app or after the camera's live time, so a battery camera is only awake while you watch
- The pictures are the ones the camera already took - the page never wakes a camera to take a new one
- Under the grid: cameras with a low battery or offline (nothing shows when all is well), a package waiting, who is home and the latest visits

## 0.37.0 – 2026-12-27
- Cameras (EufyNest): for an hour after someone comes, the home page shows one small line - the time, who it was, the camera and a small picture. An unknown person shows in yellow. Tap it to open the visit in EufyNest
- New Cameras page next to Energy: EufyNest's own card with the latest visits and live buttons (or a simple list of the visits without it)
- Turn cameras off in edit mode if you don't want them. Without EufyNest nothing shows

## 0.36.0 – 2026-12-25
- School: "Open Aula" opens the Aula app on Android (through the Home Assistant app - the first time Android asks to let it display over other apps). On iPhone you can use your own "Aula" shortcut (Edit → School)
- School: "Hide" on a new Aula message hides it on this device until the next one comes

## 0.35.0 – 2026-12-25
- Edit mode: pick the Energy Pilot card's design (Standard, Future, Realistic, Nature) and show or hide its power price

## 0.34.1 – 2026-12-25
- The Energy Pilot card shows the power price in its corner (turn off with `ep_price: false`)

## 0.34.0 – 2026-12-24
- Music: the room tiles show what plays there, in the colour of its cover, with a pause button
- The room page has a player in Music Assistant's style: the cover's colour, time line, shuffle, previous, pause, next, repeat, volume, "Also play in" and what comes next
- The home page shows the music last started, small, with pause and next
- New Music page: every room with a speaker, and tap one that plays to move it, play it in more rooms or the whole house. Your favourite playlists and radio stations from Music Assistant start with one tap
- With Music Assistant, a quiet room's tile gets a button to bring the music there. When music plays in more than one room, you pick which
- Turn music off in edit mode if you don't want it

## 0.33.0 – 2026-12-24
- School (Aula): with the Aula integration, the home page shows each child's school day (meets – off) with a dot for at school, done or sick, and "Tomorrow" in the evening. A new message in Aula shows on it too
- Tap it for the new School page: each child's lessons with teacher and room (a substitute stands out), the next school days, the weekly plan, birthdays and the latest Aula message
- Choose in edit mode which children are shown, or turn Aula off completely. Without Aula nothing shows
- Aula's timetables no longer fill the "Today" list as well

## 0.32.0 – 2026-12-23
- The app cards (Glow Pilot, Madplan, Varmepilot, Energy Pilot, Machines) appear the moment their code is loaded, instead of waiting for the next redraw
- Each card's place keeps the height it had last time, so the page no longer jumps when they arrive

## 0.31.0 – 2026-12-23
- Smoother on phones, most of all when the phone wakes or the app is opened again: the page rests a moment and draws once, then the aurora and the weather start again
- The aurora's slow waves are drawn 15 times a second instead of 60 - it looks the same and costs a quarter
- The rain no longer makes the phone lay out the whole page in every frame
- Opening is faster (clock and date formats are made once, no extra layout after each drawing)

## 0.30.7 – 2026-12-23
- The rain and snow are back in the rooms (they build their own heading, and 0.30.5 only gave the weather to the shared one)

## 0.30.6 – 2026-12-23
- The raindrops are soft again, as they were before 0.30.5 - the rain keeps falling

## 0.30.5 – 2026-12-23
- Rain and snow no longer vanish after the first second: the deep sea's bubble rule (start again at the bottom) also caught every raindrop and snowflake and kept it outside the picture
- The weather is drawn in front of the sky and the aurora and behind the cards, and the raindrops have a faint dark edge, so they're seen against a bright sky too

## 0.30.4 – 2026-12-23
- The rain and snow keep going when the dashboard opens and after a room change: when the weather thinks it can't be seen, it looks again by itself every second instead of waiting for the phone to say so

## 0.30.3 – 2026-12-23
- The rain and snow no longer stop after a room change: Home Assistant moves the card out and back in so quickly that it wasn't told it was seen again - the weather now looks for itself and goes on

## 0.30.2 – 2026-12-23
- A lamp's controls no longer offer Zigbee's identify blinks (blink, breathe, okay …) as effects

## 0.30.1 – 2026-12-23
- No more holding a lamp (holding is for moving cards): the small ⋯ next to a lamp opens its brightness, warmth, colour and effects

## 0.30.0 – 2026-12-23
- Hold a lamp for its own controls: brightness, warmth, colour and its effects (Twinkly, WLED)
- Lamps that are away (a Christmas tree packed up) are hidden and not counted
- Rooms with Glow Pilot get the same from Glow Pilot 0.9.0: each lamp on its own, and the lamps each mood sets

## 0.29.6 – 2026-12-23
- Deep sea scrolls smoothly: the rising bubbles are drawn on the small canvas at the top (only when seen, still while scrolling) instead of moving a page-tall background every frame; the light rays pause while you scroll
- The festive effects (Christmas, midsummer, party, Easter) only fill the top of the page and pause while you scroll

## 0.29.5 – 2026-12-23
- The aurora looks exactly as it was made again, soft glow and colour included - it still pauses while you scroll and when it can't be seen

## 0.29.4 – 2026-12-23
- The aurora moves like it did at first again: its waves keep changing shape. It pauses while you scroll and whenever it can't be seen, and has no blur filter on top, so it stays smooth

## 0.29.3 – 2026-12-23
- The soft rain from 0.29.1 is back: thin, calm drops (the round drops of 0.29.2 looked less good)

## 0.29.2 – 2026-12-23
- Rain falls as real drops: a round, glassy drop with a short trail behind it, and a glint of light on the closest ones

## 0.29.1 – 2026-12-23
- Fix: the rain no longer freezes after you come back to the home page from a room, or back to the app from another one
- Softer rain: fewer, thinner and calmer drops

## 0.29.0 – 2026-12-23
- Weather drawn like weather apps do: rain and snow on one small canvas at the top of the page, only while it can be seen, and standing still while you scroll - no more stutter when scrolling back up, in every design
- The aurora is alive again: each curtain fades between three wave shapes while it sways, lifts and falls - and stands still while you scroll

## 0.28.4 – 2026-12-23
- Smoother when scrolling back up to the top: rain and snow now only fill the top of the page, in much smaller layers

## 0.28.3 – 2026-12-23
- No more stutter while scrolling: when a sensor changes, the page waits until you've stopped scrolling and is redrawn at most about once a second - what you tap still happens at once
- Rooms open faster: the look of Dash Pilot is read once and shared by every room, instead of again for each room you open

## 0.28.2 – 2026-12-23
- Smoother scrolling: the aurora is now drawn once and only moved and faded by the graphics card, the soft colours behind it need no blur filter, and app cards no longer blur what moves behind them - all three were redrawn every frame
- Rain looks like rain: thin streaks, faint at the tail and brightest at the head, short and faint far away, long and clear close by

## 0.28.1 – 2026-12-23
- Rain and snow look real: drops of different lengths slanting with the wind and soft flakes that sway, each in three layers at their own pace for depth
- Smooth scrolling in rain and snow: the weather is moved by the graphics card instead of being redrawn every frame, and only at the top of the page

## 0.28.0 – 2026-12-23
- Photos instead of drawings: robot vacuums are shown as a real robot seen from above - it turns while it cleans and glows while it charges - and the robot lawn mower drives its lanes on a photo of a striped lawn, parking in its dock
- Your own photos come first: put your robot from above (see-through, as `<its entity id>.webp` or `vacuum.webp`), your mower (`mower.webp`, nose to the right) or your own lawn (`lawn.webp`, the dock at the top left) in `/config/www/dash-pilot/`

## 0.27.1 – 2026-12-23
- Robot lawn mower: a far more lifelike garden - textured grass with sunlight and the hedge's shade, the stripes in your mower's own cut direction, the lanes it has cut appearing behind it while it mows, and an Ecovacs GOAT drawn from above

## 0.27.0 – 2026-12-23
- Robot lawn mower: its own card - the lawn seen from above in mown stripes with the dock, the mower driving its lanes while it mows (home in its dock when it's done), battery, blade life, the last and all mowings, and buttons to mow, pause and send it home. It lives in its own area, or by itself in the outdoor one (garden, "udendørs" …)

## 0.26.0 – 2026-12-22
- Today on the home page: the day's plans from your calendars (in the evening, tomorrow's), with a child's school day shown as its first lesson and when it ends, tagged with the child's name. Calendars that only describe days (holidays, week numbers, bin days) are left out
- Bin day: one short chip for the nearest pickup ("Tomorrow: Rest & food, Paper +1") from Affald.dk, Waste Collection Schedule and the like, gently pulsing the day before; tap it to see every kind and its pickup date
- Room shortcuts: the room's scripts to run and its plain switches (a plug, a relay) to turn on and off - never a device's own settings
- Speakers and TVs: a volume slider and the source to pick
- Small flags on rooms: water on the floor, a sensor's battery running low, and "Occupied" from a bathroom's in-use sensor

## 0.25.0 – 2026-12-22
- Holidays, by themselves, in each design's own way and behind the text - never on E-paper, and snow only from the real weather:
  - Christmas: small stars twinkling in red, green and gold at night, a few golden glints by day (rising Christmas bubbles in Deep Sea)
  - New Year's Eve: fireworks in the sky around midnight
  - Easter: spring petals drifting down
  - Sankt Hans evening (23 June): sparks rising from the bonfire
  - Halloween evening: orange glints and a bat crossing now and then
  - Fastelavn and birthdays: a little confetti, and a birthday in one of your calendars says "Happy birthday" on the home page

## 0.24.0 – 2026-12-22
- Aurora looks like a real aurora: soft wavy curtains whose light follows the wave, bright green at the lower edge fading to violet, uneven rays rising from it and slowly changing shape, with stars behind at night - faint by day
- Horizon: the clock stands on the horizon at every screen width, the weather sits under it beside the date, and the microphone is in the top left corner

## 0.23.0 – 2026-12-22
- The home page follows the day: in the morning the weather and cheap power, in the evening one tap for Cosy or Film in the living room, and at night open windows and doors, an unlocked door and "Turn off 5 lights". Dinner shows from midday to evening, and a finished machine says so
- The sky follows the real weather: rain, snow, clouds, fog and a storm's flashes. Sunset takes its colours from where the sun really is, from a light day sky to a deep night
- Wall screen: on a tablet, after two quiet minutes on the home page, a calm screen with a big clock, the date and the sentence about the house, dimmed at night. A touch wakes it
- Every design follows the sun: Aurora is faint by day and flares up at night, Deep Sea is light turquoise with sunbeams by day and the deep dark sea at night, E-paper turns white on black at night so a wall screen doesn't light up the room
- The Sunset design is now called Horizon: it follows the sun all day, not only at sunset ("sunset" in YAML still works)
- Rooms are recognised by the word that comes first ("Gang stueetagen" is a hallway, not a living room)

## 0.22.1 – 2026-12-22
- Dragging with a finger works on phones

## 0.22.0 – 2026-12-22
- Move things like on a phone: hold a finger on a room on the home page, or on anything in a room (light, heating, TV, blinds, machines, your own cards), and everything wiggles. Drag it where you want it, and the page scrolls by itself near the top and bottom. Let go and it's saved for the whole family. The eye in the corner hides it, and Done (or a tap beside) stops the wiggling. Admins only

## 0.21.0 – 2026-12-22
- Phone, tablet, computer and TV: on a wide screen the home page puts the house on the left and the rooms on the right, the other pages show their cards in two columns, and on a TV everything is bigger with a clear focus for the remote's arrow keys
- Hover on rooms and cards with a mouse

## 0.20.0 – 2026-12-22
- Your own cards: in edit mode, pick any card from your other dashboards and put it on any page or room. It gets the design's colours, the full width and the height it needs, so nothing is cut off
- Energy without Energy Pilot: the energy card you already use on another dashboard (Power Flow Card Plus, Sunsynk, Tesla style and others) shows up on the Energy page by itself

## 0.19.0 – 2026-12-22
- First public version
- A dashboard that builds itself from your areas and floors: a home page with the clock, one living sentence about the house, the people at home and a tile for every room, plus Energy, Light, Heating, Machines, Food and Discover pages that only show up when there is something to show
- Four designs, each with its own shape: Aurora (glass and glow), Deep Sea (rooms as bubbles that grow with what's going on), Sunset (the sun's arc across the day, rooms as layers) and E-paper (black and white for wall screens)
- Edit mode on the dashboard: drag rooms, hide them, give them a colour, icon or name, choose who shows up and pick the design – saved for the whole family
- Room pages with light, moods, heating, blinds and curtains, TV and music, machines and robot vacuums
- A voice window for Assist that knows which room you are in
- Works on plain Home Assistant; Energy Pilot, Heat Pilot, Glow Pilot, Appliance Watch and Madplan add more when they are installed, in the dashboard's own design
- English names for the designs in YAML: `aurora`, `deep-sea`, `sunset`, `e-paper`
