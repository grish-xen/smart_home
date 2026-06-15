# Smart Home Monitoring API

Backend for the coursework project: React frontend, Node.js API, MySQL database and Socket.IO realtime sensor updates.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env` from `.env.example` and set your MySQL password.

3. Create or refresh the database with `database/schema.sql` in MySQL Workbench.

4. Create an admin account:

   ```bash
   npm run create-admin
   ```

5. Start the API:

   ```bash
   npm run dev
   ```

API URL: `http://localhost:5000/api`

Socket.IO event for realtime sensor updates: `sensor:update`.
