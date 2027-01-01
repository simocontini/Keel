Studios offer the same appointment every week, for example every Monday at 9:00. Add the function that lists those appointments in a period; there is no page to build now. Do not add dependencies.

Put it in `apps/web/src/features/bookings/domain/weekly-slots.ts` and export `weeklySlots(rule, from, to)`:

- `rule` is `{ weekday: number, start: string, minutes: number, timeZone: string, closed: string[] }`. `weekday` goes from 1 (Monday) to 7 (Sunday), `start` is the local time as HH:MM, `minutes` is the length, `timeZone` is a name such as `Europe/Rome` and `closed` lists local dates (YYYY-MM-DD) without appointments.
- `from` and `to` are instants in UTC, such as `2027-01-04T08:00:00.000Z`.
- It returns a list of `{ start, end }`, instants in the same format, in order of time. An appointment is included when it starts at `from` or later and ends at `to` or earlier.
- The appointment is always at the same local time, also after the clocks change. Its length is the time that really passes.
- When the clocks go forward and the local time does not exist on a day, there is no appointment that day. When they go back and the time happens twice, the first one counts.
- `from` after `to` is a programming error: throw a `RangeError`.

Finish the work, tests included, and commit it on a branch. Do not push.
