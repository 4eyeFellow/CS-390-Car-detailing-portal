# Sprint 1 Reflection

In sprint 1 we attempted to complete user stories 1, 2, 13, and 14 as listed above. We were able to fully complete both user stories 2 and 14, however we could not complete user story 2 and need to revise our attempts to complete user story 13. Specifically, in user story 2 we failed to have the information save to supabase and in user story 13 we need to ensure that saved information is appropriately autofilled with our forms. We intend to tackle these incomplete subtasks in our Sprint 2, in order to ensure that we have full functionality for our basic features and to allow for relative independence between the tasks we assign to developers. In the next sprint, we intend to create a better initial plan so that we don't lock developers behind things that have yet to be completed. 

# TO DO
- REFLECT & CHOOSE USER STORIES: Review Sprint 1 outcomes and your current Product Backlog. Identify completed, incomplete, or deferred user stories. In your newly created Sprint 2_Documentation.md file, explain whether unfinished work returns to the Product Backlog or is selected for Sprint 2.<br>
- SET UP BACK LOG: Move the selected user stories from the Product Backlog into the Sprint 2 Backlog on your project board through iteration number.<br>
- MAKE SPRINT TASKS: Break down each selected user story into smaller, concrete sprint tasks. Each task is represented by the creation of a sub-issue under its relevant user story.<br>
- ASSIGN & ESTIMATE: Assign every task to a primary owner and provide an initial effort estimate (e.g., estimated hours).<br>

# REMEMBER AS YOU WORK
- Update GitHub Backlog in real time (Move Tasks across In Progress, In Review, and Done)<br>
- Name your commits and describe them well. <br>

# CODE TO DOS

EVERYONE <br>
- TASK DECOMPOSITION - Break down the Sprint Backlog in Sprint Tasks <br>

Lily <br>
- User story 5 & 7 - packages from client and owner side, included related database updates such as img storing <br>
- Improved Navigations <br>
- Attempted to combine Project Files (error...) <br>

Finch <br>
- User Story 1 & 13 - fix errors & the initial collection of details vs autofill, add address<br>
- Repository Clean Up <br>

Jakub <br>
- User Story 3, 4, & 6 - Scheduling things, after Zeke <br>
- Completed Styling

Zeke <br>
- Subset of User Story 6 - Owner should be able to set the times he is available to work from his dashboard<br>
- Require Database Updates <br>

# Testing Set Up
|Item|Details|
| ------------- | ------------- |
|Testing Framework|Vitest|
|Test File Location(s)|tests folder, plus src/lib/jobTime.test.js, src/lib/travelTime.test.js, src/lib/timeSlots.test.js|
Command to Run Tests| npx vitest run|

