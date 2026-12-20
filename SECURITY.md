# Security

Hemvist runs on your own computer and starts the AI agents you have installed, which can read and change the files of the project they run in, so reports about what the app lets an agent or a deliverable do are welcome.

To report a vulnerability, use GitHub's private vulnerability reporting on this repository (Security tab, "Report a vulnerability"). Please do not open a public issue for it. This is a hobby project with one maintainer: expect a reply within a week or two, not a service level.

In scope: the app (`app/`), how it launches agents and deliverables, and how it handles project files. Issues in the shared rules, scripts and hook belong to [hemvist-core](https://github.com/rasmusgiotasandersson/hemvist-core). The app never reads or stores an agent's sign-in; a report that shows it doing so is a vulnerability.
