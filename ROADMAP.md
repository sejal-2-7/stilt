# Roadmap

How should cars be parked tonight, so that the fewest people are phoned
tomorrow? Each session answers a part of it, and ends with something to look
at on the page.

## The bar to beat

Today's habits are easy to beat, so they are not the bar. A simple rule is:
"park behind somebody who usually leaves later, near your own lift." I tried
it in a throwaway script, with 100 nights of each kind:

| Calls a night | Today's habits | Simple rule |
| --- | --- | --- |
| 120 spots, 113 cars, people 40 minutes off in the evening | 43.5 | 8.7 |
| 216 spots, all full, rows of up to five, 40 minutes off in the evening and the morning | 188.2 | 77.8 |

The first lot is nearly solved by one sentence. The second is not, and it is
closer to a big complex. That is the one that counts:

```sh
node src/cli.js nights --size deep --cars 216 --off 40 --mornings 40
```

## First four sessions

### 1. Somebody at the gate (4 to 5 hours)

A car comes home at 20:40. Where should it go, knowing who is already in, who
is usually still to come, and that nobody is punctual? The answer has to be
given now, not after the fact.

- **Now:** the lot is only judged. It has no advice to give.
- **Done when:** on the full, deep lot the advice needs clearly fewer calls
  than the simple rule; the aim is 50 a night or less, down from 78. On tiny
  lots it is compared with the best possible advice, found by trying
  everything. A test changes what happens later in the night and checks that
  the advice given earlier stays the same.
- **See it:** cars arrive one by one, each with its advice and the reason.

### 2. Every call counts twice (3.5 to 4.5 hours)

When owners are down at their cars anyway, they could put them back in a
better order.

- **Now:** everybody goes back to the same spot, so on the deep lot some
  owners are phoned four times in one morning.
- **Done when:** nobody moves a car that did not have to move, the number of
  calls never goes up compared with putting cars back, and small lots match
  the best order found by trying them all.
- **See it:** the same morning twice, side by side.

### 3. Nobody answers (3 to 4 hours)

An owner is travelling, and the car stays. Who is trapped?

- **Now:** everybody always comes down.
- **Done when:** for any lot, the page names the owners whose silence would
  trap somebody, and the advice keeps a promise: no single unanswered call
  traps more than one car. Where that is impossible, it says why.
- **See it:** choose a car, let its owner not answer, and watch who is stuck.

### 4. A fair month (3 to 4 hours)

The fewest calls can still mean the same poor person every day.

- **Now:** every night starts from nothing.
- **Done when:** over 30 nights, the most phoned owner is phoned at most twice
  as often as the typical one, for at most a tenth more calls in total.
- **See it:** a month of calls for every flat, before and after.

## Later

- **What to change in the lot.** Which one spot, if it were given up, would
  save the most calls?
- **Cars of different sizes**, motorbikes, and cars left in the lane.
- **Draw your own lot** on the page.
- **Fixed spots.** Many societies sell them. What does that cost everybody,
  and which two owners should swap?
- **Speed.** 602 cars run at about 25 nights a second, which is slow for
  planning ahead.
- **Guests, weekends and holidays.**
