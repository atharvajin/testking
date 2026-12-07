# Incident notification templates

Draft for owner and legal review. Nothing here is a legal opinion, and the
responsible person and sign-off are still blank: do not send a report claiming
compliance until counsel has confirmed the duty applies and the incident facts
are verified.

## 1. Start the incident record (first 30 minutes)

Record, in one restricted document:

- Discovery time (UTC and IST), how it was found, who is incident lead.
- Systems and data affected, estimated user count, whether exam content,
  credentials, payment data or minors are involved.
- Current containment (sessions revoked, keys rotated, endpoint disabled).
- Evidence preserved (audit rows, Vercel/Supabase logs, dump hashes).
- Decision log: every report sent, to whom, at what time, with the reference
  number, and any decision not to report with the reason.

## 2. CERT-In (six hours)

CERT-In directions (28 April 2022) require reporting specified cyber incidents
to CERT-In within six hours of noticing them, with a 24-hour follow-up and
90-day log retention. `security/OPERATIONS.md` records that only the database
audit meets the 90-day log retention; provider logs on the free plan do not.

- Incident lead (name, phone, email): **unassigned**
- Legal reviewer: **unassigned**
- Reporting address: `incident@cert-in.org.in` (confirm current address and
  portal before first use)
- Deadline: discovery time + 6 hours. Follow-up: + 24 hours. Retain logs for
  90 days.

Draft report:

> Subject: Cyber security incident report — ILoveMocks
>
> Organisation: ILoveMocks (testking-one.vercel.app)
> Reporting contact: <name>, <phone>, <email>
> Incident detected: <date time IST>
> Category: <unauthorised access / data breach / service disruption / other>
> Systems: <Vercel deployment, Supabase project mnsdjtmmljgnhghmawgs, ...>
> Summary: <what happened, in plain language>
> Data involved: <accounts, exam attempts, hashed passwords, ...>
> Users affected (estimate): <n>
> Containment: <sessions revoked, keys rotated, endpoint disabled, ...>
> Current status: <contained / monitoring / ongoing>
> Evidence preserved: <audit table export, provider logs, dump hash>
> Reference: <internal incident id>

## 3. DPDP breach notice

The DPDP Act 2023 requires notifying the Data Protection Board and each affected
data principal of a personal data breach, in the form and within the time the
rules prescribe. The rules' final form must be confirmed before sending; treat
"without delay" as the operating standard.

Draft Board notice:

> Subject: Personal data breach notification — ILoveMocks
>
> Data fiduciary: <registered name and address>
> Contact / Data Protection Officer: <name, email, phone>
> Breach detected: <date time IST>
> Nature: <categories of personal data, approximate number of data principals>
> Cause: <root cause, still under investigation / confirmed>
> Consequences and risk: <identity, academic record, financial, minors>
> Measures taken: <containment, revocation, rotation>
> Measures planned: <notification, monitoring, remediation, timeline>
> Whether CERT-In was notified: <yes, reference / no, reason>

Draft user notice (send only after counsel approves):

> We are writing to tell you about a security incident that affected your
> ILoveMocks account on <date>. <One sentence on what was involved.> We have
> <containment action> and you do not need to do anything / we recommend you
> <reset password, review sessions>. For questions contact <address>. You may
> complain to the Data Protection Board of India.

## 4. Evidence to keep

- `private.security_audit` export for the incident window.
- Vercel runtime logs (`vercel logs`, deployment id) and Supabase Auth logs.
- Hashes of any backup or dump used for recovery.
- Copies of every notification with timestamps and delivery receipts.

## Sign-off

- [ ] Legal reviewer confirms CERT-In applicability and deadline.
- [ ] Legal reviewer confirms DPDP notice form and recipients.
- [ ] Owner names the incident lead and backup.
- [ ] Contact details above filled in.
- [ ] A dry run records timestamps for a fictional incident.
