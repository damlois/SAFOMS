# SAFOMS Product Foundation

## Roles
- General Super Admin (single platform owner)
- Central Admin
- Center Coordinator (one centre and one group)
- Mentee

## Organisation model
One organisation contains multiple centres. Every centre has exactly two groups: Married and Singles. A mentee has one active programme-year membership in one centre/group.

## Programme years
Person identity is persistent; programme-year membership is separate. One programme year is active at a time. Closed years are read-only except for controlled, audited corrections.

## MVP modules
People, centres, groups and programme years; events and attendance; assignments and Coordinator assessment; weekly teaching/message reviews; Bible reading plans and standalone Bible reader integration; announcements and notifications; participation dashboards, engagement follow-ups, reports and basic support requests.

## Key rules
- All users except the initial GSA are invited; authentication uses email OTP.
- Central Admin-created content publishes immediately.
- Coordinator-created content requires Central Admin approval.
- Coordinators can access only their assigned centre/group.
- Mentees cannot browse a directory of other mentees.
- RLS and server-side authorization enforce access boundaries.
- Historical actions retain their original actor.
- Participation scoring and academic assessment remain distinct.
- Bible text/audio use is subject to provider availability and licensing.

## Excluded from MVP
Private chat/group messaging, prayer requests or prayer journals, event registration/capacity/waitlists, public leaderboards.

## Open configuration decisions
Exact participation weights/points, Bible content provider and licensing, attendance minimum duration and make-up windows remain configurable pending confirmation.