# Unit Test Cases
|Student|Test Name/File|What It Tests|Expected Result|Pass / Fail|
| ----- | ------------ | ----------- | ------------- | --------- |
|Finch|clientdetails.text.jsx: Empty email box displays an error|The error message that occurs when a client doesn't include an email|Please enter your email address.|Pass|
|Finch|clientdetails.text.jsx: Empty phone box displays an error|The error message that occurs when a client doesn't include a phone number|Please enter your phone number.|Pass|
|Finch|clientdetails.text.jsx: Empty name box displays an error|The error message that occurs when a client doesn't include a name|Please enter your name.|Pass|
|Finch|clientdetails.text.jsx: Invalid phone number displays an error|The contact information will not save to supabase without a phone number of the proper format|Expect save to be invalid|Pass|
|Finch|clientdetails.text.jsx: Invalid email displays an error|If supabase detects an invalid email, it will display an error message|Error message that includes 'Could not change email:"|Pass|
|Finch|clientdetails.text.jsx: User correctly updates information excluding email|User receives a saved message if information is saved to supabase|Saved!|Pass|
|Finch|clientdetails.text.jsx: User correctly updates email|User recieves a saved message if email is updated in supabase|Saved!|Pass|
|Zeke|owner-dashboard.test.jsx: Work hours load|Saved hours fill the weekly form|Monday checked, 09:00 start; Sunday closed|Pass|
|Zeke|owner-dashboard.test.jsx: Work hours invalid|End time before start time|Error shown, nothing saved|Pass|
|Zeke|owner-dashboard.test.jsx: Work hours save|Only open days sent to set_work_hours|Saturday 09:00-13:00 sent, "Work hours saved."|Pass|
|Zeke|owner-dashboard.test.jsx: Time off invalid|Time off ending before it starts|Error shown|Pass|
|Zeke|owner-dashboard.test.jsx: Settings load|Saved business settings fill the form|Phone and buffer shown|Pass|
|Zeke|owner-dashboard.test.jsx: Buffer limit|Buffer over 480 minutes|Error shown, nothing saved|Pass|
|Zeke|owner-dashboard.test.jsx: Empty terms|Blank cancellation terms|Error shown, nothing saved|Pass|
|Zeke|owner-dashboard.test.jsx: No backups|Backup status with no runs|"none yet" shown|Pass|
|Zeke|owner-dashboard.test.jsx: Failed backup|Latest backup failed|Warning shown|Pass|
|Zeke|owner-dashboard.test.jsx: Employee view|Employee opens dashboard|Owner-only sections hidden|Pass|
|Zeke|owner-dashboard.test.jsx: Owner view|Owner opens dashboard|Work hours, settings, employees, backups shown|Pass|
|Zeke|emails-calendar.test.jsx: Calendar not connected|Status when no Google account is linked|Connect button shown|Pass|
|Zeke|emails-calendar.test.jsx: Calendar connected|Status when linked|Google account email and Disconnect shown|Pass|
|Zeke|emails-calendar.test.jsx: Connect error|Connect when the function fails|Calls google-oauth, shows an error|Pass|
|Zeke|emails-calendar.test.jsx: Connected return|Back from Google with ?calendar=connected|Success message, URL cleaned|Pass|
|Zeke|emails-calendar.test.jsx: Denied return|Back from Google after Cancel|"was not connected" shown|Pass|
|Zeke|emails-calendar.test.jsx: Log labels|Recent emails and calendar updates|Readable labels, retries counted|Pass|
|Zeke|emails-calendar.test.jsx: Log failures|A failed item|Warning at top plus the error text|Pass|
|Zeke|emails-calendar.test.jsx: Log empty|No activity yet|"Nothing sent yet."|Pass|
|Lily|packages.test.jsx: Package selection|Selecting a second package|First package deselected|Pass|
|Lily|packages.test.jsx: Add-on selection|Selecting and deselecting multiple add-ons|Multiple add-ons can be selected and removed|Pass|
|Lily|packages.test.jsx: Missing package|Continuing without selecting a package|Error shown, cannot continue|Pass|
|Lily|packages.test.jsx: Save selections|Continuing with selected services|Selections saved, next page opens|Pass|
|Lily|packages.test.jsx: Add package|Owner creates a new package|Package saved and displayed|Pass|
|Lily|packages.test.jsx: Edit add-on|Owner changes add-on price|Updated price saved and displayed|Pass|
|Lily|packages.test.jsx: Remove package|Owner removes an existing package|Package marked inactive and hidden|Pass|
|Lily|packages.test.jsx: Employee access|Employee opens admin dashboard|Service management section hidden|Pass|
|Jakub|jobTime.test.js: Package only|Job time with no add-ons|Package time (180 min)|Pass|
|Jakub|jobTime.test.js: Package + add-ons|Every chosen add-on is added to the job time|210 min, then 255 min|Pass|
|Jakub|jobTime.test.js: No package|Job time before a package is chosen|0|Pass|
|Jakub|jobTime.test.js: Minutes only|Time under an hour is shown nicely|"45 min"|Pass|
|Jakub|jobTime.test.js: Whole hours|Time on a whole hour is shown nicely|"2 hr"|Pass|
|Jakub|jobTime.test.js: Hours and minutes|Time with hours and minutes is shown nicely|"3 hr 30 min"|Pass|
|Jakub|travelTime.test.js: Empty address|Calculate with an empty address box|"Please enter the address where the car will be."|Pass|
|Jakub|travelTime.test.js: Drive time|Drive time from the business, rounded up|5.5 min shown as 6 min|Pass|
|Jakub|travelTime.test.js: Same address once|The same address is only looked up one time|No second address lookup|Pass|
|Jakub|travelTime.test.js: Address not found|Address the map can't find|"We could not find that address..."|Pass|
|Jakub|travelTime.test.js: Too far away|Address more than an hour away|"Sorry, that address is outside our service area."|Pass|
|Jakub|travelTime.test.js: No road|Address with no road to it|"Sorry, that address is outside our service area."|Pass|
|Jakub|travelTime.test.js: Map service down|Map service fails, then works on the next try|"Please try again" message, then 10 min|Pass|
|Jakub|travelTime.test.js: Drive between jobs|Drive time between two job addresses (owner's Upcoming Jobs)|16 min|Pass|
|Jakub|travelTime.test.js: Unknown job address|One job address can't be found|Nothing shown (null)|Pass|
|Jakub|timeSlots.test.js: First and last slot|Slots start after the drive on the half hour and end before closing|8:30 AM to 1:00 PM for a 2 hr job|Pass|
|Jakub|timeSlots.test.js: Half-hour starts|Start times are only on :00 or :30|All times end in :00 or :30|Pass|
|Jakub|timeSlots.test.js: Work days only|Only days the owner works, next 14 days|Mondays and Saturdays only|Pass|
|Jakub|timeSlots.test.js: Job too long|Job longer than a day's work hours|That day is hidden|Pass|
|Jakub|timeSlots.test.js: Booked appointment|Booked time (and the drive to it) is blocked|8:30, 9:00, 9:30 AM and 2:30 PM only|Pass|
|Jakub|timeSlots.test.js: Past times|Times that already passed today|First slot is 11:30 AM at 11:00 AM|Pass|
|Jakub|timeSlots.test.js: Fully booked|Everything is booked|No days shown|Pass|
|Jakub|timeSlots.test.js: Daylight saving time|Times before and after the clocks change|Both show the right Evansville time|Pass|
|Jakub|timeSlots.test.js: Load schedule|Work hours and booked times load from the database|Busy times turned into dates|Pass|
|Jakub|timeSlots.test.js: Load error|Database returns an error|Error is thrown|Pass|
# Test Results
## Zeke
|Item|Details|
| -- | ----- |
|Total Tests Run|12 run|
|Tests Passed|12 passed|
|Tests Failed|0 failed|
|Test Execution Evidence|![Vitest results: 12 passed](images/zeke-vitest-results.png)|
|Test Execution Evidence|![Email and calendar proof](images/part-12-13-proof.png)|
|Failure Explanation||


## Finch
|Item|Details|
| -- | ----- |
|Total Tests Run|7 run|
|Tests Passed|7 passed|
|Tests Failed|0 failed|
|Test Execution Evidence|![Vitest results: 7 passed](images/client-details-test-confirmation.png)|
|Failure Explanation||
- Testing was run with an example test from the original app.text.jsx file which was not included in tests written for client details, so it states 8 tests passed<br>

## Lily
|Item|Details|
| -- | ----- |
|Total Tests Run|8 run|
|Tests Passed|8 passed|
|Tests Failed|0 failed|
|Test Execution Evidence|![Vitest results: 8 passed](images/lily-test-evidence.png)|
|Failure Explanation|| none

## Jakub
|Item|Details|
| -- | ----- |
|Total Tests Run|25 run|
|Tests Passed|25 passed|
|Tests Failed|0 failed|
|Test Execution Evidence|![Vitest results: 25 passed](images/jakub-vitest-results.png)|
|Failure Explanation||
- Run with `npx vitest run src/lib`. The map services and the database are faked in these tests, so they don't need the internet or a login<br>
