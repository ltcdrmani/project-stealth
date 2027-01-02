# Project Stealth

A third-person 3D action game for the browser. Ten missions that get harder one by one, seven weapons and grenades, tanks, a helicopter that lands on rooftops, ziplines, tunnels, changing weather and hostage rescue.

**Play it: https://ltcdrmani.github.io/project-stealth/** (best on a computer with a mouse or trackpad, in Chrome)

## Run it

It is a static site with no build step, but it must be served over HTTP:

```bash
npx serve .
```

Then open http://localhost:3000.

## Controls

| Key | Action |
| --- | --- |
| Mouse or trackpad | Look around and aim |
| Click (or F) | Fire |
| Right-click, two-finger click, or Z | Focus: zoom in on the target (scope on the sniper rifle) |
| Up, Down, or W, S | Move, climb ladders |
| A, D | Step sideways |
| Left, Right | Turn; without a mouse, aim locks on to whoever you face |
| Shift (or C) | Hold to walk quietly: running is heard by guards nearby, walking is not |
| Space | Jump over barriers, logs and wire; let go of a zipline |
| Q, or 1 to 7 | Change weapon |
| T | Aimbot on or off: while you fire or zoom, it locks onto the nearest enemy in sight |
| G | Throw a grenade (in the helicopter: fire a rocket) |
| E | Board or leave a vehicle, ride a zipline, climb down |
| Helicopter | Fly with the move keys, Space goes up, Shift or C goes down, E lands on a helipad (also on rooftops) or open ground |
| V | Voice commands (Chrome or Edge, needs the microphone) |
| P, M | Pause, sound |

Reloading is automatic: at once when the magazine is empty, and a top-up in quiet moments.

## Map and compass

The round map in the top right corner turns with you and has a compass ring. The arrow at the top of the screen points along the route to the objective.

- Red dots: every enemy still alive, with the number left written below the map. A white edge means they are after you. Small dots on the rim are further away. The number goes up when reinforcements arrive.
- Orange diamond: the objective. W: weapon room. H: helipad. T: a tank you can drive. Blue lines: ziplines. Brown strips: tunnels.

## Getting around

- Ziplines join rooftops in every mission. Climb a ladder, stand at the cable and press E. You can look and shoot on the way.
- Every mission has a tunnel with obstacles to jump and an adrenaline pack in the middle.
- Every mission has an abandoned hangar to take cover in. Missions 5, 8 and 10 have a tank you can drive.
- Barbed wire hurts. Tanks drive straight over barriers, logs and wire.

## Weapon rooms, weather and the helicopter

- Every mission has a weapon room (green on the compass). Walk in to take the assault rifle, grenades and a medical kit that restores your health. From mission 4 there is also a launcher with four rockets. These run out; the racks refill after 40 seconds. The knife, pistol, Uzi, machine gun and sniper rifle only need reloading.
- Each mission starts clear, rainy or stormy at random and can change while you play. Mission 7 is always a sandstorm. Rain makes it harder for enemies to see and hear you. Add `?weather=clear`, `rain` or `storm` to the address to choose the starting weather.
- Missions 3, 4, 5, 6, 8, 9 and 10 have a helicopter (blue on the compass). Its rockets reload by themselves, and any helipad repairs it, on the ground or on a roof.

## Health and difficulty

Health is real: you can die, and you then restart the current objective with the enemies you already beat still down. Health packs and weapon rooms restore it. Only a few men fire at the same moment (two in mission 1, four in mission 10), and each needs about two seconds to steady his aim, so short looks from cover are safer than standing in the open. Infinite health and the aimbot are off; both can be switched on in the main menu or the pause menu for practice. The numbers are in `js/threat.js`.

## Where to change things

- `js/levels.js`: missions and enemy placement
- `js/threat.js`: the difficulty curve, extra enemies and reinforcements for each mission
- `js/works.js`: roofs, helipads, ziplines, tunnels, obstacles and hangars
- `js/vehicles.js`: vehicle models, and the speed and guns of your tank (`TANK`)
- `js/map.js`: the map, compass and direction arrow
- `js/audio.js`: all sounds, footsteps included
- `js/weapons.js`: damage, magazine size, reload time
- `js/actors.js`: enemy types and behaviour
- `js/world.js`: buildings, scenery and lighting presets
- `js/weather.js`: rain, storms and lightning
- `js/flight.js`: the helicopter
- `js/look.js`: weathering, fog, clouds and mountains

After changing a `.glb` or `.hdr` file, run `python3 tools/pack.py`: the game loads the packed copies in `assets/packed/`.

## Credits

- [three.js](https://threejs.org) 0.180 (MIT), in `vendor/`
- People: built for this game from MakeHuman body, clothing and skin data (CC0), taken from the `ara3d-data` package. Gear, camouflage and headwear are original.
- Idle, walk and run animations: from `Soldier.glb` in the three.js examples (a Mixamo character). Check the Mixamo terms before selling the game.
- Skies and most textures: Poly Haven and ambientCG (CC0), via three.js and the `aframe-enviropacks` package
- Brick and smoke textures: three.js examples
