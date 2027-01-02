# Dash Pilot for Home Assistant

<a href="https://ko-fi.com/clahen86"><img src="https://storage.ko-fi.com/cdn/kofi3.png?v=6" height="64" alt="Buy me a coffee at ko-fi.com"></a>

A dashboard that builds itself. Dash Pilot reads your Home Assistant areas and floors and turns them into a beautiful home screen: the time, one sentence about what's going on, who's home and a tile for every room. No cards to set up, no YAML to write – add a room in Home Assistant and it shows up.

![Aurora: the home page](images/home-aurora.png)

## Four designs – each with its own shape

Not just other colours. Every design draws the home in its own way.

**Aurora** (above) – dark glass under a real aurora: soft wavy curtains that slowly change shape, with stars behind them at night. Rooms glow in the colour of their lights.

**Deep Sea** – rooms float as bubbles. The more that's going on in a room, the bigger the bubble. Light turquoise water with sunbeams by day, the deep dark sea at night.

![Deep Sea](images/home-deep-sea.png)

**Horizon** – the sun's arc over the horizon with sunrise and sunset. The sky follows the real sun: light by day, a sunset in the evening, deep blue at night. Rooms lie as layers under it.

![Horizon](images/home-horizon.png)

**E-paper** – black and white, bold and calm. Made for wall screens and e-ink displays, and white on black at night.

![E-paper](images/home-e-paper.png)

## Phone, tablet, computer and TV

One column on a phone. On a tablet, a computer or a wall screen the house is on the left and the rooms on the right, and the other pages lay their cards out in two columns. On a TV everything is bigger, and the arrow keys on the remote move between the rooms. It goes by the card's own width, so it fits a narrow column on another dashboard too.

![On a tablet or a computer](images/tablet-aurora.png)

On a tablet on the wall, after two quiet minutes the home page turns into a calm screen: a big clock, the date and the sentence about the house, dimmed at night. A touch wakes it.

![Wall screen](images/wall-screen.png)

## What it does

- **Builds itself** from your areas, floors and devices: lights, temperature, humidity, CO₂, presence, climate, media players, blinds and curtains, robot vacuums and machines are found in every room.
- **One sentence about the house**: "Good afternoon. The dishwasher is done in 12 min and power is cheap 03:00–06:00."
- **Today**: the day's plans from your calendars, the kids' school day and bin day - found by themselves.
- **Shortcuts in each room**: its scripts and plain switches, speaker volume and source, and small flags for water, low battery and an occupied bathroom.
- **Follows the day**: weather and cheap power in the morning, Cosy or Film with one tap in the evening, open windows, unlocked doors and lights left on at night.
- **The real weather on the sky**: rain, snow, clouds, fog and storms, and Horizon's colours follow the real sun.
- **Wall screen**: on a tablet, after two quiet minutes, a calm clock with the sentence about the house, dimmed at night.
- **People** with their photo or initial, home or away – choose who shows up.
- **Floors** as tabs, with how many rooms have the lights on.
- **Room pages**: brightness and colour temperature, moods, every lamp, heating with a target ring, blinds and curtains drawn as what they are (curtain, roller blind, venetian, vertical blinds, shutter), TV and music, machines and robot vacuums – "Vacuum the kitchen" when your robot knows the room.
- **Pages that only appear when they make sense**: Energy, Cameras, Light, Heating, Machines, Food, School and Music.
- **Voice**: tap the microphone and talk to Assist. Dash Pilot tells Assist which room you are in, so "turn off the light" means this room.
- **Move things like on a phone**: hold a finger on a room or on anything in a room, everything wiggles, drag it where you want it and let go. The eye hides it.
- **Edit mode** on the dashboard itself (admins only): drag rooms into order, hide rooms, give them a colour, icon or name, choose the people and pick the design. Saved in the dashboard, so the whole family sees the same.
- **Your language**: English and Danish, numbers, dates and the 12/24-hour clock follow your Home Assistant settings.

## Cameras

The Cameras page shows every camera at the top in a grid, each with its latest picture and when it last saw motion. Doorbells come first.

- **Tap a camera to watch it live** on the page. Swipe or use the arrows for the next one.
- **Live runs only while you watch.** It stops when you close it, leave the page or switch app, and by itself after 2 minutes. A battery camera is only awake while you look, and the grid never wakes a camera to take a new picture.
- **Below the grid**: cameras with a low battery or offline (nothing shows when all is well), a package waiting at the door, who is home and the latest visits.
- **Works with any camera** in Home Assistant. With EufyNest it gets richer: who came, the packages and the visits.

![Cameras](images/cameras.png)

![Watching a camera live](images/cameras-live.png)

Tap a person on the home page to see where their phone is on a map and how old that position is. With EufyNest you also see what the cameras saw, and a note when camera and phone disagree.

On the home page, a small line shows the last visit for an hour after someone comes: the time, who it was, the camera and a small picture. An unknown person shows in yellow, and a tap opens the visit. You can hide it in edit mode.

## Even better with the other apps

Dash Pilot works on plain Home Assistant. When one of these is installed, it adds its own part – in the dashboard's design:

- **Energy Pilot** – the energy flow, battery, car and the day's plan on the Energy page
- **Heat Pilot** – what it saves, every room's target and the ventilation on the Heating page
- **Glow Pilot** – moods that fit each room on the Light page and the room pages
- **Appliance Watch** – when the washer, dryer and dishwasher are done
- **Madplan** – tonight's dinner on the home page and the week's plan on the Food page
- **Music Assistant** – what plays in each room on its tile, a player in Music Assistant's style, and moving the music to another room with one tap (speakers without Music Assistant get the player too)
- **EufyNest** – who came to the door on the home page, and the visits, packages and faces of who is home on the Cameras page
- **Aula** – the children's school day on the home page and their timetable, weekly plan and messages on the School page (choose the children, or turn it off, in edit mode)

![Energy](images/energy.png)

![Heating](images/heating.png)

The Discover page shows the apps you don't have yet – gently, never as a pop-up.

![Discover](images/discover.png)

## Install

1. In HACS, add this repository as a custom repository (type **Dashboard**), or use the button:

   [![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Clahen86&repository=dash-pilot&category=plugin)

2. Download **Dash Pilot** and reload the browser.
3. Go to **Settings → Dashboards → Add dashboard → New dashboard from scratch**, open it, choose **⋮ → Edit dashboard → ⋮ → Raw configuration editor** and replace everything with:

   ```yaml
   strategy:
     type: custom:dash-pilot
     design: aurora
   ```

4. Save. That's it – the dashboard builds itself. Change the design and the rooms later with the pencil on the home page.

Designs: `aurora`, `deep-sea`, `horizon` and `e-paper`.

Just want one part on another dashboard? Use the card:

```yaml
type: custom:dash-pilot-card
mode: home        # home, room, lights, heat, energy, machines, food or discover
area: living_room # for mode: room
design: deep-sea
```

## Voice from any dashboard

Any button can open Dash Pilot's voice window for a room:

```yaml
tap_action:
  action: fire-dom-event
  dash_pilot:
    voice: kitchen
```

## Tips

- Put your areas on floors in Home Assistant to get floor tabs.
- Give areas an icon in Home Assistant – Dash Pilot uses it.
- A room is found by its area: devices and entities without an area don't show up in a room.

## Support

Dash Pilot is free. If you like it, a coffee helps me keep making it – thank you! ☕

<a href="https://ko-fi.com/clahen86"><img src="https://storage.ko-fi.com/cdn/kofi3.png?v=6" height="64" alt="Buy me a coffee at ko-fi.com"></a>
