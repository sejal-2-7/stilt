# Stilt

In many Indian apartment buildings, cars are parked under the building, on
the stilt floor, one behind another between the pillars. If you are at the
back and leave first, you phone the owners in front of you, and they come down
to move their cars.

I used to live in a huge complex of buildings where this was a daily hassle:
so many cars, and always the wrong order. Stilt counts what that order costs.
It takes a drawing of the parking lot, the cars, and the times people come and
go, and runs the night. The cost is the number of phone calls.

![One morning: two cars have to move before B-1002 can leave](docs/morning.png)

## Try it

Node 20.11 or newer. There is nothing to install and nothing to build.

```sh
npm start                                # the lot, on http://127.0.0.1:4380
node src/cli.js night                    # one night, and every phone call
node src/cli.js nights --off 40          # 100 nights with unpunctual people
node src/cli.js car B-1102               # what one owner goes through
node src/cli.js night --habit careless   # everybody takes the first free spot
node src/cli.js help
```

On the page, go from call to call, or drag the slider from evening to noon.
Choose a car and move it, and see what that does to the calls.

## What it already shows

- **The order is the problem, not the space.** In the lot of 120 spots,
  today's habits need 41 calls. Every one of them can be avoided:
  `samples/planned.json` has the same cars on other spots, and needs none.
- **A perfect plan does not survive real people.** If they are about 40
  minutes off in the evening, that same plan needs 24 calls a night. Most now
  come in the evening, because somebody is already standing in the way.
- **Being careless is worse.** If everybody takes the first free spot, nobody
  is phoned, but 65 of 113 cars end up on the road in front of empty spots.

Run `node src/cli.js nights --file samples/planned.json --off 40` to see the
second one for yourself.

## How it works

A lot is a drawing made of characters, so you can make your own:

```
||||#||||      |  a spot, for a car facing up or down
||||#||||      -  a spot, for a car facing left or right
||||#||||      .  a lane        #  a pillar
.........G     G  the gate      1  the lift of building 1
||||1||||
||||#||||
```

| Part | What it does |
| --- | --- |
| `src/lot` | Reads the drawing and works out where a car can drive. Makes up lots and people, and reads and writes files. |
| `src/night/way.js` | Finds the way out that disturbs the fewest owners. |
| `src/night/habits.js` | Parks people the way they do it today. |
| `src/night/night.js` | Runs the evening and the morning, and adds up the calls. |
| `src/night/unpunctual.js` | The same people on another night. |
| `src/view` | Says what happened in plain sentences. |

Whoever is phoned drives out to the road, waits, and goes back to the same
spot. An arrangement is judged on both halves of the night: a spot at the
back is good for somebody who leaves late, but not if others have to make
room when they come home at eleven.

## Checks

```sh
npm install          # only TypeScript, for the type check
npm run check        # strict type check and 22 tests
npm run bench        # how many nights it can run in a second
npm install --no-save playwright && npm run test:browser
```

The tests use hundreds of small, odd lots. The way out is compared with trying
every way. Whole nights are driven again by a separate program, one cell at a
time, which complains if two cars ever touch.

## Limits

- It judges arrangements, but does not design them yet.
- Everybody answers the phone, and comes down in five minutes.
- All cars are the same size, and there are no motorbikes.
- Nobody parks in the lane, and turning a corner is always possible.
- Two people never need the lane at the same moment.
- Times are round guesses, in `src/night/night.js`.

The lots, flats and people are made up.

## Licence

MIT
