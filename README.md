# School Fee & Attendance Tracker (demo)

A small web app for the two things a school office does every day: **collecting fees** and **taking attendance**.
It is a demo built from scratch with **made-up students and amounts**. No real school data is used anywhere in this repository.

**Live demo:** [school-fee-attendance-demo.vercel.app](https://school-fee-attendance-demo.vercel.app)

## Why it works the way it does

In many schools, parents do not pay "term by term". They pay what they can, when they can: Rs 2,000 now, Rs 1,000 next month, and so on.
A tracker that expects one payment per term gives wrong answers there.

So this app does not match payments to terms. It takes the **total paid so far** and pours it into Term 1, then Term 2, then Term 3, then Term 4.
A parent who has paid Rs 4,500 against a Rs 3,000 term fee sees Term 1 full and Term 2 half full, however the money came in.

## What you can do in the demo

- **Dashboard:** totals collected and pending, a per-class summary, and the biggest dues to follow up.
- **Fees:** a four-segment progress bar per student, filter by class or status, search by name, father or mobile number, record a payment (any amount, cash / UPI / card) with an automatic receipt number, and export the dues as CSV.
- **Attendance:** pick a date and class, mark present or absent, mark the whole class present in one click, and see each student's attendance percentage.
- Everything you change is saved in your own browser (`localStorage`). A **Reset demo data** button puts the sample data back. Nothing is sent to any server.

## Run it

```bash
npm install
npm run dev      # open the address it prints
npm test         # 18 tests for the fee and attendance rules
npm run build    # type-check and production build
```

## How it is built

- React + TypeScript + Vite.
- All the rules live in [`src/fees.ts`](src/fees.ts) as plain functions with no screen code, so they are easy to test: [`src/fees.test.ts`](src/fees.test.ts).
- The tests cover part-payments, overpayment, bad input, receipt numbering, attendance percentages, and a date bug I found while building this (a date taken in UTC lands on the wrong day in India early in the morning).
- Forms check their input (whole rupees only, no zero, negative or absurd amounts, no future dates), and the interface works with a keyboard and a screen reader (labelled fields, announced messages, visible focus).

## What this demo is not

It has no login, no real database and no multi-user support, because it is a demo. The production version of this idea (a school management system with role-based access, a PostgreSQL database and an Android app) is private because it holds real student records.

## Author

Mufaddal Mustansir, Banswara, Rajasthan. [github.com/mufaddalkt](https://github.com/mufaddalkt)

MIT licence, see [LICENSE](LICENSE).
