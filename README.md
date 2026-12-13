# CS-390-Car-detailing-portal


**Team Members & Roles**

| Team member | Scrum role | Responsibilities |
| --- | --- | --- |
| Lily Kate McConnell | Product Owner and Developer | Communicated with the client to understand requirements and communicate these with the team, prioritized requirements, set up the React app with navigation, and developed package selection and service management. |
| Finch Gerwe | Scrum Master and Developer | Coordinated sprint planning and retrospectives, organized the repository, and implemented and tested the client details form. |
| Zeke Grant | Developer | Set up Supabase, accounts, admin side settings, backups, email notifications, and calendar sync. |
| Jakub Nowicki | Developer | Implemented service duration, travel estimates, available time slots, and upcoming jobs. Majority of styling pages. |

## Project Overview

**Abstract**

Evansville Mobile Car Detailing is a new business, owned by Lily’s brother Carson, with a rapidly growing clientele. Currently, appointments are set up by the owner manually through phone calls, texts, various social media messages, and word of mouth, which requires the owner to manually collect information, calculate the time needed for each job, and put each job on a Google Calendar. However, this process is becoming highly inefficient as his business grows. This project proposes a simple web-based scheduling system designed specifically for the needs of a mobile car detailing business. Clients would be able to provide their information, select detailing services and add-ons, and choose from available appointment times. The system would automatically calculate the estimated time needed for each job, while accounting for the selected services and the travel time. This project also leaves room for expansion to include reminders, payments, and no-shows fees if time allows. The goal is to reduce the amount of manual scheduling required by the owner, while also creating a simple, reliable, and professional scheduling experience for clients.


**Current Practice**

The current scheduling system for Evansville Mobile Car Detailing is through phone calls, voice mail, text messages, and private social media messages (Facebook and Instagram). The owner must check each source of messages, and communicate back and forth with each client to manually collect all the needed contact information, vehicle info, desired services location and time. This information is then used to manually calculate how long the job should take, which depends on both the services selected and how long the commute is. The appointment is manually put on a Google Calendar.

**Problem**

Evansville Mobile Car Detailing is a new business with a growing clientele. The company is operated by a single individual, who must perform all scheduling, commute to customer’s homes, and carry out all services. As the number of clients increases, keeping track of the various, scattered forms of communication is becoming increasingly difficult and time consuming. Scheduling requires more than just finding an open time. It must account for different detailing levels and add-ons, and, since the business is mobile, the location of each client and travel time between appointments also needs to be considered. Managing all of this manually takes time away from actual jobs and creates more opportunities for scheduling mistakes.


**Proposed Solution**

The proposed solution is a subdomain of the client's current website to handle scheduling to automate the appointment process for Evansville Mobile Car Detailing. The owner should have a dashboard where he can define detailing packages and add-ons, set prices and estimated service times, manage his availability, and view/make changes to his schedule. Clients should see a simple form where they can enter their contact and vehicle condition, select a detailing package and any add-ons, and provide their service location. The system should then calculate the total time required for the appointment, including the selected services and travel time between jobs, and only show appointment times that can realistically fit into the schedule. There should also be client and admin accounts that allow for either storing information or managing the schedule and package information respectively. The account should also store future appointments and allow for clients to cancel, given that they are more than a week away from the appointment. Before booking, clients should be able to review a report of the selected services, total cost, date, time, and terms. Once submitted, the appointment should be added to the owner’s schedule and a confirmation should be sent to the client.
Additional features may include appointment reminders, online payments, and no-show fees.


## Code Guide

**TECH SUMMARY**

- **React** — Frontend user interface.
- **JavaScript and CSS** — Application logic and styling.
- **Vite** — Development server and build tool.
- **Supabase** — PostgreSQL database, authentication, and backend functions.
- **Brevo** — Automated email confirmations and reminders.
- **Google Calendar API** — Calendar synchronization.
- **Vitest** — Automated unit and integration testing.


## Installation & Setup Instructions

**PREREQUISITES**

- Git
- Node.js
- Access to Supabase URL and publishable key

**1. clone repository**

```bash
git clone https://github.com/4eyeFellow/CS-390-Car-detailing-portal.git
cd CS-390-Car-detailing-portal
```

**2. Install dependencies**

```bash
npm install
```

**3. Configure environment variables**

Create a file named `.env.local` in the root directory, alongside `package.json`.

Add the following environment variables using the supabase credentials:

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
```

(This file is excluded from GitHub through `.gitignore`.)

**4. Run the application**

```bash
npm run dev
```

Open the local URL displayed in the terminal like:

http://localhost:5173/

Ctrl+C stops the application.

## Tests

After installing dependencies, run the following command from the root directory to execute all automated unit and integration tests:

```bash
npx vitest run
```

Test results, including the number of passed and failed tests, are simply displayed in the terminal.

## Deployment Link and Demo Video

# Link
car-detailing-portal.netlify.app

# Video
## Demo
[Watch the demo video (5 min)](https://youtu.be/ugHzoG3XPIA?si=7MBCGJlHg2sYfCvW)
