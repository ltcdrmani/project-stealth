# Project Stealth

A third-person 3D action game for the browser. Ten missions that get harder one by one, seven weapons and grenades, an Infinity Sword that takes the power of whatever it slices, tanks, sixteen powerful vehicles, a helicopter that lands on rooftops, ziplines, tunnels, changing weather and hostage rescue.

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
| Q, or 1 to 8 | Change weapon |
| 8, then click | Infinity Sword: slice what is close and take its power; with nothing close, use that power. Right-click or Z: next power |
| T | Aimbot on or off: while you fire or zoom, it locks onto the nearest enemy in sight |
| B | Fly your shots on or off (see below) |
| G | Throw a grenade (in the helicopter: fire a rocket) |
| E | Board or leave a vehicle, ride a zipline, climb down |
| Helicopter | Fly with the move keys, Space goes up, Shift or C goes down, E lands on a helipad (also on rooftops) or open ground |
| V | Voice commands (Chrome or Edge, needs the microphone) |
| P, M | Pause, sound |

Reloading is automatic: at once when the magazine is empty, and a top-up in quiet moments.

## Map and compass

The round map in the top right corner turns with you and has a compass ring. The arrow at the top of the screen points along the route to the objective.

- Red dots: every enemy still alive, with the number left written below the map. A white edge means they are after you. Small dots on the rim are further away. The number goes up when reinforcements arrive.
- Orange diamond: the objective. W: weapon room. H: helipad. Star: a powerful vehicle. Blue lines: ziplines. Brown strips: tunnels.

## Getting around

- Ziplines join rooftops in every mission. Climb a ladder, stand at the cable and press E. You can look and shoot on the way.
- Every mission has a tunnel with obstacles to jump and an adrenaline pack in the middle.
- Every mission has all sixteen powerful vehicles (a star on the map), one of them in an abandoned hangar. Click once to fire, and you become the shot; with "Fly your shots" off, hold fire to shoot normally. What they fire:

| Vehicle | Weapon |
| --- | --- |
| Oblivion | A railgun in orbit. You steer its beam, then a black hole swallows the whole map and bursts: the mission is won (see below) |
| Saucer | A flying saucer. Three discs that bounce off walls and look for enemies, and a beam that lifts whoever you fly over |
| Quake | A drill tank. Three waves run through the ground, under walls; the drill grinds through tanks |
| Glacier | Freezing breath: enemies turn to ice and break into pieces |
| Meteor | Nine burning rocks fall from the sky where you aim |
| Helios | A satellite beam that falls where you aim and follows it |
| Hornet | Eight drones that fly over walls and hunt enemies by themselves |
| Vortex | A black hole that pulls everyone in, then bursts |
| Colossus | A walking mech: rockets, two rotary guns, and feet that crush men |
| Tempest | A fast hover tank whose lightning jumps from enemy to enemy, even behind walls |
| Doomsday | One giant missile that clears a whole camp |
| Titan | Twin cannons that reload in under a second |
| Attack buggy | Very fast, endless rockets and a rotary gun |
| Storm | Ten rockets at a time that fly over walls |
| Juggernaut | Flamethrower, and a plough that rams tanks |
| Thunder | A beam that goes through men and tanks in a line |

### The Oblivion

1. Fire. You are the bolt falling from orbit: steer where it lands. With "Fly your shots" off it lands where you aim.
2. The beam stays on for up to 8 seconds. Move it with the mouse or the arrow keys (from the vehicle, by aiming). Whatever it touches is torn up: walls, trees, vehicles, men.
3. Click to open the hole. It swallows everything that is left, buildings and all, and bursts. The mission is won.

You and the vehicle you fired from are safe, wherever the beam goes. So are hostages and the rescue helicopter.

### Flying the Saucer

It takes off by itself and climbs over whatever is in its way. Space goes up, Shift goes down, and the arrow keys or W A S D fly it. Press E to get out: you are set down on the ground and the saucer lands near you.

### Fly your shots

Fire from any powerful vehicle and the view jumps to the shell, rocket, drone, beam, black hole, drill, comet, meteor or disc you fired. You steer it until it hits something, for up to 20 seconds.

| Control | What it does |
| --- | --- |
| Mouse, or arrow keys, or W A S D | Steer |
| Click, or F | Blow it up now |
| Shift | Slower |
| Space | Faster |
| E | Go back to the vehicle and let the shot fly on |

Each flight also gives you four powers. They recharge while you fly.

| Key | Power |
| --- | --- |
| 1 | Slow time: enemies almost stop for four seconds, and you have time to steer |
| 2 | Ghost: fly through walls, and through men and tanks, which hurts them |
| 3 | Swarm: eight drones leave your shot, each after its own enemy |
| 4, or right-click | Shockwave: everyone within 14 metres goes down, and you fly on |

