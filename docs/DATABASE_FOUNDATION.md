# Database Foundation

Migration `initial_identity_membership_foundation` creates:
- profiles and role assignments
- centres and the two allowed centre groups (Married and Singles)
- programme years and year-specific memberships
- Coordinator assignments with effective dates
- append-oriented audit log foundation
- initial RLS policies and a single-GSA uniqueness constraint

Migration `invitation_auth_provisioning` creates invitation records and provisions profile/role/membership records when an invited Auth user is created.

## Important implementation notes
- One programme-year membership per person is enforced.
- Coordinator assignment history is retained; the active assignment is unique per group and year.
- Programme-year active status is unique.
- Application authorization must be checked server-side and in RLS.
- Additional module tables and policies are not yet deployed.
