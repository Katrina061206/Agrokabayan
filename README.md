# AGROKABAYAN

A front-end prototype for barangay rice farmers, built with HTML, CSS, and vanilla JavaScript.

## Run the project
1. Extract the ZIP file.
2. Open the `AGROKABAYAN` folder.
3. Open `index.html` in a modern browser.

You can also use VS Code Live Server for local development.

## Current features
- Responsive farmer dashboard
- My Rice Farm module
- Add, edit, delete, search, and filter farm records
- Estimated harvest date based on planting date and duration
- Dashboard and farm statistics
- Browser LocalStorage persistence
- Register and log in with a username and password (accounts stored in LocalStorage)
- Each account has its own farm and activity records

## Data storage note
This is a front-end prototype. Farm records are stored in the browser's LocalStorage on the device/browser where they were entered. Accounts are also kept in LocalStorage, with passwords hashed using PBKDF2 (never stored in plain text). Accounts and records are not synchronized between devices or browsers, and anyone with access to the browser profile can reach them. Farm data saved before accounts were added is copied to the first account created on the browser. A production deployment needs a secure backend, user authentication, database, backups, and access controls.

## Project structure
- `index.html` – application structure and pages
- `style.css` – layout and responsive styling
- `script.js` – navigation, accounts, farm record logic, and LocalStorage
- `assets/` – reserved for project images and other static assets

## Important
The expected harvest date is a planning estimate based on the duration entered by the user. Confirm actual crop timing with local agricultural guidance.


## Farmer and Admin roles (prototype)
- The first account registered in a fresh browser is assigned the Admin role.
- Accounts registered afterward are assigned the Farmer role.
- Existing accounts without a role are migrated: the first stored account becomes Admin and the rest become Farmers.
- Admins can view registered accounts and farm summaries saved in the same browser's LocalStorage.
- This is a local prototype only. It does not provide secure server-side authorization, shared data across devices, or production-grade admin provisioning.