Storm's other nine rockets fly round you in formation. Juggernaut's fireball, Tempest's lightning and Helios's beam hurt enemies as you pass. Quake's drill runs under the ground and under walls. Glacier's comet freezes everyone it passes. The meteor starts high in the sky, and nine more fall where it lands. The Saucer's disc bounces off walls. Thunder's beam goes through men, tanks and crates. Your vehicle stands still while you fly.

- Barbed wire hurts. Tanks drive straight over barriers, logs and wire.

## The Infinity Sword

You carry it in every mission (8). Up close, a click cuts whatever is in front of you in two and its power is yours. Nothing is too hard for it: through a wall it cuts a doorway you can walk through. With nothing in reach, the same click lets the power out of the blade. Right-click or Z goes to the next power, and "Blade" is the sword alone. Powers never run out, and you keep them in every mission, also after closing the page.

| Slice | Power |
| --- | --- |
| A powerful vehicle | Its own weapon, on foot. The Oblivion's wins the mission. The Saucer's also lets you fly |
| A tank | Cannon |
| The helicopter | Rockets, and you can fly: hold Space to go up, Shift to come down, let go to glide |
| A guard with an Uzi or rifle; with a machine gun | A stream of bullets; a faster, stronger one |
| A sniper | One shot through walls and everyone behind them |
| A rocket soldier | Rockets |
| An elite | A dash that cuts through everyone, and through walls |
| The commander | A shockwave all round you |
| Stone, brick, sand | The ground breaks where you aim |
| Wood, palms | A fan of thorns |
| Steel | A flying blade that looks for enemies |
| Cloth | A giant leap |
| Fuel | A fireball |
| A radio, lamps | Lightning |

A vehicle you slice is replaced after half a minute if it was the last one you cut, so missions that need one can always be finished.

## Weapon rooms, weather and the helicopter

- Every mission has a weapon room (green on the compass). Walk in to take the assault rifle and grenades. These run out; the racks refill after 40 seconds. The original five weapons never run out.
- You carry the rocket launcher (7) in every mission, and its rockets never run out.
- Each mission starts clear, rainy or stormy at random and can change while you play. Mission 7 is always a sandstorm. Rain makes it harder for enemies to see and hear you. Add `?weather=clear`, `rain` or `storm` to the address to choose the starting weather.
- Missions 3, 4, 5, 6, 8, 9 and 10 have a helicopter (blue on the compass). Its rockets reload by themselves, and any helipad repairs it, on the ground or on a roof.

Infinite health is on by default. Switch it off in the main menu or the pause menu; it also covers the vehicles and the helicopter. Switch it off to feel how each mission gets harder.

## Where to change things

- `js/levels.js`: missions and enemy placement
- `js/threat.js`: the difficulty curve, extra enemies and reinforcements for each mission
- `js/works.js`: roofs, helipads, ziplines, tunnels, obstacles and hangars
- `js/vehicles.js`: vehicle models and their speed, armour and guns (`RIDES`)
- `js/map.js`: the map, compass and direction arrow
- `js/audio.js`: all sounds, footsteps included
- `js/weapons.js`: damage, magazine size, reload time
- `js/actors.js`: enemy types and behaviour
- `js/world.js`: buildings, scenery and lighting presets
- `js/weather.js`: rain, storms and lightning
- `js/pilot.js`: flying your own shots (`SHOTS`)
- `js/abilities.js`: the powers you have while flying a shot (`POWERS`)
- `js/vehicles2.js`, `js/powers.js`: the Saucer, Quake, Glacier and Meteor, and what their weapons do
- `js/sword.js`: the Infinity Sword: cutting, and every power it can take (`GIFTS`)
- `js/oblivion.js`: the Oblivion, its beam and the hole that swallows the map
- `js/flight.js`: the helicopter
- `js/look.js`: weathering, fog, clouds and mountains

After changing a `.glb` or `.hdr` file, run `python3 tools/pack.py`: the game loads the packed copies in `assets/packed/`.

## Credits

- [three.js](https://threejs.org) 0.180 (MIT), in `vendor/`
- People: built for this game from MakeHuman body, clothing and skin data (CC0), taken from the `ara3d-data` package. Gear, camouflage and headwear are original.
- Idle, walk and run animations: from `Soldier.glb` in the three.js examples (a Mixamo character). Check the Mixamo terms before selling the game.
- Skies and most textures: Poly Haven and ambientCG (CC0), via three.js and the `aframe-enviropacks` package
- Brick and smoke textures: three.js examples